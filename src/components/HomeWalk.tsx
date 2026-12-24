'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { streamerName } from '@/config/site'
import type { WalkStop } from '@/lib/home-walk'
import type { TripStop } from '@/lib/tunnel'
import { drawSprite, SKINS, spriteSize, type SkinName, type SpriteFrame, type SpriteName } from '@/lib/pixel-art'
import { WALK_ART } from '@/lib/walk-art'
import { createTurns } from '@/lib/walk-turns'
import { DEBUTS, ESCORTS, FAMILY, findColor, hasVoice, isFind, LINES, MEETS, NAMES, QUIZ, ROADSIDE, SKIN_BOX, SLIMES, STONE_DOCTOR, STONE_JUMPS, STONE_STOP, STONE_WALL, VOICE_FILES, ZAKUM_TUNE, type WalkFind, type WalkLine } from '@/lib/walk-play'
import { BACK_DOOR, BYE_DOOR, DOOR_DONE, DOORS, DOORWAY, FANS } from '@/lib/walk-doors'
import { FLAG, LAND_GONE, LAND_PACE, LAND_PARTS, PIECES, POOL, STOP_ART, THRONE, type StopSign } from '@/lib/walk-dazhou'
import { CAP } from '@/lib/walk-builder'
import { backOf, BELT, carWidth, LAMPS, NOSE_AT, poseOf, RAMP, rampAt, seatOf, SEATS, sitOf, spanOf, TREAT, TREATS } from '@/lib/walk-car'
import { RIDE } from '@/lib/walk-licence'
import { ease, HOPES, LEGS, TAXI } from '@/lib/walk-taxi'
import { POT, POT_REST, POT_ROAD } from '@/lib/walk-pot'
import { BROTHER_RANK, HAT_RANK, nextLook, PAL, PILI_CREW, PROPS, talks } from '@/lib/walk-props'
import { RIGHT, YARN, type Answer } from '@/lib/walk-friends'
import { waterOf } from '@/lib/walk-terrain'
import { artOf, baseOf, BOX, boxLedge, DESK_AT, DRAWER_AT, EXIT, FIELD_AT, FIRST, gone, groundAlong, HERO, hiddenBlocks, PAL_HOME, placedProps, placesOf, propLedges, RACK_AT, roadBlocks, roadBouncy, scenery, signsOf, skinBoxAt, START, steadyLedges, withCab, withPal, type Pal } from '@/lib/walk-road'
import { BLOCK, GIFTS, POWER_MS, RAINS, RUSH, type Power, type RainKind } from '@/lib/walk-secrets'
import { advance, HEAD, press as leapUp, release, sink, standing, stepOff, tread, type LeapWorld, type Ledge } from '@/lib/walk-leap'
import { loadWalkProgress, saveWalkProgress, type WalkProgress } from '@/lib/walk-progress'
import { yieldBgm } from '@/lib/bgm'
import { type WalkSound, WALK_SOUND_EVENT, hushWalkVoice, loadWalkVoices, playBattle, playWalkSound, playWalkVoice, wakeWalkSound, walkSoundOn, warmBattle, warmWalkSound } from '@/lib/walk-sound'
import { DROPS, FIELD, type Wearer } from '@/lib/zakum-field'
import { animateOver } from '@/lib/old-browser'
import { useSiteTexts } from './LiveContentProvider'
import { WalkKey, WalkPad } from './WalkPad'
import { PixelArt } from './PixelArt'
import { WalkFindIcon } from './WalkFindIcon'
import { WalkPal } from './WalkPal'
import { ridesOf, type RodKey, type RodSay, WalkBoat, WalkCar, WalkChassis, WalkFloat, WalkPot, WalkTerrain } from './WalkRides'
import { WalkTaxi } from './WalkTaxi'
import { WalkCup, WalkTrophy } from './WalkTrophy'
import type { Hand, Zakum } from './WalkZakum'

/** 抽屉里的时光隧道：走到头、拉开抽屉的人才会下载 */
const openDrawer = () => import('./WalkTimeMachine')
/** 路后面的大周、路尽头的扎昆：走起来、快走到了才下载 */
const WalkLand = dynamic(() => import('./WalkLand').then((mod) => mod.WalkLand), { ssr: false })
const WalkZakum = dynamic(() => import('./WalkZakum').then((mod) => mod.WalkZakum), { ssr: false })
const WalkGear = dynamic(() => import('./WalkZakum').then((mod) => mod.WalkGear), { ssr: false })
const WalkAura = dynamic(() => import('./WalkZakum').then((mod) => mod.WalkAura), { ssr: false })
const WalkRain = dynamic(() => import('./WalkRain').then((mod) => mod.WalkRain), { ssr: false })
const WalkTimeMachine = dynamic(() => openDrawer().then((mod) => mod.WalkTimeMachine), { ssr: false })

/**
 * 首页那条能走的路。
 *
 * 路本身是一条原生横向滚动区：手指划、触控板横推、方向键、点前面的东西、按「往前走」，
 * 最后都只是在改 scrollLeft。她和跟着她的家人画在滚动区外面的一层上：路在脚下滚，
 * 人在屏幕上几乎不动，所以怎么滑都不会一抖一抖的。没人动它时不占用任何帧。
 *
 * 路有高有低：沙丘、石阶、水面、一座山、一个小岛，都是自己走上去，太陡的下坡会掉下去（见 walk-terrain）；水上坐船，山上坐罐子（见 WalkRides）。
 * 路上没有东西拦人：走到谁跟前谁就开口，话说完之前也能接着走。
 *
 * 空格（或 ↑、点她一下、「跳」）能跳：轻点小跳，按住跳得更高，空中还能再跳一次，屋顶和城墙上能站人（见 walk-leap）。
 * 每一站第一次在旁边跳，会跳出一样东西。
 * 冒险岛再往前是扎昆：路过武器架装备好，跳的键就换成攻击，打完一人捡一顶头盔；不想打也能直接走过去。
 * 走到尽头是一张书桌，拉开抽屉，一家人跳进时光隧道，见 WalkTimeMachine。
 */

/** 路面厚几格，名字和年份写在上面（和 globals.css 的 --floor 是同一个数） */
const FLOOR = 13
/** 页面打开稍后、或读者先动了，就趁空把声音备好 */
const WARM_ON = ['pointermove', 'touchstart', 'keydown'] as const

/** 碰到一个人：她站住的地方离他几格 */
const MEET_GAP = 17
/** 站住以后往自己位置上挪，一步几格 */
const TIDY_STEP = 1.4
/** 路边要停一下看看的东西：站在它左边几格 */
const PROP_GAP = 9
/** 一小段戏在她离得这么远时就开场，走到跟前正好看见 */
const PLAY_FROM = 62
/** 有话说的走到跟前才演，她正好站在旁边看 */
const TALK_FROM = 18
/** 在一个人跟前来回走，他隔这么久才再说一遍 */
/** 跟上来的人，名字亮多久 */
const NAMED_MS = 4200

/** 钓鱼钓到哪一步响什么；Moga 上钩另算 */
const ROD_SOUND: Partial<Record<RodSay, WalkSound>> = { cast: 'again', plop: 'slime', bite: 'talk', hook: 'splash', landed: 'coin', aboard: 'land' }
/** 把 Moga 钓上来，就算捡到了 */
const CATCH = 'pier'
/** 从多高掉下来，落地才有一声 */
const DROP = 60

/** 斗鱼开播那一站：走到这儿，标题「女流」后面蹦出「66」 */
const OPENING = 'door-156277'
/** 停在书桌跟前时 `asking` 的值 */
const DESK = 'desk'

/** 一秒走几格：往前往后、按着还是点一下，都一样快 */
const PACE = 42
/** 跳板、鱼丸、一盏盏亮起来的灯都摆在这一站后面 */
const RIDE_STOP = 'licence'
/** 离《结石记》那一站几格以内，跳一下能抖着壮壮：从他等着的地方，到大夫、救护车后面 */
const inPain = (cells: number) => cells > -16 && cells < STONE_WALL + 30
/** 壮壮疼着，跟不上快的：她走慢一点，也不翻二段跳 */
const GENTLE = 0.85
/** 顶着过不去的地方不放，隔这么久算又顶了一下 */
const SHOVE_MS = 620
const BARE: readonly Wearer[] = []
/** 按住 Shift 跑起来有多快；离艾瑞克几格以内抱得到他 */
const DASH = 1.8
const HUG = 22
/** 离一样东西这么远还算在它跟前：在这儿跳，才掉得出东西 */
const REACH = 30
/** 走过头盔时，隔着几格就捡得到 */
const PICK = 6
/** 升旗的时候放多久烟花 */
const PARTY_MS = 6500
/** 点了很远的地方才小跑过去 */
const FAR = 150
/** 按键点一下也至少挪这么久，不然看不出动过 */
const TAP_MS = 90
/** 点一下（不是按着）那种跳，算按了多久 */
const TAP_JUMP_MS = 110
/** 手指玩的：按键换一套，也不能拖着路面走 */
const COARSE = '(pointer: coarse)'

/** 远处的轮廓：校园的矮房子和树，然后是城里的楼，最后又矮下来。写死的伪随机，服务端与浏览器一致。 */
function skyline(width: number): string {
  let d = ''
  let x = -8
  let i = 0
  while (x < width) {
    const n = Math.abs(Math.sin(i * 91.7 + 3) * 1000) % 1
    const m = Math.abs(Math.sin(i * 37.1 + 11) * 1000) % 1
    const city = Math.sin(Math.min(1, Math.max(0, (x / width - 0.18) / 0.52)) * Math.PI)
    const w = 10 + Math.round(n * 12)
    const h = Math.round(8 + m * 8 + city * (10 + n * 20))
    d += `M${x} ${60 - h}h${w}v${h}h-${w}z`
    if (city < 0.25 && m > 0.4) d += `M${x + 2} ${58 - h}h${w - 4}v2h-${w - 4}zM${x + 4} ${56 - h}h${Math.max(2, w - 8)}v2h-${Math.max(2, w - 8)}z`
    else if (n > 0.6) d += `M${x + Math.floor(w / 2)} ${54 - h}h1v6h-1z`
    x += w + (m > 0.7 ? 3 : 0)
    i++
  }
  return d
}

/** 等着她的人蹦一下 */
const cheer = (node: Element, delay = 0) => { node.animate([{ transform: 'none' }, { transform: 'translateY(calc(var(--u) * -5))' }, { transform: 'none' }], { duration: 320, delay, easing: 'steps(5)' }) }

type Saying = { who: SpriteName; words: string; id: number; back?: boolean }

/** 说的话一个字一个字打出来；没有字的只是个小表情。 */
/**
 * 说话的人贴着屏幕边，话就往里挪一挪，别给切掉；站在路边的人画在她后面，她正好挡着字的话，牌子抬到她头顶上去。
 * 说着说着人还会挪地方，所以隔一会儿再量一次。
 */
const keepIn = (node: HTMLElement | null) => {
  if (!node) return
  let [off, lift] = [0, 0]
  const her = node.closest('.walk__cast') ? null : node.closest('.walk')?.querySelector('.walk__person--you .walk__figure')
  const fit = () => {
    const [{ left, right, top, bottom }, host] = [node.getBoundingClientRect(), node.parentElement?.getBoundingClientRect()]
    const width = document.documentElement.clientWidth
    if (!host || host.right <= 0 || host.left >= width) return
    const next = left - off < 8 ? 8 - left + off : Math.min(0, width - 8 - right + off)
    const body = her?.getBoundingClientRect()
    const more = body && body.left < right + next - off && body.right > left + next - off && body.top < bottom && body.bottom > top ? bottom - body.top + 8 : 0
    if (Math.abs(next - off) < 1 && !more) return
    off = next
    lift += more
    node.style.transform = `translate(${off}px, ${-lift}px)`
  }
  fit()
  const timer = window.setInterval(fit, 120)
  return () => window.clearInterval(timer)
}

function Bubble({ saying, who }: { saying: Saying | null; who: SpriteName }) {
  if (saying?.who !== who) return null
  return (
    <span key={saying.id} ref={keepIn} data-back={saying.back ? '' : undefined} className="walk__say">
      {[...saying.words].map((char, i) => <span key={i} style={{ animationDelay: `${i * 70}ms` }}>{char}</span>)}
    </span>
  )
}

const OUTLINE = '#fff6e6'
/** 底离路面几格；就在路面上的不用写 */
const up = (high: number): CSSProperties => (high ? { bottom: `calc(var(--u) * ${FLOOR + high})` } : {})
/** 路边的东西说过话了，记在「听过的」里，用这个名字，免得和站名撞上 */
const seenKey = (id: string) => `seen:${id}`
/** 迈步的四拍 */
const STRIDE = [1, 0, 2, 0] as const
const STRIDE_MS = 135
/** 站住多久，朵朵和小涡就自己玩起来 */
const IDLE_MS = 1600
const HOP_MS = 520
/** 跟着她的人一步跳得上多高 */
const CLIMB = 26

/** 软的东西被踩了一脚 */
const SQUASH: Keyframe[] = [{ transform: 'none' }, { transform: 'scale(1.2, 0.6)' }, { transform: 'scale(0.92, 1.12)' }, { transform: 'none' }]

type Walk = {
  to: (index: number) => void
  toX: (x: number) => void
  step: (direction: -1 | 1) => void
  /** 按着 ◀ ▶ 或者方向键：按多久走多久，松手就停 */
  drive: (direction: -1 | 0 | 1) => void
  stop: () => void
  /** 起跳；按到 `fall` 为止，按得越久跳得越高。空中再来一次就是二段跳 */
  jump: () => void
  /** 主按键：平时是跳，带着武器的时候是攻击；也是按到 `fall` 为止 */
  act: () => void
  /** 按 ↓：从站着的地方往下跳一层。在地上就没有下一层，返回 false */
  sink: () => boolean
  /** 按住 Shift：跑 */
  run: (on: boolean) => void
  /** 抱起艾瑞克，或者把他放下；够不着就什么也不做 */
  carry: () => boolean
  /** 点了远处的艾瑞克：走过去抱起来 */
  fetch: () => void
  /** E：在车上就下车，在车跟前就上车，不然就是抱艾瑞克 */
  use: () => void
  /** 点了她的车：走过去上车；已经在车上就下来 */
  ride: () => void
  fall: () => void
  /** 三个人的手在扎昆场子里的哪儿 */
  hands: () => readonly Hand[]
  /** 头盔落地了 */
  spoils: () => void
  /** 路边的东西变了样子：脚下还在不在 */
  settle: () => void
  /** 有人说话：站住听，说完放开。手上按着的键、要去的地方都记着，放开就接着走 */
  hold: (on: boolean) => void
  /** 脚踩在实处 */
  grounded: () => boolean
  /** 那几句说完了，扎昆的音乐可以响了 */
  tune: () => void
  /** 路没动，把人和跟着人的东西重新摆一遍 */
  refresh: () => void
  /** 放了一轮，手往后一顿 */
  recoil: () => void
  /** 点了半空那只箱子：先走到底下，在底下了就跳 */
  reach: () => void
  hopOne: (who: SpriteName) => void
  /** 原地抖一下 */
  jolt: (who: SpriteName) => void
  /** 她站在第几格 */
  where: () => number
  /** 一家人依次跳进抽屉，都进去了再叫 `done` */
  dive: (done: () => void) => void
  /** 从时光隧道出来：回到书桌前，或者从头再走 */
  leave: (again: boolean) => void
  /** 走到最后一幕了：从此都算解锁 */
  finish: () => void
}
const IDLE: Walk = { to: () => {}, toX: () => {}, step: () => {}, drive: () => {}, stop: () => {}, jump: () => {}, act: () => {}, sink: () => false, tune: () => {}, run: () => {}, carry: () => false, fetch: () => {}, use: () => {}, ride: () => {}, fall: () => {}, hands: () => [], spoils: () => {}, recoil: () => {}, settle: () => {}, hold: () => {}, grounded: () => true, refresh: () => {}, reach: () => {}, hopOne: () => {}, jolt: () => {}, where: () => 0, dive: () => {}, finish: () => {}, leave: () => {} }

