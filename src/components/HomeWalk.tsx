'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { streamerName } from '@/config/site'
import type { WalkStop } from '@/lib/home-walk'
import type { TripStop } from '@/lib/tunnel'
import { drawSprite, spriteSize, type SpriteFrame, type SpriteName } from '@/lib/pixel-art'
import { WALK_ART, type WalkArtName } from '@/lib/walk-art'
import { ESCORTS, EXTRA_ROAD, FAMILY, findColor, hasVoice, isFind, LINES, MEETS, NAMES, ROADSIDE, SIGNS, SLIMES, STONE_DOCTOR, STONE_JUMPS, STONE_STOP, VOICE_FILES, type WalkFind, type WalkLine } from '@/lib/walk-play'
import { loadWalkProgress, saveWalkProgress, type WalkProgress } from '@/lib/walk-progress'
import { hushWalkVoice, loadWalkVoices, playWalkSound, playWalkVoice, warmWalkSound } from '@/lib/walk-sound'
import { useSiteTexts } from './LiveContentProvider'
import { PixelArt } from './PixelArt'
import { WalkFindIcon } from './WalkFindIcon'
import { WalkCup, WalkTrophy } from './WalkTrophy'

/** 抽屉里的时光隧道：走到头、拉开抽屉的人才会下载 */
const openDrawer = () => import('./WalkTimeMachine')
const WalkTimeMachine = dynamic(() => openDrawer().then((mod) => mod.WalkTimeMachine), { ssr: false })

/**
 * 首页那条能走的路。
 *
 * 路本身是一条原生横向滚动区：手指划、触控板横推、方向键、点前面的东西、按「往前走」，
 * 最后都只是在改 scrollLeft。她和跟着她的家人画在滚动区外面的一层上：路在脚下滚，
 * 人在屏幕上几乎不动，所以怎么滑都不会一抖一抖的。没人动它时不占用任何帧。
 *
 * 有原声的几处会停下来：点一下才说，听完才能接着走。拦法是把路先只铺到那里（见 `limit`），
 * 手指怎么划都划不过去，也不用跟滚动较劲。
 *
 * 空格（或 ↑、点她一下、「跳」）能跳。每一站第一次在旁边跳，会跳出一样东西。
 * 走到尽头是一张书桌，拉开抽屉，一家人跳进时光隧道，见 WalkTimeMachine。
 */

/** 以「格」为单位的布局 */
const START = 30
/** 页面打开稍后、或读者先动了，就趁空把声音备好 */
const WARM_ON = ['pointermove', 'touchstart', 'keydown'] as const
const STEP = 92
const FIRST = START + 66

/** 碰到一个人：她站住的地方离他几格 */
const MEET_GAP = 17

/** 最后一站往后再走几格就是尽头；书桌在她前面几格，抽屉口离桌子左边几格 */
const EXIT = 150
const DESK_AT = 12
const DRAWER_AT = 24
/** 停在书桌跟前时 `asking` 的值 */
const DESK = 'desk'

/** 一秒走几格：没走过的路慢慢走，走过的和往回走可以快 */
const PACE = 56
const BACK_PACE = 96

/** 第一次到一站，要站多久才能往前走：大概够把那段话扫完 */
const readMs = (stop: WalkStop) => Math.max(1600, Math.min(4500, 800 + (stop.title.length + (stop.body?.length ?? 0)) * 55))
/** 等着的时候还一直按往前：按一下快一截，再按更快，第三下直接走 */
const READ_RATES = [2.5, 6]

/** 每一站她站在第几格 */
function placesOf(stops: readonly WalkStop[]): number[] {
  let x = FIRST
  return stops.map((stop) => {
    const here = x
    x += STEP + (EXTRA_ROAD[stop.id] ?? 0)
    return here
  })
}

/** 路边的零碎：每一站后半截放一样，让路不空。时期不同，摆的东西不同。 */
function scenery(stops: readonly WalkStop[], places: readonly number[]): { art: WalkArtName; x: number }[] {
  const out: { art: WalkArtName; x: number }[] = [{ art: 'tree', x: 4 }, { art: 'grass', x: 56 }]
  stops.forEach((stop, i) => {
    const planned = ROADSIDE[stop.id]
    if (planned) { out.push(...planned.map((thing) => ({ art: thing.art, x: places[i] + thing.spot }))); return }
    const x = places[i] + 10 + WALK_ART[stop.art].w
    const room = STEP - 10 - WALK_ART[stop.art].w
    out.push({ art: 'grass', x: x + Math.round(room * 0.22) })
    if (room < 28) return
    const year = Number(stop.date.slice(0, 4))
    if (stop.art === 'doorDark') out.push({ art: 'lampDark', x: x + 14 })
    else if (year >= 2015 && year < 2025) out.push({ art: 'lamp', x: x + 14 })
    else if (i < stops.length - 1) out.push({ art: 'tree', x: x + 8 })
  })
  const end = places.at(-1) ?? START
  out.push({ art: 'grass', x: end + 90 }, { art: 'tree', x: end + 104 }, { art: 'lamp', x: end + 139 }, { art: 'slimeJar', x: end + 236 }, { art: 'tree', x: end + 262 })
  return out
}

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

type Saying = { who: SpriteName; words: string; id: number }

/** 说的话一个字一个字打出来；没有字的只是个小表情。 */
function Bubble({ saying, who }: { saying: Saying | null; who: SpriteName }) {
  if (saying?.who !== who) return null
  return (
    <span key={saying.id} className="walk__say">
      {[...saying.words].map((char, i) => <span key={i} style={{ animationDelay: `${i * 70}ms` }}>{char}</span>)}
    </span>
  )
}

const OUTLINE = '#fff6e6'
/** 迈步的四拍 */
const STRIDE = [1, 0, 2, 0] as const
const STRIDE_MS = 105
const HOP_MS = 520

type Walk = {
  to: (index: number) => void
  toX: (x: number) => void
  step: (direction: -1 | 1) => void
  hold: (direction: -1 | 0 | 1) => void
  stop: () => void
  jump: () => void
  hopOne: (who: SpriteName) => void
  moving: () => boolean
  /** 正说着话：站住别动 */
  lock: (on: boolean) => void
  /** 这一处听过了，路往前铺 */
  pass: (key: string) => void
  /** 一家人依次跳进抽屉，都进去了再叫 `done` */
  dive: (done: () => void) => void
  /** 从时光隧道出来：回到书桌前，或者从头再走 */
  leave: (again: boolean) => void
}
const IDLE: Walk = { to: () => {}, toX: () => {}, step: () => {}, hold: () => {}, stop: () => {}, jump: () => {}, hopOne: () => {}, moving: () => false, lock: () => {}, pass: () => {}, dive: () => {}, leave: () => {} }

export function HomeWalk({ stops, trip, endLabel, portrait, intro }: {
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
  const rootRef = useRef<HTMLDivElement>(null)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const farRef = useRef<SVGSVGElement>(null)
  /** 画着小人的节点：`nvliu`、`paopao` 是走着的，`wait:paopao` 是还在路边等的 */
  const castRef = useRef(new Map<string, HTMLDivElement>())
  const worldRef = useRef<HTMLDivElement>(null)
  const walkRef = useRef<Walk>(IDLE)
  const landedRef = useRef<() => void>(() => {})
  const dragRef = useRef<{ x: number; left: number; moved: boolean } | null>(null)
  const toldRef = useRef<Partial<Record<SpriteName, number>>>({})
  const sayingId = useRef(0)
  /** 听过的几处 */
  const heardRef = useRef(new Set<string>())
  /** 读过的几站：第一次到，要读完那段话才放行 */
  const readRef = useRef(new Set<number>())
  const talkingRef = useRef(false)
  const hushRef = useRef<() => void>(() => {})
  const [at, setAt] = useState(-1)
  /** 眼前是哪一站；走在半路上是空的 */
  const [scene, setScene] = useState<string | null>(null)
  /** 停在谁跟前、等着点一下 */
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
  const [shaken, setShaken] = useState(0)
  /** 第一次站在这一站，还在读：要读多久 */
  const [reading, setReading] = useState<number | null>(null)
  const [trophy, setTrophy] = useState<'none' | 'given' | 'kept'>('none')
  const [found, setFound] = useState<readonly WalkFind[]>([])
  /** 已经跳出过东西，知道跳了会有惊喜；再走一遍也不用重新教 */
  const [taught, setTaught] = useState(false)
  /** 离开这一页时要记住的东西，见 walk-progress */
  const keepRef = useRef<{ found: readonly WalkFind[]; trophy: boolean; stone: 'in' | 'due' | 'out' }>({ found, trophy: false, stone })
  useEffect(() => { keepRef.current = { found, trophy: trophy !== 'none', stone } }, [found, stone, trophy])
  /** 刚跳出来、还在往上飘的那一件 */
  const [popped, setPopped] = useState<{ stop: number; name: WalkFind; id: number } | null>(null)

  const last = stops.length - 1
  const places = useMemo(() => placesOf(stops), [stops])
  const end = places[last] ?? START
  const exitAt = end + EXIT
  const farWidth = Math.round(exitAt * 0.5) + 620
  const things = useMemo(() => scenery(stops, places), [stops, places])
  const seat = useCallback(<T extends { stop: string; who: SpriteName }>(list: readonly T[]) => list.flatMap((item) => {
    const index = stops.findIndex((stop) => stop.id === item.stop)
    return index < 0 ? [] : [{ ...item, ...spriteSize(item.who), at: places[index] }]
  }), [stops, places])
  const family = useMemo(() => seat(FAMILY), [seat])
  const escorts = useMemo(() => seat(ESCORTS), [seat])
  const meets = useMemo(() => seat(MEETS), [seat])
  const gates = useMemo(() => [
    ...stops.flatMap((stop, i) => (hasVoice(stop.id) ? [{ key: stop.id, x: places[i] }] : [])),
    ...meets.flatMap((one) => (hasVoice(one.who) ? [{ key: one.who as string, x: one.at + one.spot - MEET_GAP }] : [])),
  ].sort((a, b) => a.x - b.x), [meets, places, stops])
  const far = useMemo(() => skyline(farWidth), [farWidth])
  const finds = useMemo(() => stops.flatMap((stop) => (isFind(stop.art) ? [stop.art] : [])), [stops])
  const complete = finds.length > 0 && found.length === finds.length

  /** 一句接一句说完。带原声的等声音真的放完，别的给人留够看字的时间。 */
  const tell = useCallback((lines: readonly WalkLine[], after?: () => void) => {
    let live = true
    const timers: number[] = []
    const wait = (ms: number) => new Promise<void>((resolve) => { timers.push(window.setTimeout(resolve, ms)) })
    const next = async (i: number): Promise<void> => {
      const line = lines[i]
      if (!line) { setSaying(null); after?.(); return }
      const words = line.text ? t(line.text) : line.mark ?? ''
      if (words) {
        setSaying({ who: line.who, words, id: ++sayingId.current })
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
      live = false
      timers.forEach((timer) => window.clearTimeout(timer))
      setSaying(null)
      hushWalkVoice()
    }
  }, [t])

  /** 听一处的原声：说完之前站住不动 */
  const listen = useCallback((key: string, lines: readonly WalkLine[] = LINES[key] ?? []) => {
    if (talkingRef.current || !lines.length) return
    talkingRef.current = true
    setTalking(true)
    setAsking(null)
    if (key === STONE_DOCTOR) setStone((now) => (now === 'in' ? 'due' : now))
    walkRef.current.lock(true)
    hushRef.current()
    hushRef.current = tell(lines, () => {
      talkingRef.current = false
      setTalking(false)
      walkRef.current.lock(false)
      walkRef.current.pass(key)
      // 她喊完那一句，再放过关的小曲
      if (stops.find((stop) => stop.id === key)?.art === 'car') playWalkSound('clear')
    })
  }, [stops, tell])
  useEffect(() => () => hushRef.current(), [])

  /** 拉开抽屉，一家人跳进去 */
  const dive = useCallback(() => {
    if (talkingRef.current) return
    talkingRef.current = true
    setTalking(true)
    setAsking(null)
    setDrawer(true)
    hushRef.current()
    playWalkSound('drawer')
    walkRef.current.dive(() => setTripping(true))
  }, [])
  /** 眼前等着点一下的：有原声的人，或者那张书桌 */
  const answer = useCallback((key: string) => { if (key === DESK) dive(); else listen(key) }, [dive, listen])

  useEffect(() => {
    const root = rootRef.current
    const scroller = scrollerRef.current
    const world = worldRef.current
    const cast = castRef.current
    const heard = heardRef.current
    const read = readRef.current
    let readTimer = 0
    let readAt = -1
    let readLeft = 0
    let readSince = 0
    let pushes = 0
    /** 路上还在按往前：别慢慢走了 */
    let hurried = false
    if (!root || !scroller || !world) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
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
    let heldFrom = 0
    let heldAt = 0
    let position = START
    let before = 0
    // 去看了一场录像再回来：接着上次的地方站
    const resume = (kept: WalkProgress | null) => {
      if (!kept) return
      for (const i of kept.read) read.add(i)
      for (const key of kept.heard) heard.add(key)
      x = Math.max(START, Math.min(exitAt, kept.x))
      position = x
      const had = kept.found.filter((name): name is WalkFind => isFind(name as WalkFind))
      keepRef.current = { found: had, trophy: kept.trophy, stone: kept.stone }
      setFound(had)
      setStone(kept.stone)
      setTrophy(kept.trophy ? 'kept' : 'none')
      if (had.length > 0) setTaught(true)
      if (x > START + 1) setStarted(true)
      setAt(places.filter((place) => place <= x + 26).length - 1)
    }
    resume(loadWalkProgress())
    const keep = () => { saveWalkProgress({ x, read: [...read], heard: [...heard], ...keepRef.current, found: [...keepRef.current.found] }) }
    let airborne = false
    let locked = false
    let dives: Animation[] = []
    let diving = 0

    const paint = (key: string, who: SpriteName, next: SpriteFrame) => {
      const node = cast.get(key)
      if (!node || node.dataset.frame === next) return
      const ctx = node.querySelector('canvas')?.getContext('2d')
      if (!ctx) return
      node.dataset.frame = next
      drawSprite(ctx, who, next, OUTLINE)
    }
    /** `m`：他在路上第几格；离她超过 `gap` 才迈步，所以她掉头时会先从他们身边走过去，他们再跟上来 */
    const mates = family.map((mate) => ({ ...mate, m: mate.at + mate.spot, joined: false, moved: false, settling: 0 }))
    const guides = escorts.map((one) => ({ ...one, m: one.at + one.spot, phase: 'before' as 'before' | 'with' | 'after', moved: false }))
    const others = meets.map((one) => ({ ...one, x: one.at + one.spot, shown: false }))
    const pose = () => {
      const step = (offset: number): SpriteFrame => (walking ? `${facing}${STRIDE[(beat + offset) % 4]}` : 'stand')
      paint('nvliu', 'nvliu', airborne ? 'jump' : step(0))
      mates.forEach((mate, i) => { if (mate.joined) paint(mate.who, mate.who, mate.moved ? step(i + 1) : 'stand') })
      guides.forEach((one) => { if (one.phase === 'with') paint(`with:${one.who}`, one.who, one.moved ? step(1) : 'stand') })
    }
    const rest = () => {
      window.clearInterval(walking)
      walking = 0
      pose()
    }
    const stride = () => {
      movedAt = performance.now()
      if (walking) return
      beat = 0
      walking = window.setInterval(() => {
        if (performance.now() - movedAt > 140) { rest(); return }
        beat += 1
        pose()
      }, STRIDE_MS)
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
    const nearestStop = (cells: number) => places.reduce((best, place, i) => (Math.abs(place - cells) < Math.abs(places[best] - cells) ? i : best), 0)
    const snap = (px: number) => Math.round(px * devicePixelRatio) / devicePixelRatio

    /** 站在第几格 ⇄ 路滚了多远 */
    const scrollOf = (cells: number) => {
      let i = 1
      while (i < marks.length - 1 && cells > marks[i][0]) i++
      const [[a, from], [b, to]] = [marks[i - 1], marks[i]]
      return cells * unit - (from + (to - from) * Math.max(0, Math.min(1, (cells - a) / (b - a))))
    }
    const cellsAt = (scrolled: number) => {
      let i = 1
      while (i < marks.length - 1 && scrolled > scrollOf(marks[i][0])) i++
      const [a, b] = [marks[i - 1][0], marks[i][0]]
      const [from, to] = [scrollOf(a), scrollOf(b)]
      return Math.max(START, Math.min(exitAt, a + ((scrolled - from) / (to - from)) * (b - a)))
    }
    const nextGate = () => gates.find((gate) => !heard.has(gate.key))
    /** 眼下最远能走到哪 */
    const unread = () => places.findIndex((_, i) => !read.has(i))
    const limit = () => Math.min(nextGate()?.x ?? exitAt, places[unread()] ?? exitAt)
    /** 路只铺到能走到的地方：手指划到头自然就停 */
    const pave = () => { world.style.width = `${Math.ceil(scrollOf(limit()) + view)}px` }

    /** 天色跟着年代走，月亮陪她走完全程 */
    const stage = root.closest<HTMLElement>('.home-stage')
    const moon = stage?.querySelector<HTMLElement>('.home-moon')
    const shine = () => {
      if (!stage) return
      const passed = places.filter((place) => place <= x + 26).length - 1
      const year = Number(stops[passed]?.date.slice(0, 4) ?? 0)
      const sky = year < 2015 ? 'video' : year < 2024 ? 'douyu' : 'home'
      if (stage.dataset.sky !== sky) stage.dataset.sky = sky
      const way = ((x - START) / (exitAt - START)).toFixed(3)
      if (moon && moon.dataset.way !== way) { moon.dataset.way = way; moon.style.setProperty('--way', way) }
    }

    /** 路滚到哪，人就在哪：全从 scrollLeft 算 */
    const place = () => {
      // 转屏那一瞬间浏览器会先把滚动位置截短，等量好新尺寸再说，不然她会退回去半站
      if (scroller.clientWidth !== view) return
      const scrolled = Math.max(0, Math.min(scrollOf(limit()), scroller.scrollLeft))
      const next = cellsAt(scrolled)
      const delta = next - x
      x = next
      const screen = (cells: number) => cells * unit - scrolled
      const player = cast.get('nvliu')
      if (player) player.style.transform = `translateX(${snap(screen(x))}px)`
      if (farRef.current) farRef.current.style.transform = `translateX(${(-scrolled * 0.4).toFixed(1)}px)`
      if (Math.abs(delta) > 0.02) {
        // 触控板松手时会来回弹几下：往反方向真走出一小段才转身
        lean = Math.sign(lean) === Math.sign(delta) ? lean + delta : delta
        if (Math.abs(lean) > 0.8) facing = lean > 0 ? 'right' : 'left'
        stride()
        setStarted(true)
      }
      const follow = (one: { m: number; moved: boolean }, gap: number, far = Infinity) => {
        const to = Math.min(far, Math.max(x - gap, Math.min(x + gap, one.m)))
        one.moved = Math.abs(to - one.m) > 0.01
        one.m = to
      }
      let behind = 2
      for (const mate of [...mates].reverse()) {
        const node = cast.get(mate.who)
        const waiting = cast.get(`wait:${mate.who}`)
        const gap = 5 + behind + mate.w / 2
        if (node && waiting && !mate.joined && x >= mate.at + mate.join) {
          mate.joined = true
          mate.m = x - gap
          node.style.transition = 'none'
          node.style.transform = `translate(${screen(mate.at + mate.spot)}px, ${-mate.lift * unit}px)`
          void node.offsetWidth
          node.style.visibility = 'visible'
          waiting.style.visibility = 'hidden'
          node.style.transition = still ? 'none' : `transform ${HOP_MS}ms linear`
          playWalkSound('join')
          hop(node, 9)
          mate.settling = window.setTimeout(() => { node.style.transition = 'none' }, still ? 0 : HOP_MS)
        }
        if (!mate.joined) continue
        follow(mate, gap)
        if (node) node.style.transform = `translate(${snap(screen(mate.m))}px, 0px)`
        behind += mate.w - 1
      }
      // 陪走的人：站着时在路上（路动他跟着动），跟着走时在她这一层，两处的位置接得上
      for (const one of guides) {
        const walker = cast.get(`with:${one.who}`)
        const standing = cast.get(one.who)
        if (!walker || !standing) continue
        const show = (phase: typeof one.phase) => {
          one.phase = phase
          walker.style.visibility = phase === 'with' ? 'visible' : 'hidden'
          standing.style.visibility = phase === 'with' ? 'hidden' : 'visible'
          standing.style.transform = `translateX(calc(var(--u) * ${one.m}))`
        }
        if (one.phase === 'before' && x - one.m >= MEET_GAP - 1) show('with')
        if (one.phase !== 'with') continue
        follow(one, MEET_GAP - 1, one.at + one.until)
        walker.style.transform = `translateX(${snap(screen(one.m))}px)`
        if (one.m >= one.at + one.until) show('after')
      }
      for (const one of others) {
        if (one.shown || x < one.at + one.appear) continue
        one.shown = true
        const node = cast.get(one.who)
        if (node) node.style.visibility = 'visible'
        hop(node, 6)
      }
      if (!walking) pose()

      const nearest = nearestStop(x)
      const reached = x < FIRST - 26 ? -1 : Math.abs(x - places[nearest]) < 26 ? nearest : null
      if (reached !== null) setAt(reached)
      shine()
      setScene((reached !== null ? stops[reached]?.id : null) ?? null)
      const gate = nextGate()
      setAsking(locked ? null : gate ? (Math.abs(x - gate.x) < 1.5 ? gate.key : null) : x > exitAt - 1.5 ? DESK : null)
      const fresh = unread()
      if (readAt >= 0 && Math.abs(x - places[readAt]) > 26) {
        // 没读完就往回走了：下次来再从头读
        window.clearTimeout(readTimer)
        readAt = -1
        setReading(null)
      } else if (readAt < 0 && fresh >= 0 && Math.abs(x - places[fresh]) < 1.5) {
        readAt = fresh
        readLeft = readMs(stops[fresh])
        readSince = performance.now()
        pushes = 0
        hurried = false
        setReading(readLeft)
        readTimer = window.setTimeout(finishReading, readLeft)
      }
      if (x > end + 40) void openDrawer()
    }
    const finishReading = () => {
      window.clearTimeout(readTimer)
      if (readAt < 0) return
      read.add(readAt)
      readAt = -1
      setReading(null)
      pave()
      place()
    }
    const pushOn = () => {
      const now = performance.now()
      readLeft -= (now - readSince) * (READ_RATES[pushes - 1] ?? 1)
      readSince = now
      const rate = READ_RATES[pushes]
      pushes++
      if (!rate) {
        finishReading()
        toX(nextStop(1, x))
        return
      }
      window.clearTimeout(readTimer)
      readTimer = window.setTimeout(finishReading, Math.max(0, readLeft) / rate)
      // 按钮底下那条进度跟着一起快
      root.querySelector('[data-act="next"]')?.getAnimations({ subtree: true }).forEach((bar) => bar.updatePlaybackRate(rate))
    }
    const measure = () => {
      unit = parseFloat(getComputedStyle(root).getPropertyValue('--u')) || 4
      view = scroller.clientWidth
      // 窄屏上她一直靠左站，把右边留给前面的东西；最后一段挪到正中，跟着的人和前面的书桌才都在画面里
      const late = view - unit * 66 - Math.min(unit * 76, window.innerWidth * 0.24)
      const centre = Math.max(late, view * 0.5)
      marks = [[START, START * unit], [end, late], [exitAt, centre]]
      const here = x
      pave()
      // 转屏、改窗口大小以后还站在原来那一格
      if (Math.abs(scroller.scrollLeft - scrollOf(here)) > 1) scroller.scrollLeft = scrollOf(here)
      place()
    }
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - before) / 1000)
      before = now
      // 前头还有没读过的站，就慢慢走过去；别的路都走过了
      const fresh = places[unread()] ?? exitAt
      const passed = places[unread() - 1] ?? (unread() < 0 ? end : START)
      const paceTo = (direction: number) => (direction > 0 && position >= passed && position < fresh && !hurried ? PACE : BACK_PACE)
      if (held) {
        const next = position + held * paceTo(held) * dt
        // 按着不放，到了等着点一下的人跟前也会停
        const wall = limit()
        position = held > 0 && next >= wall ? wall : next
        if (position === wall) held = 0
      }
      else if (goal !== null) {
        const gap = goal - position
        const pace = paceTo(gap)
        // 走过的路上，要去的地方很远就小跑
        const speed = pace === PACE ? pace : Math.max(pace, Math.abs(gap) * 1.8)
        position = Math.abs(gap) <= speed * dt ? goal : position + Math.sign(gap) * speed * dt
        if (position === goal) { goal = null; aim = null }
      }
      position = Math.max(START, Math.min(limit(), position))
      scroller.scrollLeft = scrollOf(position)
      // 同一帧里把人也摆好；等 scroll 事件就晚了一帧，看着会抖
      place()
      frame = held || goal !== null ? requestAnimationFrame(step) : 0
    }
    const start = () => {
      if (frame) return
      position = x
      before = performance.now()
      frame = requestAnimationFrame(step)
    }
    const stop = () => {
      goal = null
      aim = null
      held = 0
      if (frame) cancelAnimationFrame(frame)
      frame = 0
    }
    /** 还想往前，但走不动：有人等着点一下就让他跳一跳；字还没读完就加快 */
    const nudge = () => {
      const gate = nextGate()
      const who = LINES[gate?.key ?? '']?.find((line) => line.voice)?.who
      if (who && (readAt < 0 || Math.abs((gate?.x ?? 0) - x) < 1.5)) hopWho(who)
      if (readAt >= 0) pushOn()
    }
    const hopWho = (who: SpriteName) => { hop(cast.get(who), 8); hop(cast.get(`with:${who}`), 8) }
    const toX = (cells: number) => {
      if (locked) return
      const to = Math.max(START, Math.min(limit(), cells))
      if (cells > to && Math.abs(to - x) < 1.5) { nudge(); return }
      if (still) { scroller.scrollLeft = scrollOf(to); return }
      if (goal === to && cells > to) hurried = true
      held = 0
      goal = to
      aim = to
      start()
    }
    /** 从某一格往前（后）数，下一站在哪 */
    const nextStop = (direction: -1 | 1, from: number) => {
      // 往前走会在半路的人跟前停一下，往回走不停
      const all = [START, ...places, ...(direction > 0 ? others.map((one) => one.x - MEET_GAP) : []), exitAt].sort((a, b) => a - b)
      const ahead = all.filter((place) => (place - from) * direction > 2)
      return (direction > 0 ? ahead[0] : ahead.at(-1)) ?? (direction > 0 ? exitAt : START)
    }
    walkRef.current = {
      toX,
      to: (index) => toX(places[Math.min(last, index)] ?? START),
      step: (direction) => toX(nextStop(direction, aim !== null && (aim - x) * direction > 0 ? aim : x)),
      moving: () => performance.now() - movedAt < 90,
      // 轻点一下走一站；按住一直走，松手时没站在哪一站跟前，就走到下一站再停
      hold: (direction) => {
        if (direction === held || locked) return
        if (direction) {
          if (direction > 0 && limit() - x < 1.5) { nudge(); return }
          heldFrom = aim !== null && (aim - x) * direction > 0 ? aim : x
          if (still) { toX(nextStop(direction, x)); return }
          if (direction > 0 && goal !== null) hurried = true
          heldAt = performance.now()
          held = direction
          goal = null
          aim = null
          start()
          return
        }
        const was = held
        held = 0
        if (!was) return
        const tapped = performance.now() - heldAt < 260
        const beside = Math.abs(x - places[nearestStop(x)]) < 14
        if (tapped || !beside) toX(nextStop(was, tapped ? heldFrom : x))
      },
      stop,
      jump: () => {
        if (airborne) return
        setStarted(true)
        playWalkSound('jump')
        const flight = hop(cast.get('nvliu'), 15)
        mates.forEach((mate, i) => { if (mate.joined) hop(cast.get(mate.who), 8, 90 + i * 70) })
        if (!flight) { landedRef.current(); return }
        airborne = true
        pose()
        flight.onfinish = () => { airborne = false; pose(); landedRef.current() }
        flight.oncancel = () => { airborne = false }
      },
      hopOne: hopWho,
      lock: (on) => {
        if (on) stop()
        locked = on
        scroller.style.overflowX = on ? 'hidden' : ''
        if (!on) place()
      },
      pass: (key) => {
        heard.add(key)
        pave()
        place()
      },
      dive: (done) => {
        stop()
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
          window.setTimeout(() => {
            if (!dives.includes(flight)) return
            node.dataset.diving = ''
            paint(one.who, one.who, 'jump')
            playWalkSound('jump')
          }, 460 + i * 300)
        })
        diving = window.setTimeout(done, 460 + order.length * 300 + 480)
      },
      leave: (again) => {
        locked = false
        scroller.style.overflowX = ''
        window.clearTimeout(diving)
        dives.forEach((flight) => flight.cancel())
        dives = []
        for (const node of cast.values()) delete node.dataset.diving
        if (again) {
          heard.clear()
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
            if (standing) { standing.style.visibility = 'visible'; standing.style.transform = `translateX(calc(var(--u) * ${one.m}))` }
          }
          for (const one of others) {
            one.shown = false
            const node = cast.get(one.who)
            if (node) node.style.visibility = 'hidden'
          }
          facing = 'right'
        }
        pave()
        x = again ? START : exitAt
        scroller.scrollLeft = scrollOf(x)
        place()
        rest()
      },
    }

    for (const [key, node] of cast) {
      delete node.dataset.frame
      paint(key, node.dataset.who as SpriteName, 'stand')
    }
    measure()
    scroller.addEventListener('scroll', place, { passive: true })
    scroller.addEventListener('wheel', stop, { passive: true })
    scroller.addEventListener('touchstart', stop, { passive: true })
    const observer = new ResizeObserver(measure)
    observer.observe(scroller)
    window.addEventListener('pagehide', keep)
    for (const kind of WARM_ON) window.addEventListener(kind, warmWalkSound, { once: true, passive: true })
    const warming = window.setTimeout(warmWalkSound, 1200)
    const blink = still ? 0 : window.setInterval(() => {
      if (document.hidden || walking || airborne) return
      paint('nvliu', 'nvliu', 'blink')
      window.setTimeout(() => { if (!walking && !airborne) pose() }, 140)
    }, 3400)
    return () => {
      keep()
      window.removeEventListener('pagehide', keep)
      for (const kind of WARM_ON) window.removeEventListener(kind, warmWalkSound)
      window.clearTimeout(warming)
      stop()
      window.clearTimeout(diving)
      window.clearTimeout(readTimer)
      dives = []
      window.clearInterval(walking)
      window.clearInterval(blink)
      for (const mate of mates) window.clearTimeout(mate.settling)
      observer.disconnect()
      scroller.removeEventListener('scroll', place)
      scroller.removeEventListener('wheel', stop)
      scroller.removeEventListener('touchstart', stop)
    }
  }, [end, escorts, exitAt, family, gates, last, meets, places, stops])

  // 出发了才去取那几句原声。
  useEffect(() => { if (started) loadWalkVoices(VOICE_FILES) }, [started])

  // 走到一站站定了，那里的人才开口；路过不说。有原声的要等人点，见 listen。
  useEffect(() => {
    const lines = LINES[scene ?? '']
    if (!scene || !lines || hasVoice(scene)) return
    let timer = 0
    let hush = () => {}
    const open = () => {
      if (walkRef.current.moving()) timer = window.setTimeout(open, 60)
      else hush = tell(lines)
    }
    timer = window.setTimeout(open, 120)
    return () => { window.clearTimeout(timer); hush() }
  }, [scene, tell])

  // 落地那一下：旁边的东西抖一抖，第一次还会跳出一样小东西。
  useEffect(() => {
    landedRef.current = () => {
      const stop = stops[at]
      if (!stop || !isFind(stop.art)) { playWalkSound('land'); return }
      const name = stop.art
      const thing = scrollerRef.current?.querySelector<HTMLElement>(`[data-stop="${at}"] svg`)
      thing?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.06, 0.92)' }, { transform: 'scale(0.98, 1.04)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'steps(6)' })
      if (stop.id === STONE_STOP) {
        if (stone === 'in') { playWalkSound('land'); return }
        walkRef.current.hopOne('zhuangGrey')
        if (shaken + 1 < STONE_JUMPS) { setShaken(shaken + 1); playWalkSound('land'); return }
        setShaken(0)
        setStone('out')
      }
      setPopped({ stop: at, name, id: performance.now() })
      setFound((list) => (list.includes(name) ? list : [...list, name]))
      setTaught(true)
      playWalkSound('coin')
    }
  }, [at, shaken, stone, stops])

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
    const down = (event: KeyboardEvent) => {
      const direction = keys[event.key]
      const jump = event.key === ' ' || event.key === 'ArrowUp'
      const root = rootRef.current
      if ((!direction && !jump) || !root || event.altKey || event.metaKey || event.ctrlKey) return
      if (document.querySelector('dialog[open]')) return
      const target = event.target
      const inside = target instanceof Node && root.contains(target)
      if (!inside && target instanceof HTMLElement && target !== document.body) return
      // 用 Tab 停在按钮上的人，空格是在按那个按钮
      if (event.key === ' ' && target instanceof HTMLElement && target.closest('button, a')) return
      if (root.getBoundingClientRect().bottom < window.innerHeight * 0.45) return
      // 页面已经往下滑过一点时，↑ 还是用来滑回去的
      if (event.key === 'ArrowUp' && window.scrollY > 8) return
      event.preventDefault()
      // 走起来以后，外面那圈「选中了这条路」的框就不用留着了
      if (inside) root.dataset.playing = ''
      // 按着不放时系统会一直重发，只认第一下：不然在人跟前停不住
      if (event.repeat) return
      const asked = askingRef.current
      if (event.key === ' ' && asked) answer(asked)
      else if (jump) walkRef.current.jump()
      else walkRef.current.hold(direction)
    }
    const up = (event: KeyboardEvent) => { if (keys[event.key]) walkRef.current.hold(0) }
    const blur = () => walkRef.current.hold(0)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  }, [answer])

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
    const dx = event.clientX - drag.x
    if (Math.abs(dx) > 5) drag.moved = true
    if (drag.moved) event.currentTarget.scrollLeft = drag.left - dx
  }, [])
  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    const moved = dragRef.current?.moved
    dragRef.current = null
    if (moved || talking) return
    const thing = (event.target as HTMLElement).closest<HTMLElement>('[data-stop]')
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
    // 等着点的人：点他、点他头顶的「点我」、点他旁边那件东西都算
    const asked = asking && LINES[asking]?.find((line) => line.voice)?.who
    // 点到谁谁有反应：她跳一下，别人把自己的话再说一遍
    for (const [key, node] of castRef.current) {
      const who = node.dataset.who as SpriteName
      const box = node.getBoundingClientRect()
      const [side, above] = who === asked ? [18, 64] : [0, 0]
      if (getComputedStyle(node).visibility === 'hidden' || event.clientX < box.left - side || event.clientX > box.right + side || event.clientY < box.top - above || event.clientY > box.bottom + side) continue
      if (asking && who === asked) { listen(asking); return }
      if (key === 'nvliu') { walkRef.current.jump(); return }
      const from = Object.keys(LINES).find((name) => LINES[name].some((line) => line.who === who))
      const gate = gates.find((one) => one.key === from && !heardRef.current.has(one.key))
      // 还没走到他跟前：先走过去
      if (gate) { walkRef.current.toX(gate.x); return }
      walkRef.current.hopOne(who)
      // 有好几句的，点一下说一句，轮着来
      const lines = from ? LINES[from].filter((line) => line.who === who) : []
      const told = toldRef.current[who] ?? 0
      toldRef.current[who] = told + 1
      const line = lines[told % lines.length]
      if (from && line?.voice) listen(from, [line])
      else if (line) { hushRef.current(); hushRef.current = tell([line]) }
      return
    }
    if (thing) {
      if (asking && stops[Number(thing.dataset.stop)]?.id === asking) listen(asking)
      else walkRef.current.to(Number(thing.dataset.stop))
      return
    }
    const unit = parseFloat(getComputedStyle(event.currentTarget).getPropertyValue('--u')) || 4
    walkRef.current.toX((event.currentTarget.scrollLeft + event.clientX - event.currentTarget.getBoundingClientRect().left) / unit)
  }
  /** 鼠标点完按钮就放开焦点，不然接着按空格会再按一次这个按钮，而不是跳。 */
  const press = (event: MouseEvent<HTMLButtonElement>) => {
    const button = event.currentTarget
    if (event.detail > 0) button.blur()
    // 有人等着点一下时，「跳」和空格一样，也算点他：手机上不用伸手去够人
    if (button.dataset.act === 'jump') { if (asking && !talking) answer(asking); else walkRef.current.jump() }
    else if (talking) return
    else if (asking && button.dataset.act === 'next') answer(asking)
    else walkRef.current.step(button.dataset.act === 'next' ? 1 : -1)
  }

  const stop = at >= 0 ? stops[at] : null
  /** 大夫说完了，等着她跳三下 */
  const shaking = stone === 'due' && !talking && !asking && stop?.id === STONE_STOP
  /** 她头顶那块提示：跳一跳会掉东西。只在头一回说，跳过一次就知道了，后面留给人自己去发现 */
  const hidden = stop && scene === stop.id && !asking && !talking && stop.id !== STONE_STOP && isFind(stop.art) && !found.includes(stop.art)
  const hint = shaking ? 'home-walk-shake' : hidden && !taught ? 'home-walk-hop-first' : null
  /** 等着点一下的是谁 */
  const asker = asking ? LINES[asking]?.find((line) => line.voice)?.who : null
  /** `lift`：坐在高处的人，名字还是写在地上 */
  const person = (key: string, who: SpriteName, className: string, style?: CSSProperties, lift = 0) => {
    const size = spriteSize(who)
    const name = NAMES[who]
    return (
      <div
        key={key}
        ref={(node) => { if (node) castRef.current.set(key, node); else castRef.current.delete(key) }}
        data-who={who}
        aria-hidden
        className={`walk__person ${className}`}
        style={{ width: `calc(var(--u) * ${size.w})`, height: `calc(var(--u) * ${size.h})`, marginLeft: `calc(var(--u) * ${-size.w / 2})`, ...style }}
      >
        <div className="walk__body">
          <canvas width={size.w} height={size.h} className="block h-full w-full [image-rendering:pixelated]" />
          {!key.startsWith('wait:') && <Bubble saying={saying} who={who} />}
          {asker === who && !key.startsWith('wait:') && <span className="walk__tap"><b>{t('home-walk-tap')}</b><kbd>{t('home-walk-key-space')}</kbd></span>}
          {hint && who === 'nvliu' && !saying && (
            <span className="walk__tap walk__shake">
              <b>{t(hint)}</b>
              {shaking && shaken > 0 && <span className="walk__shake-count">{Array.from({ length: STONE_JUMPS }, (_, i) => <i key={i} data-on={i < shaken || undefined} />)}</span>}
            </span>
          )}
          {/* 结石是从壮壮身上掉出来的，不是从诊室里 */}
          {who === 'zhuangGrey' && popped?.name === 'clinic' && <span key={popped.id} className="walk__pop"><WalkFindIcon name={popped.name} size="calc(var(--u) * 9)" /></span>}
        </div>
        <span className="walk__name" style={lift ? { marginTop: `calc(var(--u) * ${lift})` } : undefined}>{who === 'nvliu' ? streamerName : name ? t(name) : null}</span>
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
    <div ref={rootRef} className="home-play">
      <div className="walk">
        <svg ref={farRef} aria-hidden shapeRendering="crispEdges" className="walk__far" viewBox={`0 0 ${farWidth} 60`} style={{ width: `calc(var(--u) * ${farWidth})`, height: 'calc(var(--u) * 60)' }}>
          <path d={far} fill="currentColor" />
        </svg>
        <div aria-hidden className="walk__sky">
          {complete && Array.from({ length: 9 }, (_, i) => <i key={i} className="walk__firework" style={{ left: `${8 + ((i * 37) % 86)}%`, top: `${6 + ((i * 23) % 40)}%`, animationDelay: `${(i * 0.37) % 1.8}s`, color: findColor('yrpbgo'[i % 6]) }} />)}
        </div>
        <div
          ref={scrollerRef}
          className="walk__scroller"
          tabIndex={0}
          role="group"
          aria-label="从 2010 年走到现在的一条路。左右方向键走动，空格跳，路上每一件东西是一段回忆。"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onClick={onClick}
        >
          <div ref={worldRef} className="walk__world" style={{ width: `calc(var(--u) * ${end})` }}>
            <div className="walk__ground" />
            {things.map((thing, i) => <PixelArt key={i} name={thing.art} className="walk__thing" style={{ left: `calc(var(--u) * ${thing.x})` }} />)}
            {stops.flatMap((item, i) => (ROADSIDE[item.id] ?? []).flatMap((thing) => (thing.signs ?? []).map((sign) => (
              <span key={sign.text} aria-hidden className="walk__sign walk__sign--roof" style={{ left: `calc(var(--u) * ${places[i] + thing.spot + sign.dx})`, bottom: `calc(var(--u) * ${10 + WALK_ART[thing.art].h - sign.dy - 12})`, color: sign.color }}>{t(sign.text)}</span>
            ))))}
            {stops.flatMap((item, i) => (SLIMES[item.id] ? [{ ...SLIMES[item.id], x: places[i] + SLIMES[item.id].spot }] : [])).map((slime) => (
              <span key={slime.x} data-slime className="walk__thing px-pick" style={{ left: `calc(var(--u) * ${slime.x})` }}><PixelArt name={slime.art} /></span>
            ))}
            <span data-desk className="walk__thing px-pick" style={{ left: `calc(var(--u) * ${exitAt + DESK_AT})` }}>
              <PixelArt name={drawer ? 'timeDeskOpen' : 'timeDesk'} />
              {asking === DESK && <span className="walk__tap"><b>{t('home-walk-tap')}</b><kbd>{t('home-walk-key-space')}</kbd></span>}
            </span>
            <PixelArt name="sign" className="walk__thing" style={{ left: `calc(var(--u) * ${START + 14})` }} />
            {/* 排在摆设前面：没跟上来之前，朵朵要坐在婴儿车里、只露出个头 */}
            {family.map((mate) => person(`wait:${mate.who}`, mate.who, '', { transform: `translate(calc(var(--u) * ${mate.at + mate.spot}), calc(var(--u) * ${-mate.lift}))` }, mate.lift))}
            {stops.map((item, i) => (
              <button
                key={item.id}
                type="button"
                data-stop={i}
                tabIndex={-1}
                aria-label={`${item.date} ${item.title}`}
                className={`walk__thing px-pick ${i === at ? 'walk__thing--here' : ''}`}
                style={{ left: `calc(var(--u) * ${places[i] + 10})` }}
              >
                <PixelArt name={item.art} />
                <Sign art={item.art} words={t} />
                {popped?.stop === i && popped.name !== 'clinic' && <span key={popped.id} className="walk__pop"><WalkFindIcon name={popped.name} size="calc(var(--u) * 9)" /></span>}
              </button>
            ))}
            {escorts.map((one) => person(one.who, one.who, '', { transform: `translateX(calc(var(--u) * ${one.at + one.spot}))` }))}
            {meets.map((one) => person(one.who, one.who, '', { transform: `translateX(calc(var(--u) * ${one.at + one.spot}))`, visibility: 'hidden' }))}
            {/* 画在背景里的壮壮：第一次来过生日的那晚 */}
            {stops.flatMap((item, i) => (item.art === 'birthday' ? [places[i] + 48] : [])).map((x) => (
              <span key={x} aria-hidden className="walk__name walk__name--ground" style={{ left: `calc(var(--u) * ${x})` }}>{t('home-walk-name-zhuang')}</span>
            ))}
            {stops.map((item, i) => {
              const year = item.date.slice(0, 4)
              if (stops[i - 1]?.date.startsWith(year)) return null
              return <span key={item.id} aria-hidden className="walk__year" style={{ left: `calc(var(--u) * ${places[i] + 10})`, color: i === at ? item.color : 'rgb(var(--c-muted))' }}>{year}</span>
            })}
            {endLabel && <span aria-hidden className="walk__year text-muted" style={{ left: `calc(var(--u) * ${end + 124})` }}>{endLabel}</span>}
          </div>
        </div>
        <div className="walk__cast">
          {family.map((mate) => person(mate.who, mate.who, 'walk__person--mate', { visibility: 'hidden' }))}
          {escorts.map((one) => person(`with:${one.who}`, one.who, 'walk__person--mate', { visibility: 'hidden' }))}
          {person('nvliu', 'nvliu', 'walk__person--you', { transform: `translateX(calc(var(--u) * ${START}))` })}
        </div>
        {/* 出发前告诉人怎么玩；动了就收起来 */}
        {!started && (
          <div className="walk__help">
            <p className="walk__help-keys"><kbd>←</kbd><kbd>→</kbd><span>{t('home-walk-key-move')}</span><kbd>{t('home-walk-key-space')}</kbd><span>{t('home-walk-jump')}</span></p>
            <p className="walk__help-keys walk__help-blink">{t('home-walk-start')}</p>
            <p className="walk__help-touch">{t('home-walk-touch')}</p>
            <p className="walk__help-touch walk__help-blink">{t('home-walk-touch-start')}</p>
          </div>
        )}
        {started && (
          <div aria-hidden className="walk__bag">
            {finds.map((name) => <span key={name} data-got={found.includes(name)}><WalkFindIcon name={name} size="16px" /></span>)}
          </div>
        )}
        {trophy === 'kept' && <button type="button" className="walk__cup" aria-label={t('home-walk-trophy-kind')} onClick={() => setTrophy('given')}><WalkCup /></button>}
      </div>

      <div className="home-dock">
        <div className="home-content-container px-page pb-5 pt-1.5 lg:pb-7">
          <div className="walk-card px-window grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-3 p-3 sm:gap-x-6 sm:p-4 lg:relative">
            <div className={`shrink-0 overflow-hidden ${stop?.cover ? 'aspect-square w-[5.25rem] bg-base sm:aspect-video sm:h-[8.25rem] sm:w-auto lg:h-[9.25rem]' : 'aspect-square w-[5.25rem] bg-white sm:w-[8.25rem] lg:w-[9.25rem]'}`}>
              {stop?.cover
                // eslint-disable-next-line @next/next/no-img-element
                ? <img key={stop.cover} src={stop.cover} alt="" decoding="async" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                : portrait}
            </div>
            <div className={`min-w-0 overflow-hidden sm:h-[8.25rem] lg:h-[9.25rem] ${stop ? 'max-sm:min-h-[5.25rem]' : 'max-sm:min-h-[9.9375rem]'}`} aria-live="polite">
              {stop ? (
                <>
                  <p className="flex flex-wrap items-baseline gap-x-3 font-sign text-[1.125rem] leading-snug" style={{ color: stop.color }}>
                    <span>{stop.date}</span>
                    {stop.kicker && <span className="text-muted max-sm:hidden">{stop.kicker}</span>}
                  </p>
                  <p className="mt-0.5 truncate text-h3 font-medium text-ink max-sm:whitespace-normal">{stop.title}</p>
                  {/* 手机上链接跟着标题走：左下角留给音乐盒 */}
                  {open(stop, '-ml-1 -mb-3 sm:hidden')}
                  {stop.body && <p className="mt-0.5 line-clamp-3 text-control leading-relaxed [text-wrap:wrap] lg:line-clamp-2 text-ink/85 max-sm:hidden"><Typed key={stop.id} text={stop.body} /></p>}
                </>
              ) : intro}
            </div>
            {/* 手机上正文放在图下面，占满整行；高度固定，走路时按钮不会上下跳（开场白自己占满这两块的高度） */}
            {stop && <p aria-hidden className="col-span-2 line-clamp-3 h-[4.5em] text-control text-ink/85 sm:hidden">{stop.body}</p>}
            {/* 宽屏上按钮贴着右下角，不另占一列：正文要能一直写到框边 */}
            <div className="walk-card__keys col-span-2 flex items-center justify-end gap-2 lg:absolute lg:bottom-4 lg:right-4">
              {stop && open(stop, 'mr-auto max-sm:hidden lg:mr-3')}
              {/* 手机上录音机就坐在这儿（BgmPlayer 量它的位置），不压到下面的订阅 */}
              <span aria-hidden className="h-7 min-w-0 flex-1 self-end sm:hidden" />
              <button type="button" className="px-btn px-btn--quiet w-11 px-0 disabled:opacity-40 max-[359px]:hidden" disabled={at < 0 || talking} aria-label={t('home-walk-prev')} data-act="prev" onClick={press}>◀</button>
              <button type="button" className={`px-btn px-3 ${hint ? '' : 'px-btn--quiet'}`} data-act="jump" onClick={press}>{t('home-walk-jump')}</button>
              <button type="button" className="px-btn walk__next aria-disabled:opacity-40" aria-disabled={talking} data-reading={reading !== null && !asking ? '' : undefined} style={{ '--read': `${reading ?? 0}ms` } as CSSProperties} data-act="next" onClick={press}>{asking === DESK || drawer ? t('home-walk-drawer') : asking ? `${t('home-walk-listen')} ♪` : `${t('home-walk-next')} ▶`}</button>
            </div>
          </div>
        </div>
      </div>

      {trophy === 'given' && <WalkTrophy onKeep={() => setTrophy('kept')} />}
      {tripping && (
        <WalkTimeMachine
          stops={trip}
          onLeave={(again) => {
            setTripping(false)
            setDrawer(false)
            setTalking(false)
            talkingRef.current = false
            if (again) { setFound([]); setTrophy('none'); setStone('in'); setShaken(0); setAt(-1); setStarted(false); toldRef.current = {} }
            walkRef.current.leave(again)
          }}
        />
      )}
    </div>
  )
}

/** 一站的招牌：一块钉在杆子上的木牌，或者直接写在那件东西身上。 */
function Sign({ art, words }: { art: WalkArtName; words: (id: string) => string }) {
  const sign = SIGNS[art]
  if (!sign) return null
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