export function HomeWalk({ stops: given, trip, endLabel, portrait, intro }: {
  stops: readonly WalkStop[]
  /** 时光隧道里飞过的回忆 */
  trip: readonly TripStop[]
  /** 隧道出口拼字用的照片图集；没有就用彩色小方块拼 */
  /** 路尽头那块牌子上的字 */
  endLabel?: string
  portrait: ReactNode
  /** 还没迈步时对话框里的自我介绍 */
  intro: ReactNode
}) {
  const t = useSiteTexts()
  /** 先拼成一个字符串：文案没变，路就不用重铺 */
  const ownWords = JSON.stringify(given.map(({ words }) => [words.title ? t(words.title) : null, words.body ? t(words.body) : null]))
  const stops = useMemo(() => {
    const own = JSON.parse(ownWords) as (readonly [string | null, string | null])[]
    return given.map((stop, i) => ({ ...stop, title: own[i][0] ?? stop.title, body: own[i][1] ?? stop.body }))
  }, [given, ownWords])
  const rootRef = useRef<HTMLDivElement>(null)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const farRef = useRef<SVGSVGElement>(null)
  const landRef = useRef<HTMLDivElement>(null)
  const yarnRef = useRef<HTMLSpanElement>(null)
  const zakumRef = useRef<Zakum>(null)
  /** 画着小人的节点：`nvliu`、`paopao` 是走着的，`wait:paopao` 是还在路边等的 */
  const castRef = useRef(new Map<string, HTMLDivElement>())
  const worldRef = useRef<HTMLDivElement>(null)
  const walkRef = useRef<Walk>(IDLE)
  const landedRef = useRef<() => void>(() => {})
  const perchedRef = useRef<(ledge: Ledge) => void>(() => {})
  const touchRef = useRef<(id: string, done?: () => void) => void>(() => {})
  const speakRef = useRef<(lines: readonly WalkLine[], done?: () => void) => void>(() => {})
  const brushRef = useRef<(id: string) => void>(() => {})
  /** 正按着哪边：文案到了、整条路重新铺一遍的时候，按着的还算数 */
  const thumbRef = useRef<-1 | 0 | 1>(0)
  const turnsRef = useRef<ReturnType<typeof createTurns> | null>(null)
  /** 顶在过不去的地方：是哪一道坎 */
  const barredRef = useRef<(key: string) => void>(() => {})
  const joltRef = useRef<() => boolean>(() => false)
  const listenRef = useRef<(key: string) => void>(() => {})
  const dragRef = useRef<{ x: number; left: number; moved: boolean } | null>(null)
  const toldRef = useRef<Partial<Record<SpriteName, number>>>({})
  const sayingId = useRef(0)
  /** 听过的几处 */
  const heardRef = useRef(new Set<string>())
  /** 去过的几站 */
  const readRef = useRef(new Set<number>())
  const talkingRef = useRef(false)
  const hushRef = useRef<() => void>(() => {})
  const [at, setAt] = useState(-1)
  /** 眼前是哪一站；走在半路上是空的 */
  const [scene, setScene] = useState<string | null>(null)
  /** 站在书桌跟前，等着拉开抽屉 */
  const [asking, setAsking] = useState<string | null>(null)
  const [talking, setTalking] = useState(false)
  /** 抽屉拉开了 */
  const [drawer, setDrawer] = useState(false)
  /** 正在时光隧道里 */
  const [tripping, setTripping] = useState(false)
  const askingRef = useRef<string | null>(null)
  useEffect(() => { askingRef.current = asking }, [asking])
  const [started, setStarted] = useState(false)
  const [saying, setSaying] = useState<Saying | null>(null)
  /** 结石：大夫还没说 → 该跳了 → 跳出来了 */
  const [stone, setStone] = useState<'in' | 'due' | 'out'>('in')
  /** 石头没抖出来就想走：提示里亮出还差几下 */
  const [nudged, setNudged] = useState(false)
  const [shaken, setShaken] = useState(0)
  /** 在《结石记》那一段路上：从哪头走过来都算 */
  const [ailing, setAiling] = useState(false)
  const [trophy, setTrophy] = useState<'none' | 'given' | 'kept'>('none')
  const [found, setFound] = useState<readonly WalkFind[]>([])
  /** 已经跳出过东西，知道跳了会有惊喜；再走一遍也不用重新教 */
  const [taught, setTaught] = useState(false)
  /** 走到武器架旁边，三个人都拿上了家伙 */
  const [armed, setArmed] = useState(false)
  /** 在船上的时候，跳的键管甩竿、提竿 */
  const [rod, setRod] = useState<RodKey | null>(null)
  /** 钓上来过了：不用再告诉他怎么钓 */
  const [fished, setFished] = useState(false)
  /** 在车跟前、正开着车、上过也下过了 */
  const [besideCar, setBesideCar] = useState(false)
  const [driving, setDriving] = useState(false)
  const [drove, setDrove] = useState(false)
  /** 动过手了，头顶那块「攻击」就不用再挂着 */
  const [struck, setStruck] = useState(false)
  /** 打完以后谁戴上了头盔；没打完是空的 */
  const [helmets, setHelmets] = useState<readonly Wearer[] | null>(null)
  /** 快走到扎昆了，先把它取来 */
  const [close, setClose] = useState(false)
  /** 头盔摘下来了：在隧道里、最后一幕按的，回到路上也不戴 */
  const [bare, setBare] = useState(false)
  const bareRef = useRef(bare)
  useEffect(() => { bareRef.current = bare }, [bare])
  /** 塔顶的旗升起来了；正在放烟花；跳进水里溅起来的那一下 */
  const [flag, setFlag] = useState(false)
  const [party, setParty] = useState(false)
  const [splash, setSplash] = useState<{ x: number; y: number; tone: string; id: number } | null>(null)
  /** 高处的小惊喜：落下来的一阵、关掉的几盏灯、顶出来的箱子、吃了什么，见 walk-secrets */
  const [rain, setRain] = useState<{ kind: RainKind; id: number } | null>(null)
  const [out, setOut] = useState<Readonly<Record<number, true>>>({})
  const [opened, setOpened] = useState<readonly string[]>([])
  const openedRef = useRef(opened)
  const [power, setPower] = useState<{ kind: Power; id: number } | null>(null)
  const powerRef = useRef<Power | null>(null)
  /** 离开这一页时要记住的东西，见 walk-progress */
  const keepRef = useRef<{ found: readonly WalkFind[]; trophy: boolean; stone: 'in' | 'due' | 'out'; helmets: readonly Wearer[] | null }>({ found, trophy: false, stone, helmets })
  useEffect(() => { keepRef.current = { found, trophy: trophy !== 'none', stone, helmets } }, [found, helmets, stone, trophy])
  // 刚戴上头盔：那几个圈也摆到人身后
  useEffect(() => { if (helmets?.length) walkRef.current.refresh() }, [helmets, close])
  /** 换上的皮套，和刚换上时的那一下闪光 */
  const [skin, setSkin] = useState<{ name: SkinName | null; flash: number }>({ name: null, flash: 0 })
  /** 路边的东西各换到第几个样子了，和她头顶亮着的称号 */
  const [looks, setLooks] = useState<Readonly<Record<string, number>>>({})
  const looksRef = useRef(looks)
  const [rank, setRank] = useState<string | null>(null)
  /** 艾瑞克：抱着，或者放在第几格（没动过是空的）；`near`：就在她手边 */
  const [pal, setPal] = useState<Pal>(PAL_HOME)
  const palRef = useRef(pal)
  /** 出租车载着他们开过去了没有 */
  const [hired, setHired] = useState(false)
  const [near, setNear] = useState(false)
  /** 两扇会动的门各动到第几个样子，见 walk-doors */
  const [doors, setDoors] = useState<Readonly<Record<string, number>>>({})
  const doorsRef = useRef(doors)
  const doorTimer = useRef(0)
  /** 刚跳出来、还在往上飘的那一件 */
  const [popped, setPopped] = useState<{ stop: number; name: WalkFind; id: number } | null>(null)

  const last = stops.length - 1
  const places = useMemo(() => placesOf(stops), [stops])
  const end = places[last] ?? START
  const exitAt = end + EXIT
  const farWidth = Math.round(exitAt * 0.4) + 620
  const boxAt = useMemo(() => skinBoxAt(stops, places), [places, stops])
  const things = useMemo(() => scenery(stops, places), [stops, places])
  const ground = useMemo(() => groundAlong(stops, places), [stops, places])
  /** `base`：他脚下那块地多高 */
  const seat = useCallback(<T extends { stop: string; who: SpriteName; spot: number }>(list: readonly T[]) => list.flatMap((item) => {
    const index = stops.findIndex((stop) => stop.id === item.stop)
    return index < 0 ? [] : [{ ...item, ...spriteSize(item.who), at: places[index], base: ground(places[index] + item.spot) }]
  }), [ground, stops, places])
  const family = useMemo(() => seat(FAMILY), [seat])
  const escorts = useMemo(() => seat(ESCORTS), [seat])
  const meets = useMemo(() => seat(MEETS), [seat])
  const props = useMemo(() => placedProps(stops, places), [places, stops])
  /** 艾瑞克这会儿在哪就算在哪；抱着的时候路上没有他 */
  const placed = useMemo(() => withCab(withPal(props, pal, ground), hired), [ground, hired, pal, props])
  const pool = useMemo(() => { const i = stops.findIndex((stop) => stop.id === POOL.stop); return i < 0 ? null : { from: places[i] + POOL.from, to: places[i] + POOL.to } }, [places, stops])
  const lake = useMemo(() => waterOf(stops, places), [places, stops])
  const veiled = useMemo(() => hiddenBlocks(stops, places), [places, stops])
  /** 路上能踩、能顶、一踩就弹的东西，见 walk-road；会变样子的另算 */
  const air = useMemo((): LeapWorld => ({
    ground,
    ledges: [...steadyLedges(stops, places, things, t), ...boxLedge(boxAt)],
    bouncy: roadBouncy(stops, places),
    blocks: [...roadBlocks(props, boxAt), ...veiled.map((one) => ({ id: one.id, from: one.x, to: one.x + BLOCK.w, bottom: one.lift }))],
  }), [boxAt, ground, places, props, stops, t, things, veiled])
  const gates = useMemo(() => [
    ...stops.flatMap((stop, i) => (hasVoice(stop.id) ? [{ key: stop.id, x: places[i] }] : [])),
    ...meets.flatMap((one) => (hasVoice(one.who) ? [{ key: one.who as string, x: one.at + one.spot - (one.early ?? 0) - MEET_GAP }] : [])),
    // 看得见扎昆了，还没拿武器
    { key: ZAKUM_TUNE, x: end + RACK_AT - 22 },
  ].sort((a, b) => a.x - b.x), [end, meets, places, stops])
  const far = useMemo(() => skyline(farWidth), [farWidth])
  const finds = useMemo(() => stops.flatMap((stop) => (isFind(stop.art) ? [stop.art] : [])), [stops])
  const complete = finds.length > 0 && found.length === finds.length

  /** 一句接一句说完。带原声的等声音真的放完，别的给人留够看字的时间。 */
  const tell = useCallback((lines: readonly WalkLine[], after?: () => void, over?: () => void) => {
    let live = true
    const timers: number[] = []
    const wait = (ms: number) => new Promise<void>((resolve) => { timers.push(window.setTimeout(resolve, ms)) })
    const next = async (i: number): Promise<void> => {
      const line = lines[i]
      if (!line) { live = false; setSaying(null); after?.(); over?.(); return }
      const words = line.text ? t(line.text) : line.mark ?? ''
      if (words) {
        setSaying({ who: line.who, words, id: ++sayingId.current, back: line.back })
        const read = wait(1300 + words.length * 130)
        // 网络太慢、声音卡住的话也不会一直堵在这儿
        if (line.voice) await Promise.race([playWalkVoice(line.voice.src).then(() => wait(350)), wait(line.voice.ms + 4000)])
        else if (line.text) playWalkSound('talk')
        await read
      }
      if (live) await next(i + 1)
    }
    void next(0)
    return () => {
      hushWalkVoice()
      if (!live) return
      live = false
      timers.forEach((timer) => window.clearTimeout(timer))
      setSaying(null)
      over?.()
    }
  }, [t])

  /** 一个说完下一个才开口；说的时候她站住听，见 walk-turns */
  const turns = useMemo(() => createTurns({ where: () => walkRef.current.where(), grounded: () => walkRef.current.grounded(), hold: (on) => walkRef.current.hold(on) }), [])
  useEffect(() => { turnsRef.current = turns; turns.open(); return () => turns.close() }, [turns])
  /** 说这几句：`done` 是说完了，或者被打断了 */
  const speak = useCallback((lines: readonly WalkLine[], done?: () => void, after?: () => void) => {
    hushRef.current()
    hushRef.current = tell(lines, after, done)
  }, [tell])
  useEffect(() => { speakRef.current = speak }, [speak])

  /** 演一小段：从头开始，一幕一幕换到底；正演着就不重来 */
  const playing = useRef(new Map<string, number>())
  /** 等着轮到它演的 */
  const waitingRef = useRef(new Set<string>())
  const play = useCallback(({ id, plays = [], says, later }: (typeof PROPS)[number], done?: () => void) => {
    if (playing.current.has(id)) { done?.(); return }
    let [acted, speaking] = [false, 0]
    const over = () => {
      if (!acted || speaking) return
      if (later) turns.take({ free: true, run: (end) => speak(later, end) })
      done?.()
    }
    const say = (look: number) => { const lines = says?.[look]; if (lines) { speaking += 1; speak(lines, () => { speaking -= 1; over() }) } }
    const show = (look: number) => { looksRef.current = { ...looksRef.current, [id]: look }; setLooks(looksRef.current) }
    const next = (i: number) => {
      const act = plays[i]
      if (!act) { playing.current.delete(id); acted = true; over(); return }
      playing.current.set(id, window.setTimeout(() => {
        show(i + 1)
        if (act[1]) playWalkSound(act[1])
        if (act[2]) walkRef.current.hopOne(act[2])
        if (act[3]) {
          speaking += 1
          void Promise.race([playWalkVoice(act[3]), new Promise((resolve) => window.setTimeout(resolve, 11000))]).then(() => { speaking -= 1; over() })
        }
        say(i + 1)
        next(i + 1)
      }, act[0]))
    }
    show(0)
    say(0)
    next(0)
  }, [speak, turns])
  useEffect(() => { const timers = playing.current; return () => { timers.forEach((timer) => window.clearTimeout(timer)); timers.clear() } }, [])

  /** 《寻找霹雳侠》那道题：答错了壮壮挨一下皮筋，姐弟俩拌两句嘴；答对了桌子后面的人一起挥手 */
  const answered = useCallback((letter: Answer) => {
    const right = letter === RIGHT
    const missed = (['a', 'b', 'c', 'd'] as const).filter((one) => one !== RIGHT && looksRef.current[`answer-${one}`]).length
    if (right) { looksRef.current = { ...looksRef.current, [PILI_CREW]: 1 }; setLooks(looksRef.current); setParty(true); playWalkSound('clear') }
    else {
      // 皮筋先拉长，啪地弹回他脸上
      const brother = castRef.current.get('musketeer')
      brother?.toggleAttribute('data-snapped', true)
      window.setTimeout(() => { brother?.toggleAttribute('data-snapped', false); walkRef.current.hopOne('musketeer') }, 420)
    }
    turns.take({ run: (done) => speak(right ? QUIZ.right : QUIZ.wrong[Math.min(missed, QUIZ.wrong.length) - 1], done) })
  }, [speak, turns])

  /** 碰了路边的东西一下：换个样子，有称号的给她戴上，有话的让人说 */
  const touch = useCallback((id: string, done?: () => void) => {
    const prop = PROPS.find((one) => one.id === id)
    if (!prop || gone(prop, looksRef.current)) { done?.(); return }
    // 已经在排队了：碰它、点它、走过它，都算同一遍
    if (!done && waitingRef.current.has(id)) return
    if (talks(prop) && (done || !prop.plays)) heardRef.current.add(seenKey(id))
    if (prop.plays) {
      // 散了就是散了，不再从头演
      if (prop.stays && looksRef.current[id] === prop.looks.length - 1) { playWalkSound('land'); done?.() }
      else if (done || !talks(prop)) play(prop, done)
      // 正演着、或者已经在排队了，再碰一下不多排一遍；轮到的时候重新看一眼，演完了的就不再说第二遍
      else if (!playing.current.has(id)) {
        waitingRef.current.add(id)
        turns.take({ run: (end) => { waitingRef.current.delete(id); touchRef.current(id, end) }, miss: () => waitingRef.current.delete(id) })
      }
      return
    }
    const before = looksRef.current[id] ?? 0
    const look = nextLook(prop, before)
    const shut = prop.shelf ? Object.fromEntries(PROPS.filter((one) => one.shelf === prop.shelf).map((one) => [one.id, 0])) : {}
    looksRef.current = { ...looksRef.current, ...shut, [id]: look }
    setLooks(looksRef.current)
    // 过了这一关就记着，下次回来不用再过
    if (prop.bars && gone(prop, looksRef.current)) heardRef.current.add(id)
    playWalkSound(prop.sound)
    const node = scrollerRef.current?.querySelector(`[data-prop="${id}"]`)
    if (node) animateOver(node, [{ transform: 'none' }, { transform: 'scale(1.08, 0.9)' }, { transform: 'translateY(calc(var(--u) * -3)) scale(0.97, 1.04)' }, { transform: 'none' }], { duration: 300, easing: 'steps(5)' })
    const title = prop.ranks?.[look]
    if (title) setRank(title)
    const lines = look === before ? undefined : prop.says?.[look]
    if (!lines) done?.()
    else if (done) speak(lines, done)
    else turns.take({ run: (end) => speak(lines, end) })
    if (look !== prop.looks.length - 1) return
    if (prop.answer && look !== before) answered(prop.answer)
    if (prop.party) setParty(true)
    const { rain: falls } = prop
    if (falls) setRain((now) => now ?? { kind: falls, id: performance.now() })
  }, [answered, play, speak, turns])
  /** 跳着碰到的：说过的那一段不再从头演，想再看就点它 */
  const brush = useCallback((id: string) => {
    const prop = PROPS.find((one) => one.id === id)
    if (prop?.plays && talks(prop) && heardRef.current.has(seenKey(id))) playWalkSound('land')
    else touch(id)
  }, [touch])
  useEffect(() => { touchRef.current = touch; brushRef.current = brush }, [brush, touch])

  // 坎过去了：前面的路接着铺
  useEffect(() => { walkRef.current.refresh() }, [looks, stone])
  // 样子一变，站在上面的人要么跟着高一截，要么掉下来
  useEffect(() => { walkRef.current.settle() }, [looks, opened, pal])
  useEffect(() => {
    if (!rain) return
    const timer = window.setTimeout(() => setRain(null), 7000)
    return () => window.clearTimeout(timer)
  }, [rain])
  useEffect(() => {
    powerRef.current = power?.kind ?? null
    if (!power) return
    const timer = window.setTimeout(() => setPower(null), POWER_MS)
    return () => window.clearTimeout(timer)
  }, [power])
  useEffect(() => {
    if (!party) return
    const timer = window.setTimeout(() => setParty(false), PARTY_MS)
    return () => window.clearTimeout(timer)
  }, [party])

  /** 门动一次：开到一半，再开到底（关也一样） */
  const swing = useCallback((id: string) => {
    if (doorsRef.current[id]) return
    const to = (look: number) => { doorsRef.current = { ...doorsRef.current, [id]: look }; setDoors(doorsRef.current) }
    to(1)
    playWalkSound('drawer')
    doorTimer.current = window.setTimeout(() => { to(DOOR_DONE); playWalkSound(id === BACK_DOOR ? 'join' : 'land') }, 240)
  }, [])
  useEffect(() => () => window.clearTimeout(doorTimer.current), [])

  /** 那个人开口。边走边听，走远了也让他把这一句说完 */
  const listen = useCallback((key: string, lines: readonly WalkLine[] = LINES[key] ?? [], done?: () => void) => {
    if (!lines.length) { done?.(); return }
    if (key === STONE_DOCTOR) setStone((now) => (now === 'in' ? 'due' : now))
    // 她说完「我自己给自己放一个吧」，音乐就响
    if (key === ZAKUM_TUNE) { warmBattle(); speak(lines, () => { walkRef.current.tune(); done?.() }); return }
    speak(lines, done, () => {
      // 她喊完那一句，再放过关的小曲
      if (stops.find((stop) => stop.id === key)?.art === 'car') playWalkSound('clear')
    })
  }, [speak, stops])
  useEffect(() => { listenRef.current = (key) => turns.take({ run: (done) => listen(key, undefined, done), miss: () => heardRef.current.delete(key) }) }, [listen, turns])
  useEffect(() => () => { hushRef.current(); hushWalkVoice() }, [])

  /** 拉开抽屉，一家人跳进去 */
  const dive = useCallback(() => {
    if (talkingRef.current) return
    talkingRef.current = true
    setTalking(true)
    setAsking(null)
    setDrawer(true)
    turns.clear()
    hushRef.current()
    playWalkSound('drawer')
    walkRef.current.dive(() => setTripping(true))
  }, [turns])
  useEffect(() => {
    const root = rootRef.current
    const scroller = scrollerRef.current
    const world = worldRef.current
    const cast = castRef.current
    const heard = heardRef.current
    const read = readRef.current
    if (!root || !scroller || !world) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const coarse = window.matchMedia(COARSE)
    let unit = 4
    let view = 0
    /** 她在屏幕上的位置随路程慢慢往右挪：[第几格, 屏幕上多少像素] */
    let marks: [cells: number, px: number][] = []
    let x = START
    let lean = 0
    let facing: 'left' | 'right' = 'right'
    let beat = 0
    let walking = 0
    let movedAt = 0
    let frame = 0
    let goal: number | null = null
    let held: -1 | 0 | 1 = 0
    /** 正要走去的那一格；轻点方向键时从它接着数，连点两下就是两站 */
    let aim: number | null = null
    let heldAt = 0
    /** 手指或者方向键按着哪边 */
    let thumb: -1 | 0 | 1 = 0
    let easing = 0
    let position = START
    let before = 0
    /** 身上的皮套 */
    let worn: SkinName | null = null
    // 去看了一场录像再回来：接着上次的地方站
    const resume = (kept: WalkProgress | null) => {
      if (!kept) return
      for (const i of kept.read) read.add(i)
      for (const key of kept.heard) heard.add(key)
      // 吃完的甘蔗不会又长回来
      // 说过话的那些也停在演完的样子，刷新了、看完录像回来了，都不再从头说一遍
      for (const prop of props) if ((prop.bars && heard.has(prop.id)) || (prop.stays && heard.has(seenKey(prop.id)))) { looksRef.current = { ...looksRef.current, [prop.id]: prop.looks.length - 1 }; setLooks(looksRef.current) }
      x = Math.max(START, Math.min(exitAt, kept.x))
      position = x
      const had = kept.found.filter((name): name is WalkFind => isFind(name as WalkFind))
      const wearing = kept.zakum ? DROPS.map(({ who }) => who).filter((who) => kept.zakum?.includes(who)) : null
      keepRef.current = { found: had, trophy: kept.trophy, stone: kept.stone, helmets: wearing }
      setHelmets(wearing)
      if (wearing) zakumRef.current?.reset(true)
      if (wearing?.length) setClose(true)
      if (kept.bare) setBare(true)
      bareRef.current = kept.bare === true
      setFound(had)
      setStone(kept.stone)
      setTrophy(kept.trophy ? 'kept' : 'none')
      if (had.length > 0) setTaught(true)
      worn = SKINS.find((name) => name === kept.skin) ?? null
      if (worn) setSkin({ name: worn, flash: 0 })
      if (x > START + 1) setStarted(true)
      if (kept.pal) { palRef.current = kept.pal; setPal(kept.pal) }
      setHired(heard.has(TAXI.id))
      setAt(places.filter((place) => place <= x + 26).length - 1)
      doorsRef.current = Object.fromEntries(Object.keys(DOORS).filter((id) => kept.done || read.has(stops.findIndex((stop) => stop.id === id))).map((id) => [id, DOOR_DONE]))
      setDoors(doorsRef.current)
    }
    const palHome = props.find((prop) => prop.id === PAL)
    /** 她离艾瑞克还有几格：不在路上就是够不着 */
    const palGap = () => (!palHome || palRef.current.held ? Infinity : Math.abs(x - (palRef.current.x ?? palHome.x) - palHome.w / 2))
    let closeBy = false
    let fetching = false
    let running = false
    const saved = loadWalkProgress()
    /** Moga 在船上了 */
    let boated = saved?.moga === true
    /** 走完过一次 */
    let finished = saved?.done === true
    resume(saved)
    const keep = () => { saveWalkProgress({ x, read: [...read], heard: [...heard], found: [...keepRef.current.found], trophy: keepRef.current.trophy, stone: finished ? 'out' : keepRef.current.stone, pal: palRef.current, ...(boated ? { moga: true } : {}), ...(worn ? { skin: worn } : {}), ...(finished ? { zakum: DROPS.map(({ who }) => who) } : keepRef.current.helmets ? { zakum: [...keepRef.current.helmets] } : {}), ...(bareRef.current ? { bare: true } : {}), ...(finished ? { done: true } : {}) }) }
    /** 路上所有会拦人站住听的、要过的坎 */
    const everything = [...gates.map((gate) => gate.key), ...Object.keys(LINES), ...props.flatMap((prop) => [...(talks(prop) ? [seenKey(prop.id)] : []), ...(prop.bars ? [prop.id] : [])]), TAXI.id]
    /** 走完过一次：坎都开着，剧情都演完了，扎昆也打过了，捡到的一样不少 */
    const unlock = () => {
      for (const key of everything) heard.add(key)
      tuned = hailed = true
      setHired(true)
      looksRef.current = { ...looksRef.current, ...Object.fromEntries(props.filter((prop) => prop.bars || (prop.stays && talks(prop))).map((prop) => [prop.id, prop.looks.length - 1])) }
      setLooks(looksRef.current)
      doorsRef.current = Object.fromEntries(Object.keys(DOORS).map((id) => [id, DOOR_DONE]))
      setDoors(doorsRef.current)
      const all = DROPS.map(({ who }) => who)
      keepRef.current = { ...keepRef.current, stone: 'out', helmets: all }
      setStone('out')
      setHelmets(all)
      zakumRef.current?.reset(true)
      footing = null
      keep()
    }
    const rides = ridesOf(root, stops, places, still, (what) => {
      if (what === 'landed' || what === 'moga') setFished(true)
      if (what === 'moga') { boated = true; playWalkSound('splash'); playWalkSound('win'); setFound((list) => (list.includes(CATCH) ? list : [...list, CATCH])) } else if (ROD_SOUND[what]) playWalkSound(ROD_SOUND[what])
    }, setRod)
    if (boated) { rides.stow(); setFished(true) }
    const leap = { ...standing(), y: ground(x) }
    /** 是走着掉下来的，不是跳的：落地不算顶了旁边的东西一下 */
    let slipped = false
    let flying = 0
    let flewAt = 0
    let locked = false
    /** 站着听人说话；`onward` 是听完接着要去的地方 */
    let listening = false
    let onward: number | null = null
    let station = -1
    const [rackAt, fieldAt] = [end + RACK_AT, end + FIELD_AT]
    const sickAt = places[stops.findIndex((stop) => stop.id === STONE_STOP)]
    /** 路边等着的那辆出租车。`fare`：这一趟正在走；`aboard`：人在车上；`quit`：这一页要拆了，不走了 */
    const cab = props.find((prop) => prop.id === TAXI.id)
    const cabs = [...root.querySelectorAll<HTMLElement>('[data-cab]')]
    let hailed = false
    let fare: object | null = null
    let aboard = false
    let quit = () => {}
    /** 切到后台太久，这一趟不等了：直接到地方下车 */
    let arrive = () => {}
    /** 手里拿着家伙：从武器架到扎昆身后，没打完的时候 */
    let ready = false
    /** 两道坎，跟老关卡一样：壮壮的石头没抖出来、甘蔗没吃完，往前就过不去；往回走不拦 */
    const walls = [
      ...(sickAt === undefined ? [] : [{ key: STONE_STOP, x: sickAt + STONE_WALL, open: () => keepRef.current.stone === 'out' }]),
      ...props.filter((prop) => prop.bars).map((prop) => ({ key: prop.id, x: prop.x - PROP_GAP, open: () => heard.has(prop.id) || gone(prop, looksRef.current) })),
    ].sort((a, b) => a.x - b.x)
    const barred = () => walls.find((wall) => x <= wall.x + 1 && !wall.open())
    /** 这会儿最远能走到第几格 */
    const limit = () => barred()?.x ?? exitAt
    let shoved = 0
    const shove = () => {
      const wall = barred()
      if (!wall || listening || locked || performance.now() - shoved < SHOVE_MS) return
      shoved = performance.now()
      barredRef.current(wall.key)
    }
    const caring = () => sickAt !== undefined && keepRef.current.stone !== 'out' && inPain(x - sickAt) && guides.some((one) => one.phase !== 'before')
    const greeted = new Set<string>()
    const greeting: number[] = []
    const cars = [...world.querySelectorAll<HTMLElement>('[data-drives]')]
    const named = (node: HTMLElement | null | undefined) => {
      if (!node) return
      node.dataset.named = ''
      window.setTimeout(() => { delete node.dataset.named }, NAMED_MS)
    }
    /** 天上飘的鱼丸、等着她过来才亮的灯 */
    const treats = [...world.querySelectorAll<HTMLElement>('[data-treat]')]
    const dark = [...world.querySelectorAll<HTMLElement>('[data-lamp]')]
    const eaten = new Set<HTMLElement>()
    const nibble = (was: number) => {
      const [from, to] = [Math.min(was, x) - 6, Math.max(was, x) + 6]
      const [low, high] = [leap.y - 6, leap.y + HEAD + (seated ? 6 : 1)]
      for (const one of treats) {
        const [at, lift] = [Number(one.dataset.treat), Number(one.dataset.lift)]
        if (eaten.has(one) || at < from || at > to || lift + 7 < low || lift > high) continue
        eaten.add(one)
        one.dataset.eaten = ''
        playWalkSound('coin')
      }
    }
    let dives: Animation[] = []
    let diving = 0

    const paint = (key: string, who: SpriteName, next: SpriteFrame) => {
      const node = cast.get(key)
      const drawn = `${who}:${next}`
      if (!node || node.dataset.frame === drawn) return
      const ctx = node.querySelector('canvas')?.getContext('2d')
      if (!ctx) return
      node.dataset.frame = drawn
      drawSprite(ctx, who, next, OUTLINE)
    }
    /** `m`：他在路上第几格；离她超过 `gap` 才迈步，所以她掉头时会先从他们身边走过去，他们再跟上来 */
    const mates = family.map((mate) => ({ ...mate, m: mate.at + mate.spot, high: 0, joined: false, moved: false, way: 0, settling: 0 }))
    const guides = escorts.map((one) => ({ ...one, m: one.at + one.spot, high: 0, phase: 'before' as 'before' | 'with' | 'after', joins: false, moved: false, way: 0 }))
    /** 她最近一次站在哪个顶上；跳起来的时候还算在那儿，落到地上才算下来 */
    let roof: Ledge | null = null
    /** 跟着她的人站多高：她脚下那个顶一步跳得上去、他也正好在上头，就跟上去；不然走他的路面 */
    const footOf = (m: number) => {
      const low = rides.lay(m)
      return roof && low >= 0 && m >= roof.from && m <= roof.to && roof.top - low <= CLIMB ? roof.top : low
    }
    /** 把他摆到该站的高度；上下一个台阶是跳过去的，不是闪过去的 */
    const settleAt = (one: { m: number; high: number }, node: HTMLElement | undefined, left: number) => {
      const was = one.high
      one.high = footOf(one.m)
      if (!node) return
      lie(node, one.high)
      node.style.transform = `translate(${left}px, ${snap(-one.high * unit)}px)`
      const step = one.high - was
      if (still || Math.abs(step) < 5) return
      const top = Math.min(step, 0) - 5
      node.querySelector('.walk__body')?.animate([
        { transform: `translateY(${step * unit}px)`, easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' },
        { transform: `translateY(${top * unit}px)`, offset: step > 0 ? 0.6 : 0.3, easing: 'cubic-bezier(0.6, 0, 0.8, 0.3)' },
        { transform: 'translateY(0)' },
      ], { duration: 320 })
    }
    /** 站得高了、泡在水里了：名字还是写在路面上，水里的套个圈 */
    const lie = (node: HTMLElement | undefined, high: number) => {
      if (!node || node.dataset.high === String(high)) return
      node.dataset.high = String(high)
      node.style.setProperty('--rise', String(high))
      node.toggleAttribute('data-soaked', high < 0)
    }
    const others = meets.map((one) => ({ ...one, x: one.at + one.spot - (one.early ?? 0), shown: false }))
    const pose = () => {
      root.dataset.facing = facing
      const step = (offset: number, way = 0): SpriteFrame => (walking ? `${facing}${STRIDE[(beat + offset) % 4]}` : way ? `${way > 0 ? 'right' : 'left'}${STRIDE[(beat + offset) % 4]}` : 'stand')
      paint('nvliu', worn ?? 'nvliu', aboard ? 'right0' : seated ? `${facing}0` : leap.airborne ? 'jump' : step(0))
      for (const cabin of cabs) { cabin.toggleAttribute('data-moving', walking > 0); cabin.toggleAttribute('data-bump', walking > 0 && beat % 2 === 0) }
      rolling?.toggleAttribute('data-bump', walking > 0 && beat % 4 === 0)
      rolling?.toggleAttribute('data-fast', seated && walking > 0 && gear > 2.6)
      rides.swing(walking ? beat : null, leap.airborne)
      mates.forEach((mate, i) => { if (mate.joined) paint(mate.who, mate.who, crew.includes(mate.who) ? `${facing}0` : mate.moved || mate.way ? step(i + 1, mate.way) : 'stand') })
      guides.forEach((one) => { if (one.phase === 'with') paint(`with:${one.who}`, one.who, aboard ? 'right0' : one.moved || one.way ? step(1, one.way) : 'stand') })
    }
    /** 她站住歇一会儿，朵朵和小涡就扔着毛线球玩起来；一走就收 */
    let romping = 0
    let toss: Animation | null = null
    /**
     * 名字挤在一起就上下错开：她的永远在第一行，别人从左到右排，碰上了就往下挪一行。
     * 走着的时候隔一会儿排一次，停下来再排一次；只量位置，不动别的。
     */
    let plating = 0
    const plates = () => {
      const labels = [...root.querySelectorAll<HTMLElement>('.walk .walk__name')].flatMap((node) => {
        const box = node.getBoundingClientRect()
        return box.width && box.right > 0 && box.left < window.innerWidth && getComputedStyle(node).visibility === 'visible' ? [{ node, from: box.left - 3, to: box.right + 3, hers: node.closest('.walk__person--you') ? 0 : 1 }] : []
      }).sort((a, b) => a.hers - b.hers || a.from - b.from)
      const rows: { from: number; to: number }[][] = [[], [], []]
      for (const { node, from, to } of labels) {
        const free = rows.findIndex((row) => row.every((one) => to < one.from || from > one.to))
        const row = free < 0 ? rows.length - 1 : free
        rows[row].push({ from, to })
        if ((node.dataset.row ?? '0') !== String(row)) { node.dataset.row = String(row); node.style.setProperty('--row', String(row)) }
      }
      root.toggleAttribute('data-rows', rows[1].length > 0)
    }
    const replate = (wait: number) => { if (!plating) plating = window.setTimeout(() => { plating = 0; requestAnimationFrame(plates) }, wait) }
    const calm = () => {
      window.clearTimeout(romping)
      toss?.cancel()
      toss = null
      if (yarnRef.current) yarnRef.current.style.visibility = ''
    }
    const romp = (from: 'duoduo' | 'xiaowo') => {
      const yarn = yarnRef.current
      const [thrower, catcher] = [from, from === 'duoduo' ? 'xiaowo' : 'duoduo'].map((who) => mates.find((mate) => mate.who === who))
      if (!yarn || still || ready || locked || walking || !thrower?.joined || !catcher?.joined) return
      const [a, b] = [thrower, catcher].map((mate) => ({ x: (mate.m - 3) * unit - Math.max(0, scroller.scrollLeft), high: rides.lay(mate.m) }))
      if (a.high < 0 || b.high < 0) return
      const spot = (x: number, high: number) => `translate(${snap(x)}px, ${snap(-high * unit)}px)`
      yarn.style.visibility = 'visible'
      hop(cast.get(thrower.who), 4)
      toss?.cancel()
      toss = yarn.animate([
        { transform: spot(a.x, a.high + 9), easing: 'cubic-bezier(0.2, 0.7, 0.5, 1)' },
        { transform: spot((a.x + b.x) / 2, Math.max(a.high, b.high) + 27), easing: 'cubic-bezier(0.5, 0, 0.8, 0.4)' },
        { transform: spot(b.x, b.high + 9) },
      ], { duration: 640, fill: 'forwards' })
      romping = window.setTimeout(() => romp(from === 'duoduo' ? 'xiaowo' : 'duoduo'), 700)
    }
    /** 人和人之间空出几格；戴上头盔连身后的圈都要让开，窄屏上站不下就挨近一点 */
    const spreadOf = () => {
      const [least, most] = keepRef.current.helmets?.length ? [4, 13] : [2, 5]
      return Math.max(least, Math.min(most, Math.floor((view / unit) * 0.1 - 15)))
    }
    /** 她站住了：跟着的人不叠在她身上，也不互相叠着，各走两步到自己的位置上 */
    let tidying = 0
    const untidy = () => {
      window.clearInterval(tidying)
      tidying = 0
      for (const one of [...mates, ...guides]) one.way = 0
    }
    /** 谁挨她最近。到了扎昆跟前炮炮凑上来给她唱，不然手机上只看得见气泡、看不见人 */
    // 炮炮紧跟着她：手机上身后只看得全一个人，要说话的得是看得见的那个
    const line = () => { const all = [...mates].reverse(); return [...all.filter((one) => one.who === 'paopao'), ...all.filter((one) => one.who !== 'paopao')] }
    const tidy = () => {
      untidy()
      if (locked || fare) return
      const spread = spreadOf()
      let behind = seated ? seatOf(seats) + 2 : 2 + spread
      const queue: { one: { m: number; way: number }; gap: number; w: number }[] = []
      for (const mate of line()) {
        if (!mate.joined || crew.includes(mate.who) || (seated && called.has(mate.who)) || (ready && mate.who === 'duoduo')) continue
        queue.push({ one: mate, gap: 5 + behind + mate.w / 2, w: mate.w })
        behind += mate.w - 1 + spread
      }
      for (const one of guides) {
        // 停在他跟前了，他就算跟上了
        if (one.phase === 'before' && x > one.m - 8) { one.joins = true; place() }
        if (one.phase === 'with' && one.m < one.at + one.until) queue.push({ one, gap: MEET_GAP - 1, w: 12 })
      }
      if (!queue.length) return
      const back = facing === 'right' ? -1 : 1
      const room = Math.max(...queue.map(({ gap }) => gap))
      const side = x - room < START ? 1 : x + room > exitAt ? -1 : Math.sign(queue.reduce((sum, { one }) => sum + Math.sign(Math.round(one.m - x)), 0)) || back
      // 艾瑞克趴在地上：从他后面接着排，不站到他身上去
      if (palHome && !palRef.current.held) {
        const lying = (palRef.current.x ?? palHome.x) + palHome.w / 2
        let more = 0
        for (const one of [...queue].sort((a, b) => a.gap - b.gap)) {
          const [spot, need] = [x + side * (one.gap + more), (one.w + palHome.w) / 2 + 2]
          if (Math.abs(spot - lying) < need) more += need - side * (spot - lying)
          one.gap += more
        }
      }
      const shuffle = () => {
        let busy = false
        for (const { one, gap } of queue) {
          const left = x + side * gap - one.m
          one.way = Math.abs(left) > 0.05 ? Math.sign(left) : 0
          if (one.way) busy = true
          one.m += Math.abs(left) < TIDY_STEP || still ? left : one.way * TIDY_STEP
        }
        place()
        return busy
      }
      if (still) { shuffle(); untidy(); return }
      let ticks = 0
      tidying = window.setInterval(() => {
        if (walking || locked || !shuffle()) { untidy(); pose(); return }
        ticks += 1
        if (ticks % 4 === 0) beat += 1
        pose()
      }, 33)
    }
    const rest = () => {
      window.clearInterval(walking)
      walking = 0
      pose()
      calm()
      tidy()
      romping = window.setTimeout(() => romp('duoduo'), IDLE_MS)
    }
    const stride = () => {
      movedAt = performance.now()
      if (walking) return
      calm()
      untidy()
      beat = 0
      walking = window.setInterval(() => {
        if (performance.now() - movedAt > 140) { rest(); return }
        beat += 1
        pose()
        if (beat % 4 === 2 && rides.potted()) playWalkSound('hit')
      }, running && !caring() ? STRIDE_MS / DASH : STRIDE_MS)
      pose()
    }
    const hop = (node: HTMLElement | null | undefined, height: number, delay = 0) => {
      const body = node?.querySelector<HTMLElement>('.walk__body')
      if (!body || still) return null
      const up = `translateY(${-height * unit}px)`
      return body.animate([
        { transform: 'translateY(0)', easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' },
        { transform: up, easing: 'cubic-bezier(0.6, 0, 0.8, 0.3)' },
        { transform: 'translateY(0)' },
      ], { duration: HOP_MS, delay })
    }
    /** 顶到箱子：换下一个皮套，轮完一圈变回自己 */
    const wear = (next: SkinName | null) => {
      worn = next
      setSkin((now) => ({ name: next, flash: now.flash + 1 }))
      pose()
    }
    const bonk = () => {
      playWalkSound('dress')
      wear(SKINS[worn ? SKINS.indexOf(worn) + 1 : 0] ?? null)
      if (!still) root.querySelector('[data-skins] > *')?.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${-6 * unit}px)`, easing: 'ease-in' }, { transform: 'translateY(0)' }], { duration: 260 })
    }
    /** 顶出一只看不见的箱子：里面的东西当场就用上 */
    const unveil = (id: string) => {
      const hidden = veiled.find((one) => one.id === id)
      if (!hidden) return false
      if (openedRef.current.includes(id)) { playWalkSound('land'); return true }
      openedRef.current = [...openedRef.current, id]
      setOpened(openedRef.current)
      setPower({ kind: hidden.gives, id: performance.now() })
      playWalkSound('coin')
      window.setTimeout(() => playWalkSound('clear'), 260)
      return true
    }
    const bump = (id: string) => { if (id === BOX) bonk(); else if (!unveil(id)) brushRef.current(id) }
    /** 她离地多高 */
    const raise = () => {
      for (const who of ready && !crew.includes('duoduo') ? ['nvliu', 'duoduo'] : ['nvliu']) {
        const body = cast.get(who)?.querySelector<HTMLElement>('.walk__body')
        const high = aboard && who === 'nvliu' ? TAXI.sit : leap.y
        if (body && !(seated && who === 'nvliu')) body.style.transform = high ? `translateY(${snap(-high * unit)}px)` : ''
      }
      rides.raise(leap.y)
      garageCar()
    }
    /**
     * 她那辆敞篷车。停着的时候是路上的一件东西；开起来换成和她同一层的那一辆：两层滚动差一帧，车还留在路那一层就会前后乱闪。
     * `carAt` 是她那个位子在第几格，`carWay` 是车头朝哪边；掉头时 `turn` 从 1 翻到 -1，车和后面坐的人一起转过来。
     */
    const parked = root.querySelector<HTMLElement>(`[data-prop="${RIDE.id}"]`)
    const rolling = root.querySelector<HTMLElement>('[data-car]')
    const garage = props.find((prop) => prop.id === RIDE.id)
    const riding = `prop:${RIDE.id}`
    const ramp = props.find((prop) => prop.id === RAMP.id)
    const potAt = stops.findIndex((stop) => stop.id === POT_ROAD.stop)
    const potEnd = potAt < 0 ? undefined : places[potAt] + POT_REST.after + POT.w
    const lane = garage && { from: Math.max(START, ...[lake?.to, pool?.to, potEnd].filter((to) => to !== undefined && to < garage.x).map(Number)) + 4, to: Math.min(exitAt, fieldAt) - 4 }
    const homeAt = (garage?.x ?? 0) + seatOf(0)
    let carAt = homeAt
    let carWay = 1
    let turn = 1
    let turning = { from: 1, at: 0, frame: 0 }
    /** 车现在多长：坐过几个人就是几，人下来了也不缩回去 */
    let seats = 0
    /** 已经坐在车上的人，挨着她的在前；`called` 是正要上来的 */
    let crew: SpriteName[] = []
    const called = new Map<SpriteName, number>()
    let seated = false
    /** 正走过去要上车 */
    let boarding = false
    let atDoor = false
    /** 开得多快：走路的几倍 */
    let gear: number = RIDE.from
    let body = { high: 0, slope: 0 }
    const carSpan = () => spanOf(carAt, carWay, seats)
    /** 她在车里的时候脚下是什么：往右开得上那块跳板 */
    const roadAt = (cells: number) => (seated && ramp && facing === 'right' ? Math.max(ground(cells), rampAt(ramp.x, cells) && ramp.base + rampAt(ramp.x, cells)) : ground(cells))
    /** 后面第几个位子在第几格 */
    const seatAt = (i: number) => carAt - turn * backOf(i)
    const spin = () => {
      if (turn === carWay) return
      const gone = still ? 1 : Math.min(1, (performance.now() - turning.at) / 220)
      turn = gone >= 1 ? carWay : turning.from + (carWay - turning.from) * (Math.round(gone * 5) / 5)
      if (Math.abs(turn) < 0.2) turn = 0.2 * carWay
      if (turn !== carWay && !turning.frame) turning.frame = requestAnimationFrame(() => { turning.frame = 0; garageCar() })
    }
    /** 把两辆里该露面的那辆摆好，坐在上面的人也跟着 */
    const garageCar = () => {
      if (!garage || !parked || !rolling) return
      if (seated && carWay !== (facing === 'right' ? 1 : -1)) { carWay = -carWay; turning = { ...turning, from: turn, at: performance.now() } }
      spin()
      body = leap.airborne && seated ? { high: leap.y, slope: carWay * Math.max(-0.3, Math.min(0.3, leap.vy / 260)) } : poseOf(roadAt, carAt, carWay, seats)
      const [show, hide] = seated ? [rolling, parked] : [parked, rolling]
      show.style.visibility = 'visible'
      hide.style.visibility = 'hidden'
      for (const car of [rolling, parked]) {
        car.style.setProperty('--turn', String(turn))
        car.style.setProperty('--tilt', `${(-Math.atan(body.slope) * 180) / Math.PI}deg`)
        if (car.dataset.seats !== String(seats)) { car.dataset.seats = String(seats); car.style.setProperty('--tail', String(seatOf(seats))) }
      }
      if (!seated) { parked.style.transform = `translate(${snap((carAt - homeAt) * unit)}px, ${snap((garage.base - body.high) * unit)}px)`; haloes(); return }
      const here = snap(x * unit - Math.max(0, scroller.scrollLeft))
      rolling.style.transform = `translate(${here + snap((carAt - x) * unit)}px, ${snap(-body.high * unit)}px)`
      const driver = cast.get('nvliu')?.querySelector<HTMLElement>('.walk__body')
      if (driver) driver.style.transform = `translateY(${snap(-(body.high + sitOf(HEAD)) * unit)}px)`
      crew.forEach((who, i) => {
        const [node, mate] = [cast.get(who), mates.find((one) => one.who === who)]
        if (!node || !mate) return
        mate.m = seatAt(i)
        mate.high = body.high + body.slope * (mate.m - carAt) + sitOf(spriteSize(who).h)
        lie(node, Math.round(mate.high * 10) / 10)
        node.removeAttribute('data-soaked')
        node.style.transform = `translate(${here + snap((mate.m - x) * unit)}px, ${snap(-mate.high * unit)}px)`
      })
      haloes()
    }
    /** 头盔带的那几个圈跟着人走。它们在所有人后面那一层，所以是单独的一份 */
    const haloes = () => {
      for (const who of keepRef.current.helmets ?? []) {
        const [aura, node] = [cast.get(`aura:${who}`), cast.get(who)]
        // 人还没来，光圈也不能先来
        if (aura && node) aura.style.visibility = node.style.visibility === 'hidden' ? 'hidden' : ''
        if (aura && node) aura.style.transform = `${node.style.transform} ${who === 'nvliu' ? node.querySelector<HTMLElement>('.walk__body')?.style.transform ?? '' : ''}`
      }
    }
    /** 从原来站的地方跳进车里：落点是动的，所以只给「还差多远」 */
    const vault = (node: HTMLElement | undefined, dx: number, dy: number) => {
      const body = node?.querySelector('.walk__body')
      if (still || !body) return
      animateOver(body, [
        { transform: `translate(${dx * unit}px, ${dy * unit}px)`, easing: 'cubic-bezier(0.2, 0.7, 0.5, 1)' },
        { transform: `translate(${dx * 0.45 * unit}px, ${(Math.min(dy, 0) - 9) * unit}px)`, offset: 0.55, easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)' },
        { transform: 'translate(0, 0)' },
      ], { duration: 320 })
    }
    /** 坐进有车顶的车：从车门那儿挪到座位上，不往上蹦，头不能从车顶穿出去 */
    const settleIn = (node: HTMLElement | undefined, dx: number, dy: number) => {
      const body = node?.querySelector('.walk__body')
      if (still || !body) return
      animateOver(body, [{ transform: `translate(${dx * unit}px, ${dy * unit * 0.5}px)` }, { transform: 'translate(0, 0)' }], { duration: 260, easing: 'steps(4)' })
    }
    /** 一个人上车：车往后长出一个位子，他跳进去 */
    const climb = (who: SpriteName) => {
      called.delete(who)
      const [node, mate] = [cast.get(who), mates.find((one) => one.who === who)]
      if (!seated || !node || !mate || crew.includes(who) || crew.length >= SEATS) return
      const [m, high] = [mate.m, mate.high]
      window.clearTimeout(mate.settling)
      node.style.transition = 'none'
      node.dataset.riding = ''
      crew = [...crew, who]
      cradle()
      if (crew.length > seats) {
        const was = carWidth(seats)
        seats = crew.length
        for (const car of [rolling, parked]) if (!still) car?.querySelector(`[data-size="${seats}"]`)?.animate([{ transform: `scale(${was / carWidth(seats)}, 1)` }, { transform: 'scale(1.04, 0.94)', offset: 0.7 }, { transform: 'scale(1, 1)' }], { duration: 260, easing: 'steps(6)' })
        glide()
      }
      garageCar()
      vault(node, m - mate.m, mate.high - high)
      paint(who, who, `${facing}0`)
      playWalkSound('join')
      window.setTimeout(() => { if (seated && !still && rolling) animateOver(rolling, [{ transform: 'none' }, { transform: `translateY(${unit}px)` }, { transform: 'none' }], { duration: 160, easing: 'steps(2)' }) }, 300)
    }
    const call = (who: SpriteName) => { if (!crew.includes(who) && !called.has(who)) called.set(who, window.setTimeout(() => climb(who), still || walking ? 0 : 180 + called.size * 260)) }
    /** 都下来，走路的归走路 */
    const unload = () => {
      called.forEach((timer) => window.clearTimeout(timer))
      called.clear()
      crew.forEach((who) => { const node = cast.get(who); if (node) delete node.dataset.riding })
      crew = []
      seated = false
      cradle()
      footing = null
      root.removeAttribute('data-driving')
      setDriving(false)
      glide()
    }
    const alight = () => {
      if (!seated) return
      const from = body.high + sitOf(HEAD)
      unload()
      Object.assign(leap, standing(), { y: ground(x) })
      cancelAnimationFrame(flying)
      flying = 0
      raise()
      setDrove(true)
      vault(cast.get('nvliu'), 0, leap.y - from)
      playWalkSound('land')
      place()
      if (!walking) window.setTimeout(() => { if (!walking) tidy() }, still ? 0 : HOP_MS)
    }
    const board = () => {
      if (!garage || seated) return
      boarding = false
      const from = leap.y
      seated = true
      footing = null
      gear = RIDE.from
      cancelAnimationFrame(flying)
      flying = 0
      Object.assign(leap, standing(), { y: ground(x) })
      // 停在路头上就先把车头掉向能开的那边
      if (lane) { const way = x <= lane.from + seatOf(seats) + 4 ? 1 : x >= lane.to - NOSE_AT - 4 ? -1 : carWay; carWay = turn = way }
      // 车头朝哪，她就朝哪坐
      facing = carWay > 0 ? 'right' : 'left'
      lean = carWay * 0.9
      root.dataset.driving = ''
      setDriving(true)
      setStarted(true)
      raise()
      pose()
      vault(cast.get('nvliu'), 0, body.high + sitOf(HEAD) - from)
      mates.filter((mate) => mate.joined).forEach((mate) => call(mate.who))
      glide()
      place()
      touchRef.current(RIDE.id)
      playWalkSound('honk')
    }
    let footing: LeapWorld | null = null
    /** 这会儿能站的、能顶的：顶碎了的不再挡着，车开走了台子跟着走 */
    const solid = (): LeapWorld => (footing ??= seated || aboard ? { ground, ledges: [], blocks: [], bouncy: [] } : {
      ...air,
      ledges: [
        ...air.ledges,
        ...propLedges(withCab(withPal(props, palRef.current, ground), heard.has(TAXI.id)), looksRef.current, t).map((one) => (one.id === riding ? { ...one, from: carSpan().from + 1, to: carSpan().to - 1, top: body.high + BELT } : one)),
        ...veiled.filter((one) => openedRef.current.includes(one.id)).map((one) => ({ id: one.id, from: one.x, to: one.x + BLOCK.w, top: one.lift + BLOCK.h })),
      ],
      blocks: air.blocks.filter((block) => !props.some((prop) => prop.id === block.id && gone(prop, looksRef.current))),
    })
    /** 坐在车里，车就跟着她走 */
    const drive = () => {
      if (!seated || !lane) return
      const [low, high] = [lane.from + seatOf(seats), lane.to - NOSE_AT]
      // 往路里头开，头尾伸出去一点不要紧；往外头开，前面是水、是罐子、是扎昆的场子（开车不让进），路到头，都下车接着走
      if ((facing === 'left' && x < low - 0.5) || (facing === 'right' && x > high + 0.5)) { carAt = Math.max(low, Math.min(high, x)); alight() } else carAt = x
    }
    /**
     * 打车去医院，怎么开、谁说什么见 walk-taxi。她站住听的时候（`turns` 替我们按住了键）由这里推着路走：
     * 走到车门、两个人上车、一段一段地开，到了下来，再把键还给她。
     */
    const hail = (done: () => void) => {
      if (!cab) { done(); return }
      const mine = {}
      fare = mine
      const live = () => fare === mine
      const from = cab.x + TAXI.seat
      const guide = guides.find((one) => one.who === 'zhuangGrey')
      const rider = cast.get('with:zhuangGrey')
      const pause = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms))
      const say = (lines: readonly WalkLine[]) => new Promise<void>((resolve) => { if (lines.length) speakRef.current(lines, resolve); else resolve() })
      const show = (id: string, look: number) => { looksRef.current = { ...looksRef.current, [id]: look }; setLooks(looksRef.current) }
      const seatIn = () => {
        aboard = true
        heard.add(cab.id)
        setHired(true)
        footing = null
        facing = 'right'
        lean = 0.9
        Object.assign(leap, standing(), { y: ground(x) })
        root.dataset.fare = ''
        glide()
        raise()
        place()
        pose()
      }
      const getOut = () => {
        aboard = false
        footing = null
        for (const name of ['fare', 'inset', 'knit', 'hope']) delete root.dataset[name]
        raise()
        if (guide) guide.high = 0
        glide()
        place()
        pose()
        vault(cast.get('nvliu'), 0, -TAXI.sit)
        vault(rider, 0, -TAXI.sit)
        playWalkSound('land')
      }
      const over = () => {
        if (!live()) return
        fare = null
        // 本来要去的地方已经在后面了，就不往回走
        if (onward !== null && onward <= x + 4) onward = null
        done()
      }
      quit = () => { if (!live()) return; fare = null; aboard = false; cancelAnimationFrame(frame); frame = 0; for (const name of ['fare', 'inset', 'knit', 'hope']) delete root.dataset[name]; done() }
      arrive = () => {
        if (!live()) return
        cancelAnimationFrame(frame)
        frame = 0
        heard.add(cab.id)
        setHired(true)
        position = pinned = from + TAXI.far
        scroller.scrollLeft = scrollOf(position)
        place()
        pinned = null
        getOut()
        fare = null
        if (onward !== null && onward <= x + 4) onward = null
      }
      // 减少动态效果：车不开，坐在里面把话听完，一下就到了
      if (still) {
        const sit = async () => {
          position = pinned = from
          scroller.scrollLeft = scrollOf(from)
          place()
          pinned = null
          seatIn()
          for (const leg of LEGS) {
            if (leg.shows === 'phone') root.dataset.inset = 'phone'
            await say(leg.says)
            if (!live()) return
            delete root.dataset.inset
            if (leg.shows === 'mirror') Object.assign(root.dataset, { inset: 'mirror', knit: '3' })
            await say(leg.waits)
            if (!live()) return
            delete root.dataset.inset
          }
          arrive()
          done()
        }
        void sit()
        return
      }
      /** 推着路走到第几格；快到了叫一声 `near` */
      const roll = (to: number, ms: number, near?: () => void) => new Promise<void>((resolve) => {
        const [start, began] = [x, performance.now()]
        let told = false
        if (ms <= 0) { resolve(); return }
        const tick = (now: number) => {
          if (!live()) return
          const k = Math.max(0, Math.min(1, (now - began) / ms))
          const next = start + (to - start) * ease(k)
          position = next
          scroller.scrollLeft = scrollOf(next)
          pinned = next
          place()
          pinned = null
          if (near && !told && to - next < 34) { told = true; near() }
          frame = k < 1 ? requestAnimationFrame(tick) : 0
          if (k >= 1) resolve()
        }
        frame = requestAnimationFrame(tick)
      })
      /** 听见「二百米」，他抬起头来，眼睛里有光；过一会儿又暗下去 */
      const hope = async (after: number) => {
        await pause(after)
        if (!live() || !aboard) return
        root.dataset.hope = ''
        hop(rider, 3)
        await pause(1500)
        delete root.dataset.hope
      }
      const knit = async () => { for (let k = 1; k <= 3; k++) { await pause(k === 1 ? 900 : 420); if (!live()) return; root.dataset.knit = String(k) } }
      const drive = async () => {
        await roll(from, 140 + Math.abs(x - from) * 26)
        if (!live()) return
        const [was, high] = [guide?.m ?? from - TAXI.gap, leap.y]
        seatIn()
        settleIn(cast.get('nvliu'), 0, TAXI.sit - high)
        settleIn(rider, was - (from - TAXI.gap), TAXI.sit)
        playWalkSound('drawer')
        await pause(560)
        for (const leg of LEGS) {
          if (!live()) return
          if (leg.shows === 'phone') root.dataset.inset = 'phone'
          if (HOPES.includes(leg.says[0]?.text ?? '')) void hope(250)
          const talk = (async () => {
            for (const line of leg.says) {
              if (line !== leg.says[0] && HOPES.includes(line.text ?? '')) void hope(1000)
              await say([line])
              if (!live()) return
            }
          })()
          await roll(from + leg.to, ((leg.to - (x - from)) / PACE) * 1000, leg.light ? () => show(leg.light ?? '', 1) : undefined)
          await talk
          if (!live()) return
          delete root.dataset.inset
          if (leg.shows === 'mirror') { root.dataset.inset = 'mirror'; root.dataset.knit = '0'; void knit() }
          await say(leg.waits)
          if (!live()) return
          delete root.dataset.inset
          if (leg.light) { show(leg.light, 0); await pause(160) }
        }
        if (!live()) return
        playWalkSound('honk')
        await pause(260)
        if (!live()) return
        getOut()
        await pause(380)
        over()
      }
      void drive()
    }
    const settle = () => {
      footing = null
      const { perch } = leap
      if (leap.airborne || !perch?.id.startsWith('prop:')) return
      const now = solid().ledges.filter((one) => one.id === perch.id && x >= one.from - 3 && x <= one.to + 3 && one.top >= perch.top - 2).sort((a, b) => b.top - a.top)[0]
      if (now) { leap.perch = now; leap.y = now.top; raise(); return }
      Object.assign(leap, { perch: null, airborne: true, vy: 0, jumps: 1 })
      soar()
    }
    /** 走到头盔跟前捡起来：四顶一起飞到四个人头上 */
    const pick = (from: number, to: number) => {
      const wearing = keepRef.current.helmets
      if (!wearing || wearing.length === DROPS.length) return
      if (!DROPS.some((drop) => Math.max(from, to) > fieldAt + drop.x + 9 - PICK && Math.min(from, to) < fieldAt + drop.x + 9 + PICK)) return
      const now = DROPS.map((drop) => drop.who)
      keepRef.current = { ...keepRef.current, helmets: now }
      setHelmets(now)
      playWalkSound('join')
      now.forEach((who, i) => hop(cast.get(who), 6, i * 90))
    }
    /** 打扎昆的时候朵朵抱在她怀里；坐在车上的话，朵朵有自己的位子 */
    const cradle = () => {
      const child = cast.get('duoduo')
      if (!child) return
      if (ready && !crew.includes('duoduo')) { child.dataset.held = ''; return }
      delete child.dataset.held
      const inner = child.querySelector<HTMLElement>('.walk__body')
      if (inner) inner.style.transform = ''
    }
    /** 拿上、放下武器：她把朵朵抱起来，跳的键换成攻击 */
    const arm = (on: boolean) => {
      if (ready === on) return
      ready = on
      setArmed(on)
      playWalkSound('dress')
      cradle()
      if (!on) {
        zakumRef.current?.attack(false)
        zakumRef.current?.engage(false)
        // 朵朵从怀里下来，自己站到旁边去
        window.setTimeout(() => { if (!walking && !locked) tidy() }, 60)
      }
    }
    /** 那几句说过了没有；音乐在扎昆跟前响，走开、打完就停。开车冲过来的，话还排着，等说完再响 */
    let tuned = heard.has(ZAKUM_TUNE) && !turnsRef.current?.busy()
    let playing = false
    const band = (on: boolean) => {
      // 音效关着就没有扎昆的音乐，站里的那首照放
      const now = on && inView && !document.hidden && walkSoundOn()
      if (now === playing) return
      playing = now
      playBattle(now)
      yieldBgm(now, 'zakum')
    }
    const away = () => { if (document.hidden || !inView) band(false); else place() }
    // 往下翻去看别的了，扎昆的音乐也停，翻回来再响
    let inView = true
    const watch = new IntersectionObserver(([entry]) => { if (entry && inView !== entry.isIntersecting) { inView = entry.isIntersecting; away() } }, { threshold: 0.2 })
    watch.observe(root)
    document.addEventListener('visibilitychange', away)
    window.addEventListener(WALK_SOUND_EVENT, away)
    /** 让她好好站在地上 */
    const plant = () => { cancelAnimationFrame(flying); flying = 0; Object.assign(leap, standing(), { y: ground(x) }); raise(); pose() }
    const fly = (now: number) => {
      const events = advance(leap, (now - flewAt) / 1000, x, solid())
      flewAt = now
      raise()
      for (const event of events) {
        if (event.kind === 'land') {
          pose()
          if (seated) { thud(); continue }
          // 跳进自己车里就是上车
          if (event.ledge?.id === riding) { walkRef.current.ride(); continue }
          if (event.ledge) perchedRef.current(event.ledge)
          else if (!slipped) landedRef.current()
          else if (event.fell > DROP) playWalkSound('land')
          slipped = false
        } else if (event.kind === 'bounce') { playWalkSound('slime'); squash(event.id) }
        else bump(event.id)
      }
      // 落在高处、从高处下来：跟着她的人也跟上来
      if (events.some((event) => event.kind === 'land') && roof !== leap.perch) place()
      flying = leap.airborne ? requestAnimationFrame(fly) : 0
    }
    /** 坐在车上的几个人 */
    const bodies = () => ['nvliu' as SpriteName, ...crew].flatMap((who) => cast.get(who)?.querySelector('.walk__body') ?? [])
    /** 车落地：一车人都颠一下 */
    const thud = () => {
      playWalkSound('land')
      if (!still) for (const body of bodies()) animateOver(body, [{ transform: 'none' }, { transform: `translateY(${-4 * unit}px)` }, { transform: 'none' }], { duration: 220, easing: 'steps(4)' })
      garageCar()
    }
    const soar = () => {
      if (flying) return
      flewAt = performance.now()
      flying = requestAnimationFrame(fly)
      pose()
    }
    const squash = (id: string) => world.querySelector(`[data-slime="${id}"]`)?.animate(SQUASH, { duration: 420, easing: 'steps(4)' })
    const nearestStop = (cells: number) => places.reduce((best, place, i) => (Math.abs(place - cells) < Math.abs(places[best] - cells) ? i : best), 0)
    const snap = (px: number) => Math.round(px * devicePixelRatio) / devicePixelRatio

    /** 她身后要留出多宽（像素），开车时才有 */
    let room = 0
    let gliding = 0
    let pinned: number | null = null
    /** 站在第几格 ⇄ 路滚了多远 */
    const scrollOf = (cells: number) => {
      let i = 1
      while (i < marks.length - 1 && cells > marks[i][0]) i++
      const [[a, from], [b, to]] = [marks[i - 1], marks[i]]
      return cells * unit - Math.max(room, from + (to - from) * Math.max(0, Math.min(1, (cells - a) / (b - a))))
    }
    const cellsAt = (scrolled: number) => {
      let i = 1
      while (i < marks.length - 1 && scrolled > scrollOf(marks[i][0])) i++
      const [a, b] = [marks[i - 1][0], marks[i][0]]
      const [from, to] = [a * unit - marks[i - 1][1], b * unit - marks[i][1]]
      return Math.max(START, Math.min(exitAt, Math.max((scrolled + room) / unit, a + ((scrolled - from) / (to - from)) * (b - a))))
    }
    /** 坐满人的车往后长：镜头往后让一让，整辆都看得见。她自己在路上的位置不动 */
    const glide = () => {
      const to = aboard ? (TAXI.seat + 4) * unit : seated ? (seatOf(seats) + 5) * unit : 0
      const [from, start] = [room || Math.max(0, x * unit - scrollOf(x)), performance.now()]
      cancelAnimationFrame(gliding)
      const slide = (now: number) => {
        const t = still ? 1 : Math.min(1, (now - start) / 420)
        const here = x
        room = from + (to - from) * t * (2 - t)
        if (t >= 1) room = to
        if (!frame) {
          scroller.scrollLeft = scrollOf(here)
          pinned = here
          place()
          pinned = null
        }
        gliding = t < 1 ? requestAnimationFrame(slide) : 0
      }
      slide(start)
    }
    /** 路只铺到这会儿能走到的地方：过不去就是真的没路了，不是走过去再弹回来 */
    let paved = exitAt
    const pave = () => { paved = limit(); const was = room; room = 0; world.style.width = `${Math.ceil(scrollOf(paved) + view)}px`; room = was }

    /** 天色跟着年代走 */
    const stage = root.closest<HTMLElement>('.home-stage')
    const heaven = root.closest<HTMLElement>('.home-sky')
    const opening = places[stops.findIndex((stop) => stop.id === OPENING)] ?? Infinity
    const shine = () => {
      if (!stage) return
      const passed = places.filter((place) => place <= x + 26).length - 1
      const year = Number(stops[passed]?.date.slice(0, 4) ?? 0)
      const sky = year < 2015 ? 'video' : year < 2024 ? 'douyu' : 'home'
      if (heaven && heaven.dataset.sky !== sky) heaven.dataset.sky = sky
      // 直播间开了门，天上的名字后面补上「66」
      const live = x >= opening
      if (stage.hasAttribute('data-66') === live) return
      stage.toggleAttribute('data-66', live)
      if (live && walking) playWalkSound('coin')
    }

    /** 路滚到哪，人就在哪：全从 scrollLeft 算 */
    const place = () => {
      // 转屏那一瞬间浏览器会先把滚动位置截短，等量好新尺寸再说，不然她会退回去半站
      if (scroller.clientWidth !== view) return
      if (paved !== limit()) pave()
      const scrolled = Math.max(0, Math.min(scrollOf(paved), scroller.scrollLeft))
      let next = pinned ?? cellsAt(scrolled)
      // 镜头挪动的时候，差出来的零头不算她走了
      if (gliding && !frame && Math.abs(next - x) < 0.4) next = x
      const was = x
      const delta = next - x
      x = next
      const screen = (cells: number) => cells * unit - scrolled
      const player = cast.get('nvliu')
      if (player) player.style.transform = `translateX(${snap(screen(x))}px)`
      if (farRef.current) farRef.current.style.transform = `translateX(${(-scrolled * 0.4).toFixed(1)}px)`
      if (landRef.current) {
        landRef.current.style.transform = `translateX(${(-scrolled * LAND_PACE).toFixed(1)}px)`
        landRef.current.toggleAttribute('data-arrived', x > arrival)
      }
      if (Math.abs(delta) > 0.02) {
        // 触控板松手时会来回弹几下：往反方向真走出一小段才转身
        lean = Math.sign(lean) === Math.sign(delta) ? lean + delta : delta
        if (Math.abs(lean) > 0.8) facing = lean > 0 ? 'right' : 'left'
        stride()
        setStarted(true)
      }
      drive()
      if (stepOff(leap, x)) soar()
      else {
        // 开得快，一帧能跨过好几格坡：在车上只有冲出跳板才算飞起来
        const floor = roadAt(x)
        const flies = seated && ramp !== undefined && was < ramp.x + RAMP.w && x >= ramp.x + RAMP.w && !leap.airborne && leap.y > floor + RAMP.h / 2
        if (flies) { Object.assign(leap, { airborne: true, vy: RAMP.kick * Math.min(1, gear / RIDE.pace), jumps: 2, pressed: true }); playWalkSound('again'); soar() }
        else if (seated && !leap.airborne) { if (leap.y !== floor) { leap.y = floor; raise() } }
        else {
          const trod = tread(leap, floor)
          if (trod === 'fell') { slipped = true; soar() } else if (trod) raise()
        }
      }
      rides.place(x, (cells) => snap(screen(cells)), facing, unit)
      garageCar()
      arm(!keepRef.current.helmets && x >= rackAt + 8 && x <= fieldAt + FIELD.to)
      zakumRef.current?.engage(ready && x >= fieldAt + FIELD.from)
      band(!keepRef.current.helmets && x <= fieldAt + FIELD.to + 12 && (tuned ? ready || x >= rackAt - 40 : ready && !(heard.has(ZAKUM_TUNE) && turnsRef.current?.busy())))
      replate(walking ? 260 : 60)
      pick(was, x)
      if (x > (places[last - 1] ?? 0)) setClose(true)
      const follow = (one: { m: number; moved: boolean }, gap: number, far = Infinity) => {
        // 正在各就各位，由 tidy 一步步挪
        const to = tidying ? one.m : Math.min(far, Math.max(x - gap, Math.min(x + gap, one.m)))
        one.moved = Math.abs(to - one.m) > 0.01
        one.m = to
      }
      if (!leap.airborne) roof = leap.perch
      const spread = spreadOf()
      let behind = seated ? seatOf(seats) + 2 : 2 + spread
      for (const mate of line()) {
        const node = cast.get(mate.who)
        const waiting = cast.get(`wait:${mate.who}`)
        const gap = 5 + behind + mate.w / 2
        if (node && waiting && !mate.joined && x >= mate.at + mate.join) {
          mate.joined = true
          mate.m = x - gap
          node.style.transition = 'none'
          node.style.transform = `translate(${screen(mate.at + mate.spot)}px, ${-(mate.lift + mate.base) * unit}px)`
          void node.offsetWidth
          node.style.visibility = 'visible'
          waiting.style.visibility = 'hidden'
          node.style.transition = still ? 'none' : `transform ${HOP_MS}ms linear`
          playWalkSound('join')
          named(node)
          if (seated) { mate.m = mate.at + mate.spot; mate.high = mate.lift + mate.base; if (mate.who === 'zhuang') setRank(BROTHER_RANK); call(mate.who); continue }
          hop(node, 9)
          if (mate.who === 'zhuang') setRank(BROTHER_RANK)
          mate.settling = window.setTimeout(() => { node.style.transition = 'none' }, still ? 0 : HOP_MS)
        }
        if (!mate.joined || crew.includes(mate.who) || (seated && called.has(mate.who) && !walking)) continue
        // 打扎昆的时候她把朵朵抱在怀里
        if (ready && mate.who === 'duoduo') {
          mate.m = x - (facing === 'right' ? 3 : -3)
          mate.moved = false
          lie(node, 0)
          if (node) node.style.transform = `translate(${snap(screen(mate.m))}px, ${-2 * unit}px)`
          continue
        }
        follow(mate, gap)
        settleAt(mate, node, snap(screen(mate.m)))
        behind += mate.w - 1 + spread
      }
      // 陪走的人：站着时在路上（路动他跟着动），跟着走时在她这一层，两处的位置接得上
      for (const one of guides) {
        const walker = cast.get(`with:${one.who}`)
        const standing = cast.get(one.who)
        if (!walker || !standing) continue
        const show = (phase: typeof one.phase) => {
          one.phase = phase
          if (phase === 'with') named(walker)
          walker.style.visibility = phase === 'with' ? 'visible' : 'hidden'
          standing.style.visibility = phase === 'with' ? 'hidden' : 'visible'
          standing.style.transform = `translate(calc(var(--u) * ${one.m}), calc(var(--u) * ${-ground(one.m)}))`
        }
        if (one.phase === 'before' && (one.joins || x - one.m >= MEET_GAP - 1)) show('with')
        if (one.phase !== 'with') continue
        // 一起坐在出租车后座上
        if (aboard) {
          one.m = x - TAXI.gap
          one.high = TAXI.sit
          lie(walker, one.high)
          walker.style.transform = `translate(${snap(screen(x)) - TAXI.gap * unit}px, ${-TAXI.sit * unit}px)`
          continue
        }
        follow(one, MEET_GAP - 1, one.at + one.until)
        settleAt(one, walker, snap(screen(one.m)))
        if (one.m >= one.at + one.until) show('after')
      }
      for (const one of others) {
        if (one.shown || x < one.at + (one.appear ?? -Infinity)) continue
        one.shown = true
        const node = cast.get(one.who)
        if (node) node.style.visibility = 'visible'
        if (one.appear !== undefined) hop(node, 6)
      }
      if (aboard) for (const cabin of cabs) cabin.style.transform = `translateX(${snap(screen(x)) - TAXI.seat * unit}px)`
      // 壮壮疼着，路边停着一辆出租车：走到跟前两个人就上去
      if (cab && !hailed && !heard.has(cab.id) && keepRef.current.stone === 'in' && x >= cab.x + TAXI.door && x < cab.x + cab.w + 30 && guides.some((one) => one.phase === 'with')) {
        hailed = true
        turnsRef.current?.take({ run: hail, miss: () => { hailed = false }, most: 45000, late: () => arrive() })
      }
      // 走到跟前，路边的东西自己先动一下；救护车往前开，去下一家等着
      for (const prop of props) {
        if (!(prop.greets || prop.plays) || greeted.has(prop.id) || x < (prop.plays ? prop.x - (prop.near ?? (talks(prop) ? TALK_FROM : PLAY_FROM)) : prop.lift ? prop.x + prop.w / 2 - 8 : prop.x - PROP_GAP - 1)) continue
        greeted.add(prop.id)
        // 早就走过去了（接着上次的地方站）就不用再演一遍
        if (x > prop.x + prop.w + 40) continue
        // 有话说的等前面的人说完，她站住看完这一段；一路跑过去没赶上的，回头再来还有
        if (talks(prop)) {
          if (heard.has(seenKey(prop.id)) || waitingRef.current.has(prop.id)) continue
          waitingRef.current.add(prop.id)
          turnsRef.current?.take({
            run: (done) => { waitingRef.current.delete(prop.id); touchRef.current(prop.id, done) },
            miss: () => { waitingRef.current.delete(prop.id); greeted.delete(prop.id) },
          })
          continue
        }
        for (let i = 0; i < (prop.plays ? 1 : prop.greets ?? 0); i++) greeting.push(window.setTimeout(() => touchRef.current(prop.id), 80 + i * 720))
      }
      haloes()
      if (garage) {
        const { from, to } = carSpan()
        const beside = Math.max(from - x, x - to) < RIDE.near
        if (boarding && (Math.abs(x - carAt) < 1 || (still && beside))) board()
        if (atDoor !== (!seated && beside)) { atDoor = !atDoor; setBesideCar(atDoor) }
      }
      if (fetching && palGap() < 13) { fetching = false; walkRef.current.carry() }
      if (closeBy !== palGap() < HUG) { closeBy = !closeBy; setNear(closeBy) }
      for (const one of cars) if (x > Number(one.dataset.at) - 14) one.dataset.gone = ''
      for (const one of dark) if (x > Number(one.dataset.lamp) - 26) one.dataset.lit = ''
      nibble(was)
      if (!walking) pose()

      const nearest = nearestStop(x)
      const reached = x < FIRST - 26 ? -1 : Math.abs(x - places[nearest]) < 26 ? nearest : null
      // 称号戴到下一站为止
      if (reached !== null) {
        setAt(reached)
        if (reached !== station) setRank(null)
        station = reached
      }
      shine()
      const beside = reached === null ? others.find((one) => LINES[one.who] && !hasVoice(one.who) && Math.abs(x - one.x + MEET_GAP) < 12) : undefined
      setScene((reached !== null ? stops[reached]?.id : beside?.who) ?? null)
      if (reached !== null) read.add(reached)
      setAsking(!locked && x > exitAt - 1.5 ? DESK : null)
      setAiling(sickAt !== undefined && inPain(x - sickAt))
      // 走到有原声的人跟前，他自己开口；说过的不再说，想听就点他
      for (const gate of gates) {
        // 大夫不管她怎么过来的都得开口：他不说，石头就抖不出来
        const late = x > gate.x + 40 && !(gate.key === STONE_DOCTOR && keepRef.current.stone === 'in')
        if (heard.has(gate.key) || x < gate.x - 4 || late || (gate.key === ZAKUM_TUNE && keepRef.current.helmets)) continue
        heard.add(gate.key)
        listenRef.current(gate.key)
      }
      if (x > end + 40) void openDrawer()
    }
    /** 远处那三块大周各摆在哪：她走到那儿时，正好在画面偏右 */
    let arrival = Infinity
    const layLand = () => {
      const node = landRef.current
      if (!node) return
      let edge = -Infinity
      LAND_PARTS.forEach((part, i) => {
        const index = stops.findIndex((stop) => stop.id === part.stop)
        const here = (places[index] ?? 0) + part.spot
        const left = Math.max(edge, view * 0.6 + LAND_PACE * scrollOf(here) - (part.w * unit) / 2)
        edge = left + part.w * unit
        node.style.setProperty(`--land-${i}`, `${left.toFixed(1)}px`)
      })
      const gate = stops.findIndex((stop) => stop.id === 'dazhou-mc')
      arrival = gate < 0 ? Infinity : places[gate] - LAND_GONE
    }
    const measure = () => {
      // 正被换下页面（点去看录像了）：这会儿量出来全是零，照着摆她就退回起点了
      if (!scroller.isConnected || !scroller.clientWidth) return
      unit = parseFloat(getComputedStyle(root).getPropertyValue('--u')) || 4
      view = scroller.clientWidth
      // 窄屏上她一直靠左站，把右边留给前面的东西；最后一段挪到正中，跟着的人和前面的书桌才都在画面里
      const late = view - unit * 66 - Math.min(unit * 76, window.innerWidth * 0.24)
      const centre = Math.max(late, view * 0.5)
      // 打扎昆的时候往左让一点，整只都要看得见
      const stand = Math.max(unit * 16, Math.min(late, view - unit * 100))
      marks = [[START, START * unit], [end, late], [fieldAt + FIELD.stand, stand], [exitAt, centre]]
      layLand()
      const here = x
      pave()
      // 转屏、改窗口大小以后还站在原来那一格
      if (Math.abs(scroller.scrollLeft - scrollOf(here)) > 1) scroller.scrollLeft = scrollOf(here)
      place()
    }
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - before) / 1000)
      before = now
      if (seated && lane && held) {
        // 越踩越快，掉头从头来；快到头了自己松油门
        const left = held > 0 ? lane.to - NOSE_AT - position : position - lane.from - seatOf(seats)
        gear = Math.min(RIDE.pace, (Math.sign(lean) === -held ? RIDE.from : gear) + RIDE.rev * dt, Math.max(1.1, left / 30))
      }
      const gentle = caring()
      if (held) position += held * PACE * (gentle ? GENTLE : Math.max(powerRef.current === 'star' ? RUSH : 1, seated ? gear : running ? DASH : 1)) * dt
      else if (goal !== null) {
        const gap = goal - position
        const speed = gentle ? PACE * GENTLE : Math.max(PACE * (seated ? RIDE.from : 1), (Math.abs(gap) - FAR) * 1.8)
        position = Math.abs(gap) <= speed * dt ? goal : position + Math.sign(gap) * speed * dt
        if (position === goal) { goal = null; aim = null }
      }
      const edge = limit()
      if (position > edge && edge < exitAt) shove()
      position = Math.max(START, Math.min(edge, position))
      scroller.scrollLeft = scrollOf(position)
      // 同一帧里把人也摆好；等 scroll 事件就晚了一帧，看着会抖
      place()
      frame = held || goal !== null ? requestAnimationFrame(step) : 0
    }
    const start = () => {
      if (frame) return
      position = x
      gear = RIDE.from
      before = performance.now()
      frame = requestAnimationFrame(step)
    }
    /** 手指还按着：接着走 */
    const push = () => {
      if (!thumb || locked || listening) return
      held = thumb
      heldAt = performance.now()
      goal = null
      aim = null
      start()
    }
    const stop = () => {
      // 坐在出租车上，开不开由不得她
      if (fare) return
      goal = null
      aim = null
      held = 0
      if (frame) cancelAnimationFrame(frame)
      frame = 0
    }
    const hopWho = (who: SpriteName) => { for (const node of [cast.get(who), cast.get(`with:${who}`), cast.get(`wait:${who}`)]) { hop(node, 8); named(node) } }
    const toX = (cells: number) => {
      if (locked || thumb) return
      // 改主意去别的地方了：不再是去抱他、去上车
      fetching = boarding = false
      const edge = limit()
      const to = Math.max(START, Math.min(edge, cells))
      if (listening) { onward = cells; return }
      // 已经站在坎跟前了，还要往前：顶它一下
      if (cells > edge + 1 && x > edge - 1) { shove(); return }
      if (still) { scroller.scrollLeft = scrollOf(to); return }
      held = 0
      goal = to
      aim = to
      start()
    }
    /** 从某一格往前（后）数，下一站在哪 */
    const nextStop = (direction: -1 | 1, from: number) => {
      // 往前走会在半路的人跟前停一下，往回走不停
      const boss = keepRef.current.helmets ? (keepRef.current.helmets.length < DROPS.length ? [fieldAt + FIELD.w - 4] : []) : [fieldAt + FIELD.stand]
      const all = [START, ...places, ...(direction > 0 ? [...boss, ...others.map((one) => one.x - MEET_GAP), ...props.filter((prop) => prop.ranks ?? prop.plays ?? prop.eaten ?? prop.halts).map((prop) => prop.x - PROP_GAP)] : []), exitAt].sort((a, b) => a - b)
      const ahead = all.filter((place) => (place - from) * direction > 2)
      return (direction > 0 ? ahead[0] : ahead.at(-1)) ?? (direction > 0 ? exitAt : START)
    }
    walkRef.current = {
      toX,
      to: (index) => toX(places[Math.min(last, index)] ?? START),
      step: (direction) => toX(nextStop(direction, aim !== null && (aim - x) * direction > 0 ? aim : x)),
      where: () => x,
      // 按着走，松手停；手指和方向键一样
      drive: (direction) => {
        fetching = false
        if (direction) boarding = false
        window.clearTimeout(easing)
        thumbRef.current = direction
        if (thumb === direction) return
        thumb = direction
        if (!direction) {
          if (!held) return
          const left = TAP_MS - (performance.now() - heldAt)
          if (left > 0) easing = window.setTimeout(() => { if (!thumb) held = 0 }, left)
          else held = 0
          return
        }
        if (listening) onward = null
        if (locked || listening) return
        held = 0
        push()
      },
      stop,
      settle,
      grounded: () => !leap.airborne,
      hold: (on) => {
        if (on === listening || (on && (seated || locked))) return
        listening = on
        root.toggleAttribute('data-listening', on)
        scroller.style.overflowX = on || locked ? 'hidden' : ''
        if (on) { onward = goal; stop(); return }
        const to = onward
        onward = null
        if (thumb) push()
        else if (to !== null) {
          const errand = [fetching, boarding] as const
          toX(to)
          ;[fetching, boarding] = errand
        }
      },
      refresh: place,
      tune: () => { tuned = true; place() },
      act: () => {
        if (!ready) { if (leap.airborne || locked || listening || !rides.angle()) walkRef.current.jump(); return }
        const to = x > fieldAt + FIELD.boss.x + 22 ? 'left' : 'right'
        if (facing !== to) { facing = to; pose(); place() }
        setStruck(true)
        zakumRef.current?.attack(true)
      },
      sink: () => {
        if (locked || listening || seated || !sink(leap)) return false
        slipped = true
        soar()
        pose()
        return true
      },
      run: (on) => {
        if (running === on) return
        running = on
        // 步子跟着快起来
        if (walking) { window.clearInterval(walking); walking = 0; stride() }
      },
      carry: () => {
        if (!palHome || locked || listening) return false
        const put = (next: Pal) => { palRef.current = next; setPal(next); place() }
        if (palRef.current.held) {
          const to = Math.max(START, Math.min(exitAt - palHome.w, facing === 'right' ? x + 9 : x - 9 - palHome.w))
          // 水里不能放
          if ([lake, pool].some((wet) => wet && to + palHome.w > wet.from && to < wet.to)) { hop(cast.get('nvliu'), 4); playWalkSound('hit'); return true }
          put({ held: false, x: to })
          playWalkSound('land')
          return true
        }
        if (palGap() >= HUG) return false
        setStarted(true)
        put({ held: true, x: palRef.current.x })
        playWalkSound('join')
        return true
      },
      fetch: () => {
        const from = palRef.current.x ?? palHome?.x
        if (from === undefined || !palHome || palRef.current.held) return
        toX(from + palHome.w / 2 - Math.sign(from - x || 1) * 12)
        fetching = true
      },
      use: () => {
        if (seated) { alight(); return }
        if (locked || listening) return
        // 手里抱着他站在车跟前，是带他上车；两样都够得着，挑近的
        if (garage && atDoor && (palRef.current.held || Math.abs(x - carAt) < palGap() + 20)) walkRef.current.ride()
        else walkRef.current.carry()
      },
      ride: () => {
        if (seated) { alight(); return }
        if (!garage || locked || listening) return
        walkRef.current.fall()
        fetching = false
        if (Math.abs(x - carAt) < 1) { board(); return }
        toX(carAt)
        boarding = true
        if (still) place()
      },
      hands: () => [
        { kind: 'arrow', x: x - fieldAt + (facing === 'right' ? 8 : -8), y: FIELD.ground - 9 - (seated ? body.high + sitOf(HEAD) : leap.y) },
        ...mates.filter((mate) => mate.joined && (mate.who === 'paopao' || mate.who === 'zhuang')).map((mate) => ({ kind: 'star' as const, x: mate.m - fieldAt + (facing === 'right' ? 6 : -6), y: FIELD.ground - 7 - (crew.includes(mate.who) ? mate.high : 0) })),
      ],
      recoil: () => {
        if (still) return
        for (const who of ['nvliu', 'paopao', 'zhuang']) cast.get(who)?.querySelector('.walk__gear')?.animate([{ transform: `translateX(${(facing === 'right' ? -1 : 1) * unit}px)` }, { transform: 'none' }], { duration: 110, easing: 'steps(2)' })
      },
      spoils: () => {
        keepRef.current = { ...keepRef.current, helmets: [] }
        setHelmets([])
        arm(false)
        band(false)
        pick(x, x)
      },
      jump: () => {
        if (locked || listening || (caring() && leap.airborne)) return
        if (seated) {
          playWalkSound('honk')
          joltRef.current()
          if (!still && !leap.airborne) for (const one of [...(rolling ? [rolling] : []), ...bodies()]) animateOver(one, [{ transform: 'none' }, { transform: `translateY(${-3 * unit}px)` }, { transform: 'none' }], { duration: 200, easing: 'steps(4)' })
          return
        }
        setStarted(true)
        const which = leapUp(leap)
        if (!which) return
        slipped = false
        rides.jump(which === 2)
        playWalkSound(which === 1 ? 'jump' : 'again')
        if (which === 1) {
          mates.forEach((mate, i) => { if (mate.joined && !(ready && mate.who === 'duoduo')) hop(cast.get(mate.who), 8, 90 + i * 70) })
          for (const one of guides) if (one.phase === 'with') hop(cast.get(`with:${one.who}`), 8, 90)
        }
        // 二段跳翻个跟头；坐在罐子里翻不了，是拿锤子往下一撑
        else if (rides.potted()) playWalkSound('hit')
        else if (!still) cast.get('nvliu')?.querySelector('.walk__figure')?.animate([{ transform: 'none' }, { transform: `rotate(${facing === 'right' ? 360 : -360}deg)` }], { duration: 360, easing: 'steps(8)' })
        soar()
        pose()
      },
      fall: () => { release(leap); zakumRef.current?.attack(false) },
      reach: () => { if (boxAt === null) return; if (Math.abs(x - boxAt) < 6) { walkRef.current.jump(); window.setTimeout(() => release(leap), 200) } else toX(boxAt) },
      hopOne: hopWho,
      jolt: (who) => {
        if (still) return
        for (const node of [cast.get(who), cast.get(`with:${who}`)]) node?.querySelector('canvas')?.animate([{ transform: 'none' }, { transform: `translateX(${unit}px)` }, { transform: `translateX(${-unit}px)` }, { transform: 'none' }], { duration: 200, iterations: 2, easing: 'steps(1)' })
      },
      dive: (done) => {
        stop()
        calm()
        plant()
        locked = true
        scroller.style.overflowX = 'hidden'
        if (still) { done(); return }
        const mouth = (exitAt + DESK_AT + DRAWER_AT) * unit - Math.max(0, scroller.scrollLeft)
        // 离抽屉近的先跳，她最后一个
        const order = [...mates.filter((mate) => mate.joined).reverse().map((mate) => ({ who: mate.who, m: mate.m })), { who: 'nvliu' as SpriteName, m: x }]
        order.forEach((one, i) => {
          const node = cast.get(one.who)
          const body = node?.querySelector<HTMLElement>('.walk__body')
          if (!node || !body) return
          const dx = mouth - (one.m * unit - Math.max(0, scroller.scrollLeft))
          const flight = body.animate([
            { transform: 'translate(0, 0)', easing: 'cubic-bezier(0.2, 0.7, 0.5, 1)' },
            { transform: `translate(${dx * 0.6}px, ${-38 * unit}px)`, offset: 0.5, easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)' },
            { transform: `translate(${dx}px, ${-17 * unit}px) scale(0.9)`, offset: 0.85 },
            { transform: `translate(${dx}px, ${-9 * unit}px) scale(0)` },
          ], { duration: 640, delay: 460 + i * 300, fill: 'forwards' })
          dives.push(flight)
          // 头盔带的那几个圈跟着人一起跳进去
          const aura = cast.get(`aura:${one.who}`)
          if (aura) dives.push(animateOver(aura, [
            { transform: 'translate(0, 0)', easing: 'cubic-bezier(0.2, 0.7, 0.5, 1)' },
            { transform: `translate(${dx * 0.6}px, ${-38 * unit}px)`, offset: 0.5, easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)' },
            { transform: `translate(${dx}px, ${-17 * unit}px) scale(0.6)`, offset: 0.85 },
            { transform: `translate(${dx}px, ${-9 * unit}px) scale(0)` },
          ], { duration: 640, delay: 460 + i * 300, fill: 'forwards' }))
          window.setTimeout(() => {
            if (!dives.includes(flight)) return
            node.dataset.diving = ''
            paint(one.who, one.who === 'nvliu' ? worn ?? one.who : one.who, 'jump')
            playWalkSound('jump')
          }, 460 + i * 300)
        })
        diving = window.setTimeout(done, 460 + order.length * 300 + 480)
      },
      finish: () => {
        if (finished) return
        finished = true
        for (const key of everything) heard.add(key)
        keep()
      },
      leave: (again) => {
        locked = false
        listening = false
        onward = null
        root.removeAttribute('data-listening')
        thumb = 0
        scroller.style.overflowX = ''
        window.clearTimeout(diving)
        dives.forEach((flight) => flight.cancel())
        dives = []
        for (const node of cast.values()) delete node.dataset.diving
        if (again) {
          // 先下车、放下武器，人回到起点，再把家里人一个个请回各自的地方：反过来的话，她还站在路尽头，他们又会跟上来
          unload()
          // 下车会让镜头慢慢收回来，这里不等它：等的话量出来的起点是歪的
          cancelAnimationFrame(gliding)
          gliding = room = 0
          arm(false)
          x = position = START
          scroller.scrollLeft = scrollOf(START)
          for (const mate of mates) {
            mate.joined = false
            const node = cast.get(mate.who)
            const waiting = cast.get(`wait:${mate.who}`)
            if (node) node.style.visibility = 'hidden'
            if (waiting) waiting.style.visibility = 'visible'
          }
          for (const one of guides) {
            one.phase = 'before'
            one.m = one.at + one.spot
            const [walker, standing] = [cast.get(`with:${one.who}`), cast.get(one.who)]
            if (walker) walker.style.visibility = 'hidden'
            if (standing) { standing.style.visibility = 'visible'; standing.style.transform = `translate(calc(var(--u) * ${one.m}), calc(var(--u) * ${-ground(one.m)}))` }
          }
          for (const one of others) {
            one.shown = false
            const node = cast.get(one.who)
            if (node) node.style.visibility = 'hidden'
          }
          facing = 'right'
          greeted.clear()
          for (const one of cars) delete one.dataset.gone
          rides.reset()
          if (boated) rides.stow()
          boarding = atDoor = false
          carAt = homeAt
          carWay = turn = 1
          seats = 0
          setBesideCar(false)
          eaten.clear()
          for (const one of treats) delete one.dataset.eaten
          for (const one of dark) delete one.dataset.lit
          footing = null
          openedRef.current = []
        }
        if (finished) unlock()
        x = again ? START : exitAt
        scroller.scrollLeft = scrollOf(x)
        plant()
        place()
        rest()
      },
    }

    for (const [key, node] of cast) {
      delete node.dataset.frame
      paint(key, key === 'nvliu' ? worn ?? 'nvliu' : node.dataset.who as SpriteName, 'stand')
    }
    measure()
    raise()
    scroller.addEventListener('scroll', place, { passive: true })
    const wheeled = (event: WheelEvent) => { stop(); if (event.deltaX > 6 && x > limit() - 1) shove() }
    scroller.addEventListener('wheel', wheeled, { passive: true })
    // 手指玩的时候路面不能拖，碰一下不打断正按着的 ◀ ▶
    const touched = () => { if (!coarse.matches) stop() }
    scroller.addEventListener('touchstart', touched, { passive: true })
    // iPhone 只在手指抬起来的那一下才肯出声
    window.addEventListener('touchend', wakeWalkSound, { passive: true })
    const observer = new ResizeObserver(measure)
    observer.observe(scroller)
    if (thumbRef.current) walkRef.current.drive(thumbRef.current)
    window.addEventListener('pagehide', keep)
    for (const kind of WARM_ON) window.addEventListener(kind, warmWalkSound, { once: true, passive: true })
    const warming = window.setTimeout(warmWalkSound, 1200)
    const blink = still ? 0 : window.setInterval(() => {
      if (document.hidden || walking || leap.airborne) return
      paint('nvliu', worn ?? 'nvliu', 'blink')
      window.setTimeout(() => { if (!walking && !leap.airborne) pose() }, 140)
    }, 3400)
    return () => {
      quit()
      keep()
      window.removeEventListener('pagehide', keep)
      for (const kind of WARM_ON) window.removeEventListener(kind, warmWalkSound)
      window.clearTimeout(warming)
      greeting.forEach((timer) => window.clearTimeout(timer))
      stop()
      window.clearTimeout(diving)
      cancelAnimationFrame(flying)
      cancelAnimationFrame(gliding)
      cancelAnimationFrame(turning.frame)
      called.forEach((timer) => window.clearTimeout(timer))
      dives = []
      rides.reset()
      window.clearInterval(walking)
      window.clearInterval(blink)
      calm()
      untidy()
      for (const mate of mates) window.clearTimeout(mate.settling)
      observer.disconnect()
      watch.disconnect()
      scroller.removeEventListener('scroll', place)
      window.clearTimeout(plating)
      document.removeEventListener('visibilitychange', away)
      window.removeEventListener(WALK_SOUND_EVENT, away)
      band(false)
      root.removeAttribute('data-listening')
      scroller.style.overflowX = ''
      scroller.removeEventListener('wheel', wheeled)
      scroller.removeEventListener('touchstart', touched)
      window.removeEventListener('touchend', wakeWalkSound)
      window.clearTimeout(easing)
    }
  }, [air, boxAt, end, escorts, ground, exitAt, family, gates, lake, last, meets, places, pool, props, stops, t, veiled])

  // 出发了才去取那几句原声。
  useEffect(() => { if (started) loadWalkVoices(VOICE_FILES) }, [started])

  // 走到一站，那里的人就开口，她站住听完；说过的再路过就不说了，想听点他。有原声的在 place 里自己开口。
  useEffect(() => {
    const lines = LINES[scene ?? '']
    const said = heardRef.current
    if (!scene || !lines || hasVoice(scene) || said.has(scene)) return
    said.add(scene)
    turns.take({ free: !lines.some((line) => line.text), run: (done) => speak(lines, done, scene === BYE_DOOR ? () => swing(BYE_DOOR) : undefined), miss: () => said.delete(scene) })
  }, [scene, speak, swing, turns])

  // 抖音那扇门：她到了才开。斗鱼那扇：等她说完，话没说完就走了也随手带上。
  const leavingRef = useRef(false)
  useEffect(() => {
    if (scene !== BYE_DOOR && leavingRef.current) swing(BYE_DOOR)
    leavingRef.current = scene === BYE_DOOR
    if (scene !== BACK_DOOR) return
    const timer = window.setTimeout(() => swing(BACK_DOOR), 320)
    return () => window.clearTimeout(timer)
  }, [scene, swing])

  // 落地那一下：旁边的东西抖一抖，第一次还会跳出一样小东西。
  useEffect(() => {
    /** 结石还在他身上：她落一回地，他跟着抖一下，第三下掉出来。站在救护车上、站在哪儿跳都算 */
    const jolt = () => {
      const [x, home] = [walkRef.current.where(), stops.findIndex((stop) => stop.id === STONE_STOP)]
      const name = stops[home]?.art
      if (stone === 'out' || !name || !isFind(name) || !inPain(x - places[home])) return false
      walkRef.current.jolt('zhuangGrey')
      // 大夫还没说要跳：他只是跟着抖一下
      if (stone === 'in') return false
      if (shaken + 1 < STONE_JUMPS) { setShaken(shaken + 1); playWalkSound('land'); return true }
      setShaken(0)
      setStone('out')
      pop(name, home)
      return true
    }
    joltRef.current = jolt
    // 顶在坎上：甘蔗啃一口；石头还没抖出来，壮壮先疼一下，头顶告诉她还差几下
    barredRef.current = (key) => {
      if (key !== STONE_STOP) { touch(key); return }
      walkRef.current.jolt('zhuangGrey')
      playWalkSound('land')
      setNudged(true)
    }
    const pop = (name: WalkFind, stop = at) => {
      setPopped({ stop, name, id: performance.now() })
      setFound((list) => (list.includes(name) ? list : [...list, name]))
      setTaught(true)
      playWalkSound('coin')
    }
    /** 在一站跟前落地：第一次会跳出一样东西 */
    const collect = (x: number) => {
      const stop = stops[at]
      if (!stop || !isFind(stop.art) || (stop.id !== STONE_STOP && (x < places[at] - REACH || x > places[at] + 10 + artOf(stop).w + REACH))) { playWalkSound('land'); return }
      // 她一跳，等着她的人跟着一起跳
      if (stop.id === BACK_DOOR) scrollerRef.current?.querySelectorAll('[data-fan]').forEach((node, i) => cheer(node, (i * 37) % 160))
      const name = stop.art
      const thing = scrollerRef.current?.querySelector<HTMLElement>(`[data-stop="${at}"] svg`)
      if (!STOP_ART[stop.id]) thing?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.06, 0.92)' }, { transform: 'scale(0.98, 1.04)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'steps(6)' })
      if (stop.id === STONE_STOP && stone === 'in') { playWalkSound('land'); return }
      pop(name)
    }
    const root = scrollerRef.current
    // 叠在它自己的位置上晃：救护车是用 transform 开过来的，盖掉就会闪回原地
    const wobble = (node: Element | null | undefined) => { if (node) animateOver(node, [{ transform: 'none' }, { transform: 'scale(1.05, 0.93)' }, { transform: 'scale(0.98, 1.03)' }, { transform: 'none' }], { duration: 280, easing: 'steps(5)' }) }
    // 跳得上去的每个顶都有点反应；再高处的，见 walk-secrets
    perchedRef.current = ({ id, top }) => {
      const x = walkRef.current.where()
      const [kind, key] = id.split(':')
      let tone = '#fff6e6'
      if (jolt()) { setSplash({ x, y: top, tone, id: performance.now() }); return }
      if (kind === 'prop') { if (!props.find((prop) => prop.id === key)?.bonk) brush(key); else playWalkSound('land') }
      else if (kind === 'thing') {
        const { art } = things[Number(key)]
        const lamp = art === 'lamp' || art === 'lampDark'
        // 站到路灯上，灯灭了；再跳一下又亮
        if (lamp) { tone = '#ffc22e'; setOut(({ [Number(key)]: was, ...rest }) => (was ? rest : { ...rest, [Number(key)]: true })) }
        if (art === 'tree') tone = '#5fae7d'
        playWalkSound(lamp ? 'dress' : art === 'slimeJar' || art === 'catBed' ? 'slime' : 'land')
        if (!lamp) wobble(root?.querySelector(`[data-thing="${key}"]`))
      } else if (kind === 'sign') { playWalkSound('land'); wobble(root?.querySelector(`[data-stop="${stops.findIndex((stop) => stop.id === key)}"] > .walk__sign`)?.firstElementChild ?? null) }
      else collect(x)
      setSplash({ x, y: top, tone, id: performance.now() })
      const secret = RAINS[id]
      if (secret && top >= secret.from) { setRain((now) => now ?? { kind: secret.kind, id: performance.now() }); playWalkSound('clear') }
      if (id === THRONE.on) { setRank(THRONE.rank); playWalkSound('join') }
      // 爬到塔顶：旗升起来，放一阵烟花
      if (id !== FLAG.on || flag) return
      setFlag(true)
      setParty(true)
      playWalkSound('clear')
    }
    landedRef.current = () => {
      const x = walkRef.current.where()
      if (pool && x > pool.from && x < pool.to) { setSplash({ x, y: 6, tone: '#a9e4ff', id: performance.now() }); playWalkSound('splash'); return }
      if (jolt()) return
      const off = (prop: (typeof placed)[number]) => Math.abs(x - prop.x - prop.w / 2)
      const beside = placed.filter((prop) => !prop.lift && !gone(prop, looksRef.current) && x > prop.x - 14 && x < prop.x + prop.w + 6).sort((a, b) => off(a) - off(b))[0]
      if (beside) { brush(beside.id); return }
      collect(x)
    }
  }, [at, brush, flag, placed, places, pool, props, shaken, stone, stops, things, touch])

  // 下一站的图先取回来，走到跟前就不会先黑一下
  useEffect(() => {
    const cover = stops[at + 1]?.cover
    if (!cover || !started) return
    const next = new Image()
    next.referrerPolicy = 'no-referrer'
    next.src = cover
  }, [at, started, stops])

  // 一路都捡齐了：放一会儿烟花。
  useEffect(() => {
    if (!complete) return
    playWalkSound('clear')
    // 先让最后一件飘上去、烟花放起来，再颁奖
    const timer = window.setTimeout(() => setTrophy((now) => (now === 'none' ? 'given' : now)), 1500)
    return () => window.clearTimeout(timer)
  }, [complete])

  // 键盘：首屏还在眼前、焦点不在别的控件上时直接能玩，不用先点一下。
  useEffect(() => {
    const keys: Record<string, -1 | 1> = { ArrowRight: 1, ArrowLeft: -1 }
    const pressed: (-1 | 1)[] = []
    const down = (event: KeyboardEvent) => {
      walkRef.current.run(event.shiftKey)
      const direction = keys[event.key]
      const jump = event.key === ' ' || event.key === 'ArrowUp'
      // 中文输入法开着的时候 key 认不出来，按键位认
      const carry = event.code === 'KeyE'
      const under = event.key === 'ArrowDown'
      const root = rootRef.current
      if ((!direction && !jump && !carry && !under) || !root || event.altKey || event.metaKey || event.ctrlKey) return
      if (document.querySelector('dialog[open]')) return
      const target = event.target
      const inside = target instanceof Node && root.contains(target)
      if (!inside && target instanceof HTMLElement && target !== document.body) return
      // 用 Tab 停在按钮上的人，空格是在按那个按钮
      if (event.key === ' ' && target instanceof HTMLElement && target.closest('button, a')) return
      if (root.getBoundingClientRect().bottom < window.innerHeight * 0.45) return
      // 页面已经往下滑过一点时，↑ 还是用来滑回去的
      if (event.key === 'ArrowUp' && window.scrollY > 8) return
      if (carry) { if (!event.repeat) walkRef.current.use(); return }
      // 站在高处按 ↓ 是下来；已经在地上了，↓ 还是往下滑页面
      if (under) { if (!event.repeat && walkRef.current.sink()) event.preventDefault(); return }
      event.preventDefault()
      // 走起来以后，外面那圈「选中了这条路」的框就不用留着了
      if (inside) root.dataset.playing = ''
      // 按着不放时系统会一直重发，只认第一下：不然在人跟前停不住
      if (event.repeat) return
      if (event.key === ' ' && askingRef.current) dive()
      else if (event.key === ' ') walkRef.current.act()
      else if (jump) walkRef.current.jump()
      else { pressed.push(direction); walkRef.current.drive(direction) }
    }
    const up = (event: KeyboardEvent) => {
      walkRef.current.run(event.shiftKey)
      if (event.key === ' ' || event.key === 'ArrowUp') walkRef.current.fall()
      const direction = keys[event.key]
      if (!direction || !pressed.includes(direction)) return
      pressed.splice(pressed.indexOf(direction), 1)
      // 两边都按着时松开一边，接着往另一边走
      walkRef.current.drive(pressed.at(-1) ?? 0)
    }
    const blur = () => { pressed.length = 0; walkRef.current.run(false); walkRef.current.fall(); walkRef.current.drive(0) }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  }, [dive])

  // 鼠标可以直接拖着路走；触屏交给原生滚动。
  const onPointerDown = useCallback((event: PointerEvent<HTMLDivElement>) => {
    if (rootRef.current) rootRef.current.dataset.playing = ''
    if (event.pointerType !== 'mouse' || event.button !== 0 || talkingRef.current) return
    walkRef.current.stop()
    dragRef.current = { x: event.clientX, left: event.currentTarget.scrollLeft, moved: false }
  }, [])
  const onPointerMove = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || event.buttons === 0) return
    // 有人在说话，路拖不动：起点跟着手走，说完了不会一下子跳过去
    if (rootRef.current?.dataset.listening !== undefined) { Object.assign(drag, { x: event.clientX, left: event.currentTarget.scrollLeft }); return }
    const dx = event.clientX - drag.x
    if (Math.abs(dx) > 5) drag.moved = true
    if (drag.moved) event.currentTarget.scrollLeft = drag.left - dx
  }, [])
  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    const moved = dragRef.current?.moved
    dragRef.current = null
    if (moved || talking || rootRef.current?.dataset.listening !== undefined) return
    // 点头顶上的艾瑞克：放下来
    const hugged = rootRef.current?.querySelector('[data-pal]')?.getBoundingClientRect()
    if (hugged && event.clientX >= hugged.left && event.clientX <= hugged.right && event.clientY >= hugged.top && event.clientY <= hugged.bottom) { walkRef.current.carry(); return }
    const thing = (event.target as HTMLElement).closest<HTMLElement>('[data-stop]')
    const prop = placed.find((one) => one.id === (event.target as HTMLElement).closest<HTMLElement>('[data-prop]')?.dataset.prop)
    if (prop?.id === RIDE.id) { walkRef.current.ride(); return }
    if (prop) { if (prop.id !== PAL) touch(prop.id); else if (!walkRef.current.carry()) walkRef.current.fetch(); return }
    const fan = (event.target as HTMLElement).closest('[data-fan]')
    if (fan) { cheer(fan); playWalkSound('jump'); return }
    const slime = (event.target as HTMLElement).closest<HTMLElement>('[data-slime]')
    if (slime) {
      slime.animate([{ transform: 'none' }, { transform: 'scale(1.16, 0.8)' }, { transform: 'translateY(calc(var(--u) * -7)) scale(0.94, 1.08)' }, { transform: 'scale(1.1, 0.88)' }, { transform: 'none' }], { duration: 460, easing: 'steps(4)' })
      playWalkSound('slime')
      return
    }
    if ((event.target as HTMLElement).closest('[data-desk]')) {
      if (asking === DESK) dive()
      else walkRef.current.toX(exitAt)
      return
    }
    if ((event.target as HTMLElement).closest('[data-skins]')) { walkRef.current.reach(); return }
    // 点到谁谁有反应：她跳一下，别人把自己的话再说一遍
    for (const [key, node] of castRef.current) {
      const who = node.dataset.who as SpriteName
      const box = node.getBoundingClientRect()
      if (getComputedStyle(node).visibility === 'hidden' || event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) continue
      if (key === 'nvliu') { if (driving) walkRef.current.ride(); else tap(); return }
      const from = Object.keys(LINES).find((name) => LINES[name].some((line) => line.who === who))
      walkRef.current.hopOne(who)
      // 有好几句的，点一下说一句，轮着来
      const lines = from ? LINES[from].filter((line) => line.who === who) : []
      const told = toldRef.current[who] ?? 0
      toldRef.current[who] = told + 1
      const line = lines[told % lines.length]
      // 只有一句的，这就算说过了，走到跟前不再说一遍
      if (from && LINES[from].length === 1) heardRef.current.add(from)
      if (from && line?.voice) turns.cut((done) => listen(from, [line], done))
      else if (line) turns.cut((done) => speak([line], done))
      return
    }
    if (thing) {
      const index = Number(thing.dataset.stop)
      // 就站在它跟前：等于跳起来顶它一下
      if (scene === stops[index]?.id) tap()
      else walkRef.current.to(index)
      return
    }
    const unit = parseFloat(getComputedStyle(event.currentTarget).getPropertyValue('--u')) || 4
    walkRef.current.toX((event.currentTarget.scrollLeft + event.clientX - event.currentTarget.getBoundingClientRect().left) / unit)
  }
  const steer = useCallback((direction: -1 | 0 | 1) => walkRef.current.drive(direction), [])
  const stepOnce = (direction: -1 | 1) => { if (!talking) walkRef.current.step(direction) }
  const jumpOn = useCallback(() => walkRef.current.act(), [])
  /** 手指往上滑：总是跳，在船上也不甩竿 */
  const riseOn = useCallback(() => walkRef.current.jump(), [])
  const jumpOff = useCallback(() => walkRef.current.fall(), [])
  /** 点一下算一小跳 */
  const tap = () => { jumpOn(); window.setTimeout(jumpOff, TAP_JUMP_MS) }
  const hands = useCallback(() => walkRef.current.hands(), [])
  const recoil = useCallback(() => walkRef.current.recoil(), [])
  const spoils = useCallback(() => walkRef.current.spoils(), [])
  /** 鼠标点完按钮就放开焦点，不然接着按空格会再按一次这个按钮，而不是跳。 */
  const press = (event: MouseEvent<HTMLButtonElement>) => {
    const button = event.currentTarget
    if (event.detail > 0) button.blur()
    if (talking) return
    // 鼠标按下去那一刻就跳了（见 onPointerDown）；这里只管键盘和读屏按到它
    if (button.dataset.act === 'jump') { if (event.detail === 0) tap() }
    else if (asking && button.dataset.act === 'next') dive()
    else walkRef.current.step(button.dataset.act === 'next' ? 1 : -1)
  }

  const stop = at >= 0 ? stops[at] : null
  /** 大夫说完了，等着她跳三下 */
  const shaking = stone === 'due' && !saying && ailing
  /** 她头顶那块提示：只在第一站说一次，也不说跳了会怎样，留给人自己去发现 */
  const hidden = stop && scene === stop.id && !asking && !talking && stop.id !== STONE_STOP && isFind(stop.art) && !found.includes(stop.art)
  const hint = shaking ? 'home-walk-shake' : hidden && at === 0 && !taught ? 'home-walk-hop' : null
  const urge = armed && !struck
  const hand = armed ? t('home-walk-attack') : driving ? t('home-walk-honk') : rod === 'cast' ? t('home-walk-cast') : rod === 'pull' ? t('home-walk-pull') : rod === 'wait' ? t('home-walk-wait') : t('home-walk-jump')
  const action = asking || drawer ? t('home-walk-drawer') : hand
  /** `lift`：坐在高处的人，名字还是写在地上 */
  const person = (key: string, who: SpriteName, className: string, style?: CSSProperties, lift = 0) => {
    const size = spriteSize(who)
    const name = NAMES[who]
    const mine = who === 'nvliu'
    const saysNow = saying?.who === who
    /** 头上戴着、背着什么：说的话、称号要让到它们上面去 */
    const [hat, back] = [close && !bare && key === who && (helmets?.some((one) => one === who) ?? false), key === 'nvliu' && pal.held]
    const cap = key === 'nvliu' && rank === HAT_RANK && !pal.held && (bare || !helmets?.length)
    const urged = mine && !saysNow && !saying && (urge || (driving && !drove && !hint && !armed) || (!fished && (rod === 'cast' || rod === 'pull')) || hint !== null)
    const titled = mine && Boolean(rank ?? skin.name) && !saying && !hint && !urge && (!driving || drove)
    return (
      <div
        key={key}
        ref={(node) => { if (node) castRef.current.set(key, node); else castRef.current.delete(key) }}
        data-who={who}
        aria-hidden
        data-loud={saysNow || urged || undefined}
        data-titled={urged || titled || undefined}
        className={`walk__person ${className}`}
        style={{ width: `calc(var(--u) * ${size.w})`, height: `calc(var(--u) * ${size.h})`, marginLeft: `calc(var(--u) * ${-size.w / 2})`, ...(lift ? { '--rise': lift } : {}), ...style } as CSSProperties}
      >
        <div className="walk__body" data-top={hat ? (back ? 'both' : 'helmet') : back ? 'pal' : cap ? 'cap' : undefined}>
          <div className="walk__figure">
            {key === 'nvliu' && pal.held && <WalkPal part="back" />}
            <canvas width={size.w} height={size.h} className="relative block h-full w-full [image-rendering:pixelated]" />
            {key === 'nvliu' && pal.held && <WalkPal part="arms" />}
            {close && key === who && <WalkGear who={who} armed={armed} helmet={hat} />}
            {cap && <PixelArt art={CAP} className="walk__cap" />}
            {key === 'nvliu' && pal.held && <WalkPal part="face" helmet={!bare && helmets?.includes('nvliu')} />}
          </div>
          {key === 'nvliu' && started && <WalkPot />}
          {started && who !== 'nvliu' && !key.startsWith('wait:') && <WalkFloat />}
          <Bubble saying={saying} who={who} />
          {urge && who === 'nvliu' && !saying && <span className="walk__tap"><b>{t('home-walk-attack')}</b><kbd>{t('home-walk-key-space')}</kbd></span>}
          {who === 'nvliu' && driving && !drove && !saying && !hint && !armed && <span className="walk__tap"><b>{t('home-walk-alight')}</b><kbd>E</kbd></span>}
          {who === 'nvliu' && !fished && !saying && (rod === 'cast' || rod === 'pull') && <span className="walk__tap"><b>{hand}</b><kbd>{t('home-walk-key-space')}</kbd></span>}
          {hint && who === 'nvliu' && !saying && (
            <span className="walk__tap walk__shake">
              <b>{t(hint)}</b>
              {shaking && (shaken > 0 || nudged) && <span className="walk__shake-count">{Array.from({ length: STONE_JUMPS }, (_, i) => <i key={i} data-on={i < shaken || undefined} />)}</span>}
            </span>
          )}
          {titled && <span key={rank ?? skin.name} className="walk__rank">{t(rank ?? 'home-walk-name-peiqi')}</span>}
          {who === 'nvliu' && skin.flash > 0 && <span key={skin.flash} className="walk__flash" />}
          {/* 结石是从壮壮身上掉出来的，不是从诊室里 */}
          {who === 'zhuangGrey' && popped?.name === 'clinic' && <span key={popped.id} className="walk__pop"><WalkFindIcon name={popped.name} size="calc(var(--u) * 9)" /></span>}
        </div>
        <span className="walk__name">{who === 'nvliu' ? streamerName : name ? t(name) : null}</span>
      </div>
    )
  }

  const open = (item: WalkStop, className: string) => item.href && (
    <Link
      href={item.href}
      prefetch={false}
      {...(item.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className={`inline-flex min-h-11 items-center px-1 text-control text-live underline decoration-live/40 decoration-2 underline-offset-[6px] hover:decoration-live ${className}`}
    >
      {t('home-walk-open')}
    </Link>
  )

  return (
    <div ref={rootRef} className="home-play" data-stone={stone}>
      {/* 出发前告诉人怎么玩：放在天空正中，离路面远一点；动了就收起来 */}
      {!started && (
        <div className="walk-help">
          <p className="walk-help__keys"><kbd>←</kbd><kbd>→</kbd><span>{t('home-walk-key-move')}</span><i /><kbd>{t('home-walk-key-space')}</kbd><span>{t('home-walk-jump')}</span><i /><kbd>Shift</kbd><span>{t('home-walk-key-run')}</span></p>
          <p className="walk-help__go walk-help__mouse">{t('home-walk-start')}</p>
          <p className="walk-help__go walk-help__touch">{t('home-walk-touch-go')}</p>
        </div>
      )}
      {/* 捡到的东西：名字（宽屏是邮件框）下面一排 */}
      {started && (
        <div aria-hidden className="walk__bag">
          <div className="home-content-container px-page">
            <div className="walk__bag-row">
              {finds.map((name) => <span key={name} data-got={found.includes(name)} onClick={(event) => { event.currentTarget.animate([{ transform: 'none' }, { transform: 'translateY(-6px)' }, { transform: 'none' }], { duration: 280, easing: 'steps(4)' }); playWalkSound('slime') }}><WalkFindIcon name={name} size="var(--find)" /></span>)}
            </div>
          </div>
        </div>
      )}
      <div className="walk">
        <div aria-hidden className="walk__back">
          <svg ref={farRef} shapeRendering="crispEdges" className="walk__far" viewBox={`0 0 ${farWidth} 60`} style={{ width: `calc(var(--u) * ${farWidth})`, height: 'calc(var(--u) * 60)' }}>
            <path d={far} fill="currentColor" />
          </svg>
          <div ref={landRef} className="walk__lands">{started && <WalkLand />}</div>
        </div>
        <div aria-hidden className="walk__sky">
          {(complete || party) && Array.from({ length: 9 }, (_, i) => <i key={i} className="walk__firework" style={{ left: `${8 + ((i * 37) % 86)}%`, top: `${6 + ((i * 23) % 40)}%`, animationDelay: `${(i * 0.37) % 1.8}s`, color: findColor('yrpbgo'[i % 6]) }} />)}
        </div>
        <div
          ref={scrollerRef}
          className="walk__scroller"
          tabIndex={0}
          role="group"
          aria-label="从 2010 年走到现在的一条路。左右方向键走动，按住 Shift 跑，空格跳，路上每一件东西是一段回忆。"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onClick={onClick}
        >
          <div ref={worldRef} className="walk__world" style={{ width: `calc(var(--u) * ${end})` }}>
            <div className="walk__ground" />
            <WalkTerrain stops={stops} places={places} />
            {close && <WalkZakum ref={zakumRef} left={end + FIELD_AT} rack={end + RACK_AT} armed={armed} worn={helmets} name={t('home-walk-name-zakum')} loot={[t('home-walk-name-helmet'), t('home-walk-name-helmet-small')]} arms={[t('home-walk-name-bow'), t('home-walk-name-claw')]} hands={hands} onStrike={recoil} onDown={spoils} />}
            {stops.flatMap((item, i) => PIECES.filter((piece) => piece.stop === item.id).map((piece) => <PixelArt key={piece.spot} art={piece.art} className="walk__thing" style={{ left: `calc(var(--u) * ${places[i] + piece.spot})`, ...up(baseOf(ground, places[i] + piece.spot, piece.art.w) + (piece.lift ?? 0)) }} />))}
            {stops.flatMap((item, i) => (item.id === FLAG.stop ? [places[i] + FLAG.spot] : [])).map((x) => <PixelArt key={x} art={FLAG.art} className="walk__thing walk__flag" data-up={flag ? '' : undefined} style={{ left: `calc(var(--u) * ${x})`, '--low': FLAG.low, '--high': FLAG.high } as CSSProperties} />)}
            {things.map((thing, i) => (
              <PixelArt
                key={i}
                // 斗鱼的灯，等门关上才灭
                name={thing.art === 'lamp' || thing.art === 'lampDark' ? ((thing.art === 'lampDark' && doors[BYE_DOOR] === DOOR_DONE) !== (out[i] ?? false) ? 'lampDark' : 'lamp') : thing.art}
                data-thing={i}
                className="walk__thing"
                style={{ left: `calc(var(--u) * ${thing.x})`, ...up(thing.base), ...(thing.drives ? { '--drives': thing.drives } : {}) } as CSSProperties}
                {...(thing.drives ? { 'data-drives': '', 'data-at': thing.x } : {})}
              />
            ))}
            {stops.flatMap((item, i) => (ROADSIDE[item.id] ?? []).flatMap((thing) => (thing.signs ?? []).map((sign) => (
              <span key={sign.text} aria-hidden className="walk__sign walk__sign--roof" style={{ left: `calc(var(--u) * ${places[i] + thing.spot + sign.dx})`, bottom: `calc(var(--u) * ${FLOOR + WALK_ART[thing.art].h - sign.dy - 12})`, color: sign.color }}>{t(sign.text)}</span>
            ))))}
            {placed.map((prop) => {
              const look = looks[prop.id] ?? 0
              return (
                <span key={prop.id} data-prop={prop.id} aria-hidden className="walk__thing walk__prop px-pick" style={{ left: `calc(var(--u) * ${prop.x})`, ...up(prop.base + (prop.lift ?? 0)), ...(prop.id === PAL && pal.x !== null ? { zIndex: 2 } : {}) }}>
                  {prop.id === RIDE.id ? <><i className="walk__bay" style={{ width: `calc(var(--u) * ${prop.w})`, height: `calc(var(--u) * ${prop.looks[0].h})`, '--seat': seatOf(0) } as CSSProperties} /><WalkChassis /></> : <PixelArt art={prop.looks[look]} />}
                  {(prop.signs ?? []).map((sign, n) => sign.plate && sign.y < 0 && (sign.look === undefined || sign.look === look) && <i key={`${n}-post`} aria-hidden className="walk__post" style={{ left: `calc(var(--u) * ${sign.x})`, top: `calc(var(--u) * ${sign.y})` }} />)}
                  {(prop.signs ?? []).map((sign, n) => (sign.look === undefined || sign.look === look) && look >= (sign.from ?? 0) && <span key={n} aria-hidden className={`walk__sign ${sign.plate ? 'walk__sign--plate' : ''} ${sign.left ? 'walk__sign--left' : ''} ${sign.tag ? 'walk__sign--tag' : ''} ${sign.small ? 'walk__sign--small' : ''}`} style={{ left: `calc(var(--u) * ${sign.x})`, top: `calc(var(--u) * ${sign.y})`, color: sign.color }}>{t(sign.text)}</span>)}
                  {prop.name && <span aria-hidden className="walk__name">{t(prop.name)}</span>}
                  {prop.id === PAL && near && pal.x === null && <span className="walk__tap"><b>{t('home-walk-carry')}</b><kbd>E</kbd></span>}
                  {prop.id === RIDE.id && besideCar && !drove && <span className="walk__tap"><b>{t('home-walk-board')}</b><kbd>E</kbd></span>}
                  {prop.names?.map((one) => <span key={one.text} aria-hidden className="walk__name" style={{ left: `calc(var(--u) * ${one.x})` }}>{t(one.text)}</span>)}
                </span>
              )
            })}
            {stops.flatMap((item, i) => (SLIMES[item.id] ? [{ ...SLIMES[item.id], id: item.id, x: places[i] + SLIMES[item.id].spot }] : [])).map((slime) => (
              <span key={slime.x} data-slime={slime.id} className="walk__thing px-pick" style={{ left: `calc(var(--u) * ${slime.x})` }}><PixelArt name={slime.art} /></span>
            ))}
            {boxAt !== null && <span data-skins aria-hidden className="walk__thing walk__box px-pick" style={{ left: `calc(var(--u) * ${boxAt - WALK_ART.skinBox.w / 2})`, bottom: `calc(var(--u) * ${FLOOR + SKIN_BOX.lift})` }}><PixelArt name="skinBox" /></span>}
            {veiled.filter((one) => opened.includes(one.id)).map((one) => (
              <span key={one.id} aria-hidden className="walk__thing walk__veiled" style={{ left: `calc(var(--u) * ${one.x})`, bottom: `calc(var(--u) * ${FLOOR + one.lift})` }}><PixelArt art={BLOCK} /><span className="walk__pop walk__pop--gift"><PixelArt art={GIFTS[one.gives]} /></span></span>
            ))}
            {stops.flatMap((item, i) => (item.id === RIDE_STOP ? [
              ...LAMPS.map((spot) => <span key={`lamp-${spot}`} aria-hidden data-lamp={places[i] + spot} className="walk__thing walk__wakes" style={{ left: `calc(var(--u) * ${places[i] + spot})` }}><PixelArt name="lampDark" /><PixelArt name="lamp" /></span>),
              ...TREATS.map(({ spot, lift }) => <span key={`treat-${spot}`} aria-hidden data-treat={places[i] + spot} data-lift={lift} className="walk__thing walk__treat" style={{ left: `calc(var(--u) * ${places[i] + spot - TREAT.w / 2})`, bottom: `calc(var(--u) * ${FLOOR + lift})`, animationDelay: `${-(spot % 5) * 0.16}s` }}><PixelArt art={TREAT} /></span>),
            ] : []))}
            <span data-desk className="walk__thing px-pick" style={{ left: `calc(var(--u) * ${exitAt + DESK_AT})` }}>
              <PixelArt name={drawer ? 'timeDeskOpen' : 'timeDesk'} />
              {asking === DESK && <span className="walk__tap"><b>{t('home-walk-tap')}</b><kbd>{t('home-walk-key-space')}</kbd></span>}
            </span>
            <PixelArt name="sign" className="walk__thing" style={{ left: `calc(var(--u) * ${START + 14})` }} />
            {/* 门一开，等着她的人从里面跑出来，站在她要走过去的路边 */}
            {doors[BACK_DOOR] === DOOR_DONE && stops.flatMap((item, i) => (item.id === BACK_DOOR ? FANS.map((one, n) => (
              <span key={one.spot} data-fan aria-hidden className="walk__thing walk__fan" style={{ left: `calc(var(--u) * ${places[i] + one.spot})`, bottom: `calc(var(--u) * ${FLOOR + one.lift})`, '--from': DOORWAY - one.spot - one.art.w / 2, animationDelay: `${n * 70}ms` } as CSSProperties}><PixelArt art={one.art} /></span>
            )) : []))}
            {/* 排在摆设前面：没跟上来之前，朵朵要坐在婴儿车里、只露出个头 */}
            {family.map((mate) => person(`wait:${mate.who}`, mate.who, '', { transform: `translate(calc(var(--u) * ${mate.at + mate.spot}), calc(var(--u) * ${-mate.lift - mate.base}))` }, mate.lift + mate.base))}
            {stops.map((item, i) => (
              <button
                key={item.id}
                type="button"
                data-stop={i}
                data-door={DOORS[item.id] ? doors[item.id] ?? 0 : undefined}
                tabIndex={-1}
                aria-label={`${item.date} ${item.title}`}
                className={`walk__thing px-pick ${i === at ? 'walk__thing--here' : ''}`}
                style={{ left: `calc(var(--u) * ${places[i] + HERO})`, ...up(baseOf(ground, places[i] + HERO, artOf(item).w)) }}
              >
                <PixelArt art={DOORS[item.id]?.[doors[item.id] ?? 0] ?? artOf(item)} />
                {signsOf(item).map((sign) => <Sign key={sign.text} sign={sign} words={t} />)}
                {popped?.stop === i && popped.name !== 'clinic' && <span key={popped.id} className="walk__pop"><WalkFindIcon name={popped.name} size="calc(var(--u) * 9)" /></span>}
              </button>
            ))}
            {escorts.map((one) => person(one.who, one.who, '', { transform: `translate(calc(var(--u) * ${one.at + one.spot}), calc(var(--u) * ${-one.base}))` }, one.base))}
            {meets.map((one) => person(one.who, one.who, '', { transform: `translate(calc(var(--u) * ${one.at + one.spot}), calc(var(--u) * ${-one.base}))`, visibility: 'hidden' }, one.base))}
            {/* 画在背景里的壮壮：第一次来过生日的那晚 */}
            {stops.flatMap((item, i) => (item.art === 'birthday' ? [places[i] + 48] : [])).map((x) => (
              <span key={x} aria-hidden className="walk__name walk__name--ground" style={{ left: `calc(var(--u) * ${x})` }}>{t('home-walk-name-zhuang')}</span>
            ))}
            {stops.flatMap((item, i) => DEBUTS.filter((one) => one.stop === item.id).map((one) => (
              <span key={one.text} aria-hidden className="walk__debut" style={{ left: `calc(var(--u) * ${places[i] + one.spot})`, bottom: `calc(var(--u) * ${FLOOR + one.lift})` }}><PixelArt name="star" /><b>{one.date}</b>{t(one.text)}</span>
            )))}
            {stops.map((item, i) => {
              const year = item.date.slice(0, 4)
              if (stops[i - 1]?.date.startsWith(year)) return null
              return <span key={item.id} aria-hidden className="walk__year" style={{ left: `calc(var(--u) * ${places[i] + 10})`, color: i === at ? item.color : 'rgb(var(--c-muted))' }}>{year}</span>
            })}
            {splash && <span key={splash.id} aria-hidden className="walk__splash" style={{ left: `calc(var(--u) * ${splash.x})`, '--at': splash.y, color: splash.tone } as CSSProperties} />}
            {endLabel && <span aria-hidden className="walk__year text-muted" style={{ left: `calc(var(--u) * ${exitAt - 14})` }}>{endLabel}</span>}
          </div>
        </div>
        <div className="walk__cast" data-power={power?.kind}>
          <WalkBoat name={t('home-walk-moga')} />
          {close && !bare && (helmets ?? []).map((who) => {
            const size = spriteSize(who)
            return <span key={who} aria-hidden ref={(node) => { if (node) castRef.current.set(`aura:${who}`, node as unknown as HTMLDivElement); else castRef.current.delete(`aura:${who}`) }} className="walk__person walk__aura" style={{ width: `calc(var(--u) * ${size.w})`, height: `calc(var(--u) * ${size.h})`, marginLeft: `calc(var(--u) * ${-size.w / 2})` }}><WalkAura who={who} /></span>
          })}
          <WalkCar />
          <WalkTaxi pal={pal.held} />
          {started && <span ref={yarnRef} aria-hidden className="walk__yarn"><PixelArt art={YARN} /></span>}
          {family.map((mate) => person(mate.who, mate.who, 'walk__person--mate', { visibility: 'hidden' }))}
          {escorts.map((one) => person(`with:${one.who}`, one.who, 'walk__person--mate', { visibility: 'hidden' }))}
          {person('nvliu', 'nvliu', 'walk__person--you', { transform: `translateX(calc(var(--u) * ${START}))` })}
        </div>
        {rain && <WalkRain key={rain.id} kind={rain.kind} />}
        {trophy === 'kept' && <button type="button" className="walk__cup" aria-label={t('home-walk-trophy-kind')} onClick={() => setTrophy('given')}><WalkCup /></button>}
      </div>

      <div className="home-dock">
        <div className="home-content-container px-page pb-5 pt-3 lg:pb-7 lg:pt-4">
          <div data-intro={stop ? undefined : ''} className="walk-card px-window grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-3 p-3 sm:gap-x-6 sm:p-4 lg:relative">
            <div className={`shrink-0 overflow-hidden ${stop?.cover ? 'aspect-square w-[5.25rem] bg-base sm:aspect-video sm:h-[8.25rem] sm:w-auto lg:h-[9.25rem]' : 'aspect-square w-[5.25rem] bg-white sm:w-[8.25rem] lg:w-[9.25rem]'}`}>
              {stop?.cover
                // eslint-disable-next-line @next/next/no-img-element
                ? <img key={stop.cover} src={stop.cover} alt="" decoding="async" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                : portrait}
            </div>
            {/* 手机上每一站都一样高，按键固定在右下角（见 .walk-card）：链接放在日期那一行的右头，标题一行两行都不把按键顶来顶去 */}
            <div className={`relative min-w-0 sm:h-[8.25rem] sm:overflow-hidden lg:h-[9.25rem] ${stop ? 'max-sm:h-[5.25rem]' : 'max-sm:h-[9.9375rem]'}`} aria-live="polite">
              {stop ? (
                <>
                  <p className="flex flex-wrap items-baseline gap-x-3 font-sign text-[1.125rem] leading-snug" style={{ color: stop.color }}>
                    <span>{stop.date}</span>
                    {stop.kicker && <span className="text-muted max-sm:hidden">{stop.kicker}</span>}
                  </p>
                  <p className="mt-0.5 truncate text-h3 font-medium text-ink max-sm:line-clamp-2 max-sm:whitespace-normal">{stop.title}</p>
                  {open(stop, 'absolute -right-1 -top-2.5 sm:hidden')}
                  {stop.body && <p className="mt-0.5 line-clamp-3 text-control leading-relaxed [text-wrap:wrap] lg:line-clamp-2 text-ink/85 max-sm:hidden"><Typed key={stop.id} text={stop.body} /></p>}
                </>
              ) : intro}
            </div>
            {/* 手机上正文放在图下面、按键左边；高度固定 */}
            {stop && <p aria-hidden className="walk-card__body col-span-2 line-clamp-3 h-[4.5em] text-control text-ink/85 sm:hidden">{stop.body}</p>}
            {/* 宽屏上按钮贴着右下角，不另占一列：正文要能一直写到框边 */}
            <div className="walk-card__keys col-span-2 flex items-center justify-end gap-2 lg:absolute lg:bottom-4 lg:right-4">
              {stop && open(stop, 'mr-auto max-sm:hidden sm:ml-14 lg:ml-0 lg:mr-3')}
              {/* 手指用的一套；鼠标用的在下面，两套只显示一套（见 .walk-keys） */}
              <WalkKey label={action} asked={asking !== null && !talking} onPress={jumpOn} onRelease={jumpOff} onAnswer={dive} />
              <WalkPad idle={tripping || trophy === 'given'} onSteer={steer} onStep={stepOnce} onRise={riseOn} onFall={jumpOff} />
              <button type="button" className="walk-mouse px-btn px-btn--quiet w-11 px-0 disabled:opacity-40 max-[359px]:hidden" disabled={at < 0 || talking} aria-label={t('home-walk-prev')} data-act="prev" onClick={press}>◀</button>
              <button type="button" className={`walk-mouse px-btn min-w-[3.75rem] px-3 ${hint || armed ? '' : 'px-btn--quiet'}`} data-act="jump" onPointerDown={(event) => { if (event.button === 0) jumpOn() }} onPointerUp={jumpOff} onPointerLeave={jumpOff} onPointerCancel={jumpOff} onClick={press}>{hand}</button>
              <button type="button" className="walk-mouse px-btn walk__next aria-disabled:opacity-40" aria-disabled={talking} data-act="next" onClick={press}>{asking || drawer ? t('home-walk-drawer') : `${t('home-walk-next')} ▶`}</button>
            </div>
          </div>
        </div>
      </div>

      {trophy === 'given' && <WalkTrophy onKeep={() => setTrophy('kept')} />}
      {tripping && (
        <WalkTimeMachine
          stops={trip}
          pal={pal.held}
          helmets={helmets ?? BARE}
          bare={bare}
          onBare={setBare}
          onArrive={() => walkRef.current.finish()}
          onLeave={(again) => {
            setTripping(false)
            setDrawer(false)
            setTalking(false)
            talkingRef.current = false
            // 路上的东西摆回原样，捡到的、走过的都留着（见 unlock）
            if (again) { setShaken(0); setNudged(false); setAt(-1); setStarted(false); setRank(null); setStruck(false); setFlag(false); setOut({}); setOpened([]); setPower(null); setNear(false); looksRef.current = {}; setLooks({}); toldRef.current = {} }
            walkRef.current.leave(again)
          }}
        />
      )}
    </div>
  )
}

/** 一站的招牌：一块钉在杆子上的木牌，或者直接写在那件东西身上。 */
function Sign({ sign, words }: { sign: StopSign; words: (id: string) => string }) {
  const place = { left: `calc(var(--u) * ${sign.x})`, top: `calc(var(--u) * ${sign.y})` }
  if (sign.on) return <span aria-hidden className="walk__sign" style={{ ...place, color: sign.on }}>{words(sign.text)}</span>
  return (
    <>
      {sign.y < 0 && <i aria-hidden className="walk__post" style={place} />}
      <span aria-hidden className="walk__sign walk__sign--plate" style={place}>{words(sign.text)}</span>
    </>
  )
}

/** 对话框里的字一个一个蹦出来。读屏直接读整句；系统要求减少动态时一次显示完。 */
function Typed({ text }: { text: string }) {
  const [count, setCount] = useState(0)
  useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = window.setInterval(() => {
      setCount((current) => {
        if (still || current >= text.length) { window.clearInterval(timer); return text.length }
        return current + 2
      })
    }, 28)
    return () => window.clearInterval(timer)
  }, [text])
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>{text.slice(0, count)}</span>
    </>
  )
}
