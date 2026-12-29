import { eraColors } from '@/config/site'
import { spriteCells, spriteSize, type SpriteFrame, type SpriteName } from './pixel-art'
import { CLOCK_FACE, DRAWER, GATE_ART, TUNNEL_ART } from './tunnel-art'
import { CAST, CAST_TRICKS, castArt } from './tunnel-cast'
import { CLIP_COLS, CLIP_FPS, CLIP_H, CLIP_W, TRIP_CLIPS, clipSrc } from './trip-clips'
import { markEgg } from './egg-book'
import { TRIP_SCENES, type TripScene } from './trip-scenes'
import type { Rect } from './walk-art'
import { OUTFIT_H, OUTFIT_W, outfitRects, type Outfit } from './walk-outfits'
import { PAL_OVER_HELMET, PAL_PARTS } from './walk-pal'
import { slimeKing, slimeSmall, type SlimeColor } from './walk-slimes'
import { HELMET, HELMET_DROP, HELMET_FIT, HELMET_SMALL, HELMET_SMALL_DROP } from './zakum-art'
import { AURA_TIME, auraSize, auraSpots, GLOW, RINGS, SEALS } from './zakum-aura'
import type { Wearer } from './zakum-field'

/**
 * 时光隧道：一圈一圈的平色块往外推，一家人坐在抽屉里往前飞。画面全由 `pos`（飞到哪了）算出来，
 * 所以往回倒的时候，钟倒着转、衣服换回来，都不用另写。
 *
 * 轻点一下飞到下一段回忆，按住一直飞，松手停在最近的那一段。
 */
export type TripStop = {
  id: string
  date: string | null
  color: string
  title: string
  body: string | null
  /** 屏幕上的字幕，什么时候出现写在 trip-clips.ts */
  say?: readonly string[]
}

/** 坐在抽屉里的人，从左到右 */
const RIDERS: readonly { who: SpriteName; x: number; y: number }[] = [
  { who: 'paopao', x: 2, y: -8 },
  { who: 'duoduo', x: 16, y: -4 },
  { who: 'nvliu', x: 26, y: -8 },
  { who: 'xiaowo', x: 41, y: -5 },
  { who: 'zhuang', x: 57, y: -8 },
]
/** 捡到的史莱姆坐哪：抽屉边上、大家头顶上。`front` 是趴在面板前头的 */
const SEATS: readonly { x: number; y: number; front?: boolean }[] = [
  { x: 58, y: -16 }, { x: 3, y: -16 }, { x: 15, y: -12 }, { x: 60, y: -4, front: true }, { x: 5, y: -4, front: true }, { x: 27, y: -17 }, { x: 43, y: -3, front: true }, { x: 19, y: -3, front: true },
]

/** 从现在往小时候飞：快到哪一段回忆时，先飞过什么。编辑判断：大致按那几年在玩的东西排 */
const OUTFITS: Record<string, Outfit | null> = {
  'geometry-dash-2017': 'block', 'getting-over-it': 'armor', 'anniversary-2018-gala': 'axe', 'spring-dance-2019': 'farmer', 'jump-king': 'bean', 'kuanian-2020': 'kungfu', 'number-723': 'blade',
}
const GATES: Record<string, keyof typeof GATE_ART> = { postpartum: 'note', 'anniversary-2023-eight-years': 'fish', 'binge-game': 'pants' }
const SLIMES: Record<string, SlimeColor> = {
  'maplestory-memory': 'blue', 'binge-game': 'green', 'geometry-dash-2017': 'lemon', 'birthday-2017-dazhou-song': 'coral', 'anniversary-2018-gala': 'silver', 'kuanian-2020': 'lilac', 'black-myth-era': 'coral', postpartum: 'blue',
}
const KING_BEFORE = 'split-fiction-2025'

const GAP = 11
/** 停下来看一段回忆时，离它多远 */
const FOCUS = 3.4
/** 飞过她身边的东西（衣服）离多近算穿上了 */
const TOUCH = 2.1
/** 狂冲的时候一秒飞多远（平时最快 10） */
const RUSH = 42
const RING = 1.6
const FAR = 40
const ENTER_MS = 1300

const CREAM = '#fff6e6'
const INK = '#241d33'
const NIGHT = '#10183a'
/** 每个时期一种颜色，由近到远越来越亮；全是平色 */
const PALETTES = {
  video: [['#2b1d56', '#352466'], ['#432c7e', '#503594'], ['#6242ad', '#7350c0'], ['#8a68d2', '#a181e2']],
  live: [['#1c2560', '#232d70'], ['#2b3788', '#3341a0'], ['#3f50b8', '#4c60cc'], ['#6379dc', '#7b92ea']],
  douyin: [['#45204e', '#54275c'], ['#6b3070', '#7f3a80'], ['#984891', '#b0569f'], ['#cb6cae', '#de86bc']],
} as const
const SPARKS = [CREAM, eraColors.video, eraColors.live, eraColors.douyin] as const

const noise = (n: number) => {
  const value = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return value - Math.floor(value)
}

type Sprite = HTMLCanvasElement
function sprite(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void): Sprite {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (ctx) paint(ctx)
  return canvas
}
function fill(ctx: CanvasRenderingContext2D, rects: readonly Rect[], dx = 0, dy = 0) {
  for (const [x, y, w, h, color] of rects) {
    ctx.fillStyle = color
    ctx.fillRect(x + dx, y + dy, w, h)
  }
}
function disc(ctx: CanvasRenderingContext2D, size: number, r: number, color: string) {
  ctx.fillStyle = color
  for (let y = 0; y < size; y++) {
    const half = Math.sqrt(Math.max(0, r * r - (y + 0.5 - size / 2) ** 2))
    if (half >= 0.5) ctx.fillRect(Math.round(size / 2 - half), y, Math.round(half) * 2, 1)
  }
}
/** 一颗回忆泡泡：深色圆底，一圈这个时期的颜色 */
const bubble = (size: number, w: number, h: number, rects: readonly Rect[], ring: string) => sprite(size, size, (ctx) => {
  disc(ctx, size, size / 2 - 1.5, NIGHT)
  // 画只留在圆里面，圈再垫到最底下
  ctx.globalCompositeOperation = 'source-atop'
  fill(ctx, rects, Math.round((size - w) / 2), Math.round((size - h) / 2))
  ctx.globalCompositeOperation = 'destination-over'
  disc(ctx, size, size / 2, ring)
})
/** 像素字在小画布上写，再把边缘的半透明去掉，放大以后才是方方正正的 */
const lettering = (words: string, width: number, color: string) => sprite(width, 14, (pen) => {
  pen.font = '12px "Nvliu Pixel", sans-serif'
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  pen.fillStyle = color
  pen.fillText(words, Math.floor(width / 2), 7)
  const image = pen.getImageData(0, 0, width, 14)
  for (let i = 3; i < image.data.length; i += 4) image.data[i] = image.data[i] > 110 ? 255 : 0
  pen.putImageData(image, 0, 0)
})
/** 屏幕下沿的一句字幕：奶白字，四周一圈深色；空格处换行 */
const LINE = 14
const subtitle = (words: string) => {
  const lines = words.trim().split(/\s+/)
  return sprite(CLIP_W, lines.length * LINE + 2, (ctx) => lines.forEach((line, i) => {
    const edge = lettering(line, CLIP_W, INK)
    for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) ctx.drawImage(edge, x, y + 1 + i * LINE)
    ctx.drawImage(lettering(line, CLIP_W, CREAM), 0, 1 + i * LINE)
  }))
}
/** 挂着的台标：木牌、图、下面一行字 */
const board = (art: { w: number; h: number; rects: readonly Rect[] }, words: string) => sprite(48, 50, (ctx) => {
  fill(ctx, [[8, 0, 2, 6, '#7a5230'], [38, 0, 2, 6, '#7a5230'], [0, 5, 48, 45, eraColors.video], [1, 6, 46, 43, NIGHT]])
  fill(ctx, art.rects, Math.round((48 - art.w) / 2), 8)
  ctx.drawImage(lettering(words, 46, CREAM), 1, 35)
})

/** 放画面的屏幕：外面一圈这个时期的颜色，四角缺一块 */
const EDGE = 4
const screenFrame = (ring: string) => sprite(CLIP_W + EDGE * 2, CLIP_H + EDGE * 2, (ctx) => {
  const [W, H] = [CLIP_W + EDGE * 2, CLIP_H + EDGE * 2]
  fill(ctx, [[2, 0, W - 4, H, ring], [0, 2, W, H - 4, ring], [3, 2, W - 6, H - 4, INK], [2, 3, W - 4, H - 6, INK]])
})
/** 没开播时、刚打开时的雪花 */
const snow = (seed: number, greys: readonly string[], cols = 32) => sprite(cols, (cols * 9) / 16, (ctx) => {
  for (let i = 0; i < (cols * cols * 9) / 16; i++) { ctx.fillStyle = greys[Math.floor(noise(i + seed * 577) * greys.length)]; ctx.fillRect(i % cols, Math.floor(i / cols), 1, 1) }
})
/** 刚打开时的雪花暗一点；放完了没信号的那片白花花的 */
const FLAKES = ['#17131f', '#3b3550', '#6f7799', '#b9c3da']
const BLANK = ['#4a4f6b', '#8b93b5', '#c3cce6', '#f2f4ff', '#ffffff']
/** 转一圈的箭头 */
const REWIND = ['..#####..', '.##...##.', '##.....##', '##.......', '##....#..', '##....##.', '.##..####', '..######.', '......##.', '......#..']
/** 放完以后，雪花屏当中那个按钮；字多宽按钮就多宽 */
const replayButton = (words: string) => {
  const wide = [...words].length * 12 + 2
  const [w, h] = [wide + 25, 24]
  return sprite(w, h, (ctx) => {
    fill(ctx, [[1, 0, w - 2, h, INK], [0, 1, w, h - 2, INK], [2, 2, w - 4, h - 4, '#ffc257'], [2, 2, w - 4, 1, '#ffe3a3'], [2, h - 5, w - 4, 3, '#b8742a']])
    ctx.fillStyle = INK
    REWIND.forEach((row, y) => [...row].forEach((dot, x) => { if (dot === '#') ctx.fillRect(7 + x, 5 + y, 1, 1) }))
    ctx.drawImage(lettering(words, wide, INK), 19, 4)
  })
}

export type Tunnel = {
  hold: (direction: -1 | 0 | 1) => void
  tap: (direction: -1 | 1) => void
  /** 手指或滚轮直接推多少（正数往前） */
  push: (by: number) => void
  settle: (speed?: number) => void
  /** 狂冲：看过几遍的人按住 Shift 一路飞到头，经过回忆也不慢下来 */
  rush: (on: boolean) => void
  /** 空格：前面有史莱姆就接住它，没有就大家一起蹦一下 */
  act: () => void
  /** 点了画面上的某处；没点中东西返回 false */
  press: (x: number, y: number) => boolean
  /** 指针在不在放完了的屏幕上：那儿点一下就从头放 */
  over: (x: number, y: number) => boolean
  /** 摘下、戴上头盔；摘下来的搁在抽屉边上 */
  wear: (helmets: readonly Wearer[], dropped: readonly Wearer[]) => void
  destroy: () => void
}

export function startTunnel(canvas: HTMLCanvasElement, { stops, from, signs, replay, pal, helmets: given, dropped: laid, still, foot, card, onStop, onYear, onReady, onNear, onCatch, onDress, onHop, onReplay, onEnd }: {
  stops: readonly TripStop[]
  /** 从第几段开始：刷新之前停在哪儿，就还在哪儿；从头飞是空的 */
  from: number | null
  signs: Record<keyof typeof GATE_ART, string>
  /** 放完以后屏幕当中那个按钮上的字 */
  replay: string
  /** 她头顶举着艾瑞克；谁戴着扎昆头盔 */
  pal: boolean
  helmets: readonly Wearer[]
  /** 摘下来、搁在抽屉边上的 */
  dropped: readonly Wearer[]
  still: boolean
  /** 画面底下留给按钮的高度 */
  foot: number
  onStop: (index: number | null) => void
  onYear: (year: string) => void
  onReady: () => void
  /** 前面有没有点得到的小史莱姆（整只看得见、没被挡住），在哪一边 */
  onNear: (side: -1 | 0 | 1) => void
  /** 画布上面盖着的那张对话框，这会儿在画布的哪儿；没有就是空的 */
  card: () => { x: number; y: number; width: number; height: number } | null
  onCatch: (color: SlimeColor) => void
  onDress: (outfit: Outfit | null) => void
  onHop: () => void
  onReplay: () => void
  onEnd: () => void
}): Tunnel | null {
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx || !stops.length) return null

  let helmets = given
  let aside = laid
  let asideAt = -9999
  const zOf = (i: number) => 9 + i * GAP
  const restOf = (i: number) => zOf(i) - FOCUS
  const last = stops.length - 1
  const exitZ = zOf(last) + GAP
  const length = exitZ - 0.3
  const first = restOf(0)

  /** 画布不认 CSS 变量：时期色先算成实际的颜色 */
  const plain = (color: string) => {
    const probe = document.createElement('i')
    probe.style.color = color
    canvas.parentElement?.append(probe)
    const real = getComputedStyle(probe).color
    probe.remove()
    return real
  }
  const draft = (art: { w: number; h: number; rects: readonly Rect[] }) => sprite(art.w, art.h, (pen) => fill(pen, art.rects))

  /* ── 沿路的东西 ── */
  /** `rest`：停在它跟前时正好落在 x、y，不被隧道的弯带偏 */
  type Clip = { scene?: { play: TripScene; view: Sprite }; stop: number; frames: number; say: { from: number; to: number; art: Sprite }[]; sheet: HTMLImageElement; ready: boolean; asked: boolean; from: number | null; done: boolean; /** 站在屏幕旁边、会被她一句话说跑的那位；`ran` 是哪一遍里已经跑过了 */ runner?: Thing; ran?: number | null }
  type Thing = { clip?: Clip; trick?: (typeof CAST_TRICKS)[keyof typeof CAST_TRICKS]; alt?: Sprite; z: number; x: number; y: number; scale: number; art: Sprite; rest?: true; low?: boolean; kind: 'memory' | 'gate' | 'outfit' | 'slime' | 'cast'; color?: SlimeColor; outfit?: Outfit; caught?: number; poke?: number }
  const things: Thing[] = []
  const eraStarts: { z: number; era: keyof typeof PALETTES }[] = [{ z: -99, era: 'douyin' }]
  const dressing: { z: number; outfit: Outfit | null }[] = []
  stops.forEach((stop, i) => {
    const art = TUNNEL_ART[stop.id]
    const side = i % 2 ? -1 : 1
    const clip = TRIP_CLIPS[stop.id]
    const play = TRIP_SCENES[stop.id]
    const screened = Boolean(clip ?? play)
    if (clip) {
      const sheet = new Image()
      things.push({ kind: 'memory', z: zOf(i), x: side, y: 0, scale: 1, rest: true, art: screenFrame(plain(stop.color)), clip: { stop: i, frames: clip.frames, say: (clip.say ?? []).flatMap(([from, to], n) => (stop.say?.[n] ? [{ from, to, art: subtitle(stop.say[n]) }] : [])), sheet, ready: false, asked: false, from: null, done: false } })
    } else if (play) {
      things.push({ kind: 'memory', z: zOf(i), x: side, y: 0, scale: 1, rest: true, art: screenFrame(plain(stop.color)), clip: { stop: i, scene: { play, view: sprite(CLIP_W, CLIP_H, () => {}) }, frames: Math.round(play.seconds * CLIP_FPS), say: (play.say ?? []).flatMap(([from, to], n) => (stop.say?.[n] ? [{ from: from * CLIP_FPS, to: to * CLIP_FPS, art: subtitle(stop.say[n]) }] : [])), sheet: new Image(), ready: true, asked: true, from: null, done: false } })
    } else if (art) things.push({ kind: 'memory', z: zOf(i), x: side, y: 0, scale: 1, rest: true, art: bubble(48, art.w, art.h, art.rects, plain(stop.color)) })
    const { beside, boss } = CAST[stop.id] ?? {}
    if (beside) things.push({ kind: 'cast', z: zOf(i) + (screened ? -0.05 : 0.3), x: -side * 1.04, y: 0.02, low: screened, scale: 1.35, rest: true, art: draft(castArt(beside)), trick: CAST_TRICKS[beside], ...(beside === 'cake' ? { alt: draft(castArt('cakeOut')) } : {}) })
    const [shown, stander] = things.slice(-2)
    if (beside && CAST_TRICKS[beside] === 'hook' && shown?.clip) shown.clip.runner = stander
    const between = zOf(i) - GAP / 2
    const gate = GATES[stop.id]
    if (gate) {
      things.push({ kind: 'gate', z: between, x: 0, y: -0.2, scale: 1.25, art: board(GATE_ART[gate], signs[gate]) })
      if (gate === 'fish') eraStarts.push({ z: between, era: 'live' })
      // 开播以前的那几年，她还穿自己的衣服
      if (gate === 'pants') { eraStarts.push({ z: between, era: 'video' }); dressing.push({ z: between, outfit: null }) }
    }
    const outfit = OUTFITS[stop.id]
    if (outfit) {
      things.push({ kind: 'outfit', z: between, x: 0, y: 0.17, scale: 0.72, outfit, art: bubble(30, OUTFIT_W, OUTFIT_H, outfitRects(outfit), eraColors.video) })
      dressing.push({ z: between, outfit })
    }
    const color = SLIMES[stop.id]
    // 站到那一段跟前，后面这只要从屏幕边上整只露出来，不然提示说「点一下史莱姆」却找不着
    if (color) things.push({ kind: 'slime', z: zOf(i) + 2.4, x: -side * 0.74, y: 0.2, low: screened, scale: 1.3, color, art: sprite(12, 10, (pen) => fill(pen, slimeSmall(color))) })
    if (boss) things.push({ kind: 'cast', z: between, x: 0, y: -0.12, scale: boss === 'dragon' || boss === 'guardian' ? 1.3 : 2.4, art: draft(castArt(boss)) })
    if (stop.id === KING_BEFORE) things.push({ kind: 'cast', z: between, x: 0, y: -0.12, scale: 1.5, art: sprite(36, 29, (pen) => fill(pen, slimeKing(), 1, 1)) })
  })
  const screens = things.filter((thing) => thing.clip)
  const flakes = [0, 1, 2, 3].map((seed) => snow(seed, FLAKES))
  const blank = [4, 5, 6, 7, 8].map((seed) => snow(seed, BLANK, 64))
  const again = replayButton(replay)
  const slimes = things.filter((thing) => thing.kind === 'slime')
  const clocks = Array.from({ length: 12 }, (_, i) => sprite(17, 17, (pen) => {
    fill(pen, CLOCK_FACE.rects)
    const hand = (turn: number, reach: number, color: string) => {
      const angle = turn * Math.PI * 2 - Math.PI / 2
      pen.fillStyle = color
      for (let step = 0; step <= reach; step += 0.5) pen.fillRect(Math.round(8 + Math.cos(angle) * step), Math.round(8 + Math.sin(angle) * step), 1, 1)
    }
    hand(i / 12, 5, INK)
    hand(i / 12 / 4 + 0.3, 3, '#ff6b6b')
  }))
  const people = new Map<string, Sprite>()
  const personArt = (who: SpriteName, frame: SpriteFrame) => {
    const key = `${who}:${frame}`
    let art = people.get(key)
    if (!art) {
      const size = spriteSize(who)
      art = sprite(size.w, size.h, (pen) => fill(pen, spriteCells(who, frame, CREAM).map(([x, y, color]) => [x, y, 1, 1, color] as Rect)))
      people.set(key, art)
    }
    return art
  }
  const outfits = new Map<Outfit, Sprite>()
  const outfitArt = (name: Outfit) => {
    let art = outfits.get(name)
    if (!art) { art = sprite(OUTFIT_W, OUTFIT_H, (pen) => fill(pen, outfitRects(name))); outfits.set(name, art) }
    return art
  }
  const back = sprite(82, 28, (pen) => fill(pen, DRAWER.back, 6, 8))
  /** 抽屉边上伸出去的小托板，搁摘下来的头盔 */
  const tray = sprite(24, 4, (pen) => fill(pen, [[0, 0, 24, 3, '#c98d55'], [0, 0, 24, 1, '#e8b27a'], [0, 3, 24, 1, '#7a5230']]))
  const front = sprite(82, 28, (pen) => fill(pen, DRAWER.front, 6, 8))

  /* ── 状态 ── */
  let w = 0
  let h = 0
  let ratio = 1
  let px = 4
  let unit = 6
  let seat = 4
  /** 屏幕停在跟前时，画面里一格占几个像素：取整数，格子才一样大 */
  let cell = 4
  let pos = from !== null ? restOf(Math.max(0, Math.min(last, from))) : still ? first : first - 9
  let speed = 0
  let rushing = false
  /** 冲得多猛，0～1：速度线、火苗都跟着它，松开慢慢收 */
  let gust = 0
  let held: -1 | 0 | 1 = 0
  let goal: number | null = null
  /** 刚进来还没站稳时，先记着他按了什么 */
  let wish: { hold?: -1 | 1; tap?: -1 | 1 } = {}
  let entering = still || from !== null ? 0 : performance.now()
  let hopped = -9999
  let clock = 0
  let frame = 0
  let before = 0
  let ended = false
  let shownStop: number | null | undefined
  let shownYear = ''
  let shownNear: number | undefined
  let dressed: Outfit | null = null
  let dressedAt = -9999
  const riding: { art: Sprite; from: { x: number; y: number; size: number }; at: number }[] = []

  const yearOf = (i: number) => Number(stops[i].date?.slice(0, 4) ?? 0)
  /** 离得这么近，就算停在那一段跟前了 */
  const BESIDE = 2.6
  /** 减少动态效果时一按就换一段；松手那一下不再算一次 */
  let stepped = false
  const nearest = (at: number) => Math.max(0, Math.min(last, Math.round((at - first) / GAP)))
  const eraAt = (z: number) => { let era = eraStarts[0].era; for (const one of eraStarts) if (z >= one.z) era = one.era; return era }
  const bendX = (z: number) => Math.sin(z * 0.13) * w * 0.2 + Math.sin(z * 0.051) * w * 0.3
  const bendY = (z: number) => Math.sin(z * 0.097 + 1) * h * 0.16
  const rim = () => Math.max(w, h) * 0.44
  /** 竖屏上面有一整块字，隧道的正中往下让一点 */
  const middle = () => h * (w < h ? 0.505 : 0.45)
  const sideways = () => Math.min(w * 0.22, h * 0.44)
  /** 隧道里的一点落在屏幕上哪里 */
  const project = (z: number, x: number, y: number) => {
    const near = FOCUS / (z - pos)
    return { x: w / 2 + (bendX(z) - bendX(pos) + x) * near, y: middle() + (bendY(z) - bendY(pos) + y) * near, near }
  }
  const boxOf = (thing: Thing) => {
    const from = thing.z - FOCUS
    const [bx, by] = thing.rest ? [bendX(thing.z) - bendX(from), bendY(thing.z) - bendY(from)] : [0, 0]
    // 竖着的手机上屏幕占满一排：站在旁边的那位挪到它的下角，后面的史莱姆挪到它底下另一头，不然看不见
    const tall = w < h
    const [tx, ty] = tall && thing.clip ? [0, -0.045] : tall && thing.low ? (thing.kind === 'slime' ? [thing.x * -1.93, 0.36] : [thing.x * 1.3, 0.18]) : [thing.x, thing.y]
    const at = project(thing.z, tx * sideways() - bx, ty * h - by)
    const bob = still || thing.kind === 'memory' || thing.kind === 'gate' ? 0 : Math.sin(clock * 3 + thing.z) * 3 * at.near
    const width = thing.clip ? thing.art.width * cell * at.near : thing.art.width * unit * thing.scale * at.near * (thing.kind === 'slime' ? (tall ? 0.9 : 0.62) : 1)
    const height = (width * thing.art.height) / thing.art.width
    return { x: at.x - width / 2, y: at.y - height / 2 + bob, width, height }
  }
  const drawer = () => {
    const width = DRAWER.w * seat
    const bob = still ? 0 : Math.round(Math.sin(clock * 2.1) * 1.6)
    const sway = Math.max(-1, Math.min(1, (bendX(pos + 6) - bendX(pos)) / (w * 0.2)))
    return { x: Math.round((w - width) / 2 + sway * w * 0.05), y: Math.round(h - foot - 21 * seat + (bob - Math.min(4, Math.abs(speed) * 0.35) + (gust > 0.3 ? (Math.floor(clock * 24) % 2) * 1.2 : 0)) * seat * 0.8) }
  }

  /* ── 画 ── */
  const circle = (cx: number, cy: number, r: number, color: string) => {
    ctx.fillStyle = color
    const top = Math.max(0, Math.floor((cy - r) / px) * px)
    const bottom = Math.min(h, cy + r)
    for (let y = top; y < bottom; y += px) {
      const dy = y + px / 2 - cy
      const half = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy)) / px) * px
      if (half > 0) ctx.fillRect(Math.round((cx - half) / px) * px, y, half * 2, px)
    }
  }
  const colorAt = (z: number, n: number, up = 0) => {
    const d = z - pos
    const tier = Math.min(3, (d < 3 ? 0 : d < 7 ? 1 : d < 15 ? 2 : 3) + up)
    return PALETTES[eraAt(z)][tier][((n % 2) + 2) % 2]
  }
  const draw = () => {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.imageSmoothingEnabled = false
    const R = rim()
    const from = Math.ceil((pos + 0.5) / RING)
    ctx.fillStyle = colorAt(from * RING - RING, from - 1)
    ctx.fillRect(0, 0, w, h)
    const deep = Math.min(FAR, exitZ - pos)
    for (let n = from; n * RING - pos < deep; n++) {
      const z = n * RING
      const at = project(z, 0, 0)
      const r = R * at.near
      circle(at.x, at.y, r, colorAt(z, n))
      // 五条旋臂：一圈比一圈转过去一点
      if (r > w + h || r < px * 5) continue
      const next = project(z + RING, 0, 0)
      ctx.fillStyle = colorAt(z, n, 1)
      const block = Math.max(px, Math.min(6, Math.round((r * 0.08) / px)) * px)
      for (let arm = 0; arm < 5; arm++) {
        const angle = n * 0.42 + (arm * Math.PI * 2) / 5
        for (const k of [0.06, 0.3, 0.54]) {
          const reach = r + (R * next.near - r) * k
          const x = at.x + (next.x - at.x) * k + Math.cos(angle + k * 0.42) * reach * 0.96
          const y = at.y + (next.y - at.y) * k + Math.sin(angle + k * 0.42) * reach * 0.96
          ctx.fillRect(Math.round((x - block / 2) / px) * px, Math.round((y - block / 2) / px) * px, block, block)
        }
      }
    }
    // 尽头的亮光，飞到跟前就把整个画面盖住
    const end = project(pos + deep, 0, 0)
    circle(end.x, end.y, R * end.near * (deep < FAR ? 1 : 0.8), CREAM)

    for (let i = 0; i < 64; i++) {
      const cycle = 26
      const d = ((((noise(i) * cycle - pos) % cycle) + cycle) % cycle) + 0.9
      if (d > deep) continue
      const angle = noise(i + 70) * Math.PI * 2
      const reach = R * (0.5 + noise(i + 140) * 0.42)
      const trail = Math.min(1.6 + gust * 2.6, Math.abs(speed) * 0.1)
      ctx.fillStyle = SPARKS[i % SPARKS.length]
      const links = gust > 0.2 ? 9 : 4
      for (let k = 0; k < (trail > 0.2 ? links : 1); k++) {
        const at = project(pos + d + (trail * k) / links, Math.cos(angle) * reach, Math.sin(angle) * reach)
        const size = Math.max(px, Math.round((px * at.near * 0.9) / px) * px)
        ctx.fillRect(Math.round(at.x / px) * px, Math.round(at.y / px) * px, size, size)
      }
    }

    const list: { d: number; paint: () => void }[] = []
    for (let i = Math.floor(pos / 7); i * 7 + 3 - pos < 30; i++) {
      const z = i * 7 + 3
      if (z - pos < 0.7 || z - pos > deep) continue
      const angle = i * 2.4
      list.push({ d: z - pos, paint: () => {
        const at = project(z, Math.cos(angle) * R * 0.74, Math.sin(angle) * R * 0.74)
        const size = 17 * unit * 0.62 * at.near
        ctx.drawImage(clocks[(((Math.floor(pos * 2.4) + i * 5) % 12) + 12) % 12], at.x - size / 2, at.y - size / 2, size, size)
      } })
    }
    for (const thing of things) {
      const d = thing.z - pos
      if (d < (thing.kind === 'outfit' ? TOUCH : 0.6) || d > Math.min(26, deep) || thing.caught !== undefined) continue
      list.push({ d, paint: () => {
        const box = boxOf(thing)
        if (thing.clip) { drawScreen(thing, thing.clip, box); return }
        if (thing.trick && thing.poke !== undefined && perform(thing, thing.poke, box)) return
        // 被点了一下：压扁再弹回来
        const squash = thing.poke === undefined ? 0 : Math.max(0, 1 - (clock - thing.poke) / 0.35) * 0.3
        // 贴到眼前的先淡掉，松手停在这儿也不会糊住年份和画面
        ctx.globalAlpha = thing.kind === 'memory' ? 1 : Math.max(0.12, Math.min(1, (d - 1) / 1.8)) * veil(thing, box)
        ctx.drawImage(thing.art, box.x - (box.width * squash) / 2, box.y + box.height * squash, box.width * (1 + squash), box.height * (1 - squash))
        ctx.globalAlpha = 1
      } })
    }
    list.sort((a, b) => b.d - a.d).forEach((one) => one.paint())
    if (exitZ - pos > 1.1) drawRiders()
  }
  /** 竖着的手机上屏幕占满一排：站在它前面的大人物挡住多少，就淡多少 */
  const veil = (thing: Thing, box: { x: number; y: number; width: number; height: number }) => {
    if (w >= h || thing.kind !== 'cast') return 1
    let most = 0
    for (const one of screens) {
      if (one.z <= thing.z || one.z - pos > 20) continue
      const back = boxOf(one)
      const across = Math.min(box.x + box.width, back.x + back.width) - Math.max(box.x, back.x)
      const down = Math.min(box.y + box.height, back.y + back.height) - Math.max(box.y, back.y)
      if (across > 0 && down > 0) most = Math.max(most, (across * down) / Math.min(box.width * box.height, back.width * back.height))
    }
    return 1 - 0.6 * Math.min(1, most * 1.5)
  }
  /** 被点到时的小把戏；返回 true 就是已经自己画完了 */
  const perform = (thing: Thing, since: number, box: { x: number; y: number; width: number; height: number }) => {
    const age = clock - since
    if (still || age > 2.6) return false
    const one = box.width / thing.art.width
    if (thing.trick === 'hook') {
      // 飞索先甩出去，人跟着荡走；过一会儿从上面跳回来
      const way = thing.x > 0 ? -1 : 1
      const [thrown, gone, back] = [Math.min(1, age / 0.24), Math.min(1, Math.max(0, age - 0.24) / 0.8), Math.max(0, age - 2.2) / 0.4]
      if (gone === 1 && back === 0) return true
      const x = box.x + (back ? 0 : way * w * 0.75 * gone)
      const y = box.y - (back ? (1 - back * back) * (box.y + box.height) : (gone * gone * (box.y + box.height)) - Math.sin(gone * Math.PI) * box.height * 0.35)
      if (!back) {
        const [hand, high] = [{ x: x + box.width / 2 + way * box.width * 0.3, y: y + box.height * 0.6 }, { x: box.x + box.width / 2 + way * w * 0.62, y: box.y - h * 0.46 }]
        const [dx, dy] = [(high.x - hand.x) * thrown, (high.y - hand.y) * thrown]
        const links = Math.max(1, Math.round(Math.hypot(dx, dy) / (one * 2)))
        for (let i = 0; i <= links; i++) {
          ctx.fillStyle = i === links ? '#ffc22e' : i % 2 ? '#b9c3da' : CREAM
          const size = Math.ceil(one * (i === links ? 3 : 1))
          ctx.fillRect(Math.round(hand.x + (dx * i) / links), Math.round(hand.y + (dy * i) / links), size, size)
        }
      }
      ctx.drawImage(thing.art, x, y, box.width, box.height)
      return true
    }
    if (thing.trick === 'blow' && thing.alt) ctx.drawImage(thing.alt, box.x, box.y, box.width, box.height)
    else ctx.drawImage(thing.art, box.x, box.y, box.width, box.height)
    for (let i = 0; i < 14; i++) {
      const life = age / 1.6 - noise(i + 9) * 0.35
      if (life < 0 || life > 1) continue
      const [spread, rise] = [noise(i + 31) - 0.5, noise(i + 57)]
      const x = box.x + box.width * (0.5 + spread * (thing.trick === 'blow' ? 0.7 : 0.6 + life * 1.4))
      const up = thing.trick === 'petals' ? Math.sin(life * Math.PI * 0.8) * (0.5 + rise * 0.6) - life * life * 0.7 : life * (0.6 + rise * 0.5)
      const y = box.y + box.height * ((thing.trick === 'petals' ? 0.3 : 0.08) - up)
      const put = (dx: number, dy: number, bw: number, bh: number, color: string) => { ctx.fillStyle = color; ctx.fillRect(Math.round(x + dx * one), Math.round(y + dy * one), Math.ceil(bw * one), Math.ceil(bh * one)) }
      if (thing.trick === 'notes') { const color = SPARKS[i % SPARKS.length]; put(2, -3, 1, 4, color); put(3, -3, 2, 1, color); put(0, 0, 3, 2, color) }
      else if (thing.trick === 'petals') put(0, 0, 2, 1, i % 3 ? '#ff8fb0' : CREAM)
      else put(0, 0, 1 + Math.round(life * 2), 1 + Math.round(life * 2), i % 2 ? '#b9c3da' : '#8b93b5')
    }
    return true
  }
  const lasting = (clip: Clip) => clip.frames / CLIP_FPS
  /** 放完了：最后一格停一下，画面收成一条亮线，然后就是没信号的雪花屏，当中一个「重新播放」 */
  const signOff = (over: number, inner: { x: number; y: number; w: number; h: number }, one: number) => {
    if (over < 0.7) return
    const shut = Math.min(1, Math.ceil(((over - 0.7) / 0.2) * 5) / 5)
    if (shut < 1) {
      const lid = Math.round((inner.h * shut) / 2)
      ctx.fillStyle = NIGHT
      ctx.fillRect(inner.x, inner.y, inner.w, lid)
      ctx.fillRect(inner.x, inner.y + inner.h - lid, inner.w, lid)
      ctx.fillStyle = CREAM
      ctx.fillRect(inner.x, inner.y + lid, inner.w, one)
      ctx.fillRect(inner.x, inner.y + inner.h - lid - one, inner.w, one)
      return
    }
    ctx.drawImage(blank[Math.floor(clock * 14) % blank.length], inner.x, inner.y, inner.w, inner.h)
    const drop = over < 1.05 ? 0 : clock % 1.4 < 0.7 ? 0 : 1
    ctx.drawImage(again, inner.x + ((CLIP_W - again.width) / 2) * one, inner.y + (Math.round((CLIP_H - again.height) / 2) + drop) * one, again.width * one, again.height * one)
  }
  const rewind = (clip: Clip) => { clip.from = clock; clip.done = false; onReplay() }
  const drawScreen = (thing: Thing, clip: Clip, box: { x: number; y: number; width: number; height: number }) => {
    const snap = (value: number) => Math.round(value * ratio) / ratio
    const one = box.width / thing.art.width
    const [x, y, width, height] = [snap(box.x), snap(box.y), box.width, box.height]
    ctx.drawImage(thing.art, x, y, width, height)
    const age = clip.from === null ? -1 : clock - clip.from
    const inner = { x: x + EDGE * one, y: y + EDGE * one, w: CLIP_W * one, h: CLIP_H * one }
    // 打开的那一下：先是雪花，一条线撑开成画面
    if (!clip.ready || (!still && age >= 0 && age < 0.3)) {
      const open = age < 0 ? 1 : Math.min(1, Math.ceil((age / 0.16) * 4) / 4)
      ctx.drawImage(flakes[Math.floor(clock * 14) % flakes.length], inner.x, inner.y + (inner.h * (1 - open)) / 2, inner.w, inner.h * open)
      return
    }
    if (clip.scene) {
      const t = age < 0 ? (still ? clip.scene.play.seconds * 0.7 : 0) : age - 0.3
      const pen = clip.scene.view.getContext('2d')
      if (pen) clip.scene.play.paint(pen, t)
      ctx.drawImage(clip.scene.view, inner.x, inner.y, inner.w, inner.h)
    }
    const frame = clip.scene ? Math.max(0, Math.floor((age - 0.3) * CLIP_FPS)) : age < 0 ? (still ? Math.floor(clip.frames * 0.7) : 0) : Math.min(clip.frames - 1, Math.floor((age - 0.3) * CLIP_FPS))
    if (!clip.scene) ctx.drawImage(clip.sheet, (frame % CLIP_COLS) * CLIP_W, Math.floor(frame / CLIP_COLS) * CLIP_H, CLIP_W, CLIP_H, inner.x, inner.y, inner.w, inner.h)
    const line = clip.say.find((one) => frame >= one.from && frame < one.to)
    if (line) ctx.drawImage(line.art, inner.x, inner.y + inner.h - (line.art.height + 2) * one, inner.w, line.art.height * one)
    // 她喊出第一句，站在旁边的那位就溜了；每放一遍溜一次
    if (clip.runner && line === clip.say[1] && line && clip.ran !== clip.from) { clip.ran = clip.from; clip.runner.poke = clock }
    if (clip.done) signOff(age - 0.3 - lasting(clip), inner, one)
  }
  const [helmetArt, helmetSmall, helmetDrop, helmetSmallDrop] = [HELMET, HELMET_SMALL, HELMET_DROP, HELMET_SMALL_DROP].map(draft)
  const rings = { big: RINGS.big.map(draft), small: RINGS.small.map(draft) }
  const seals = SEALS.map(draft)
  const [palBack, palArms, palFace] = [draft(PAL_PARTS.back.art), draft(PAL_PARTS.arms.art), draft(PAL_PARTS.face.art)]
  /** 屏幕自己走自己的：飞近了就开播，飞走了也接着放，放完为止；放完以后离开再回来，从头放 */
  const runScreens = (stop: number | null) => {
    for (const { clip, z } of screens) {
      if (!clip) continue
      if (!clip.asked && z - pos < GAP * 2.4 && z - pos > -GAP * 1.5) {
        clip.asked = true
        clip.sheet.onload = () => { clip.ready = true; refresh() }
        clip.sheet.src = clipSrc(stops[clip.stop].id)
      }
      if (still) continue
      const here = stop === clip.stop
      if (clip.from !== null && clock - clip.from > lasting(clip) + 0.3) { if (here) clip.done = true; else { clip.from = null; clip.done = false } }
      if (here && clip.ready && clip.from === null) clip.from = clock
    }
  }
  /** 狂冲：四周拉出一道一道的速度线，从外圈往里收，正中间留空，不挡回忆 */
  const drawRush = () => {
    if (gust < 0.05) return
    const [mx, my] = [w / 2, h / 2]
    const far = Math.hypot(mx, my)
    const beat = Math.floor(clock * 18)
    for (let i = 0; i < 46; i++) {
      const seed = i * 7 + (beat + i) % 5 * 31
      const angle = ((i + noise(seed) * 0.8) / 46) * Math.PI * 2
      const inner = far * (0.98 - gust * (0.2 + noise(seed + 9) * 0.3))
      const step = px * 2
      const thick = px * (i % 3 === 0 ? 2 : 1)
      ctx.fillStyle = i % 4 === 0 ? '#ffcf4d' : i % 4 === 2 ? '#8fe3ff' : CREAM
      for (let r = inner; r < far; r += step) ctx.fillRect(Math.round((mx + Math.cos(angle) * r) / px) * px, Math.round((my + Math.sin(angle) * r) / px) * px, thick, thick)
    }
  }
  /** 抽屉底下两股火苗，一格一格地蹿 */
  const drawFlames = (left: number, top: number) => {
    if (gust < 0.05) return
    const beat = Math.floor(clock * 20)
    for (const [side, x] of [10, DRAWER.w - 18].entries()) for (let i = 0; i < 8; i++) {
      const tall = Math.round((7 + noise(beat * 3 + i * 5 + side * 41) * 13) * gust * (1 - Math.abs(i - 3.5) / 5.5))
      for (const [part, color] of [[1, '#ff6b6b'], [0.68, '#ff8a3c'], [0.36, '#ffcf4d']] as const) {
        ctx.fillStyle = color
        ctx.fillRect(Math.round(left + (x + i) * seat), Math.round(top + 17 * seat), Math.ceil(seat), Math.round(tall * part) * seat)
      }
    }
  }
  const drawRiders = () => {
    const at = drawer()
    drawRush()
    drawFlames(at.x, at.y)
    const put = (art: Sprite, x: number, y: number, grow = 1) => ctx.drawImage(art, Math.round(at.x + x * seat - (art.width * seat * (grow - 1)) / 2), Math.round(at.y + y * seat - art.height * seat * (grow - 1)), art.width * seat * grow, art.height * seat * grow)
    put(back, -6, -8)
    const fast = Math.abs(speed) > 7
    const blink = !still && clock % 3.4 < 0.14
    // 头盔带的那几个圈，都在人后面
    for (const one of RIDERS) {
      if (!helmets.some((who) => who === one.who)) continue
      const size = auraSize(one.who)
      const spots = auraSpots(size)
      const frame = still ? 0 : Math.floor((clock / AURA_TIME) * GLOW.length)
      put(rings[size][frame % rings[size].length], one.x + spots.ring.x, one.y + spots.ring.y)
      ctx.save()
      ctx.globalAlpha *= GLOW[frame % GLOW.length]
      seals.forEach((art, n) => put(art, one.x + spots.seals[n].x, one.y + spots.seals[n].y))
      ctx.restore()
    }
    RIDERS.forEach((one, i) => {
      const t = (clock * 1000 - hopped - i * 70) / 460
      const lift = t > 0 && t < 1 ? Math.sin(t * Math.PI) * 9 : 0
      const wears = helmets.find((who) => who === one.who)
      const carries = pal && one.who === 'nvliu'
      if (carries) put(palBack, one.x + PAL_PARTS.back.x, one.y + PAL_PARTS.back.y - lift)
      if (one.who === 'nvliu' && dressed) {
        // 刚换上的那一下鼓一鼓
        const pop = Math.max(0, 1 - (clock - dressedAt) / 0.3) * 0.25
        put(outfitArt(dressed), one.x - 2, one.y - 2 - lift, 1 + pop)
      } else put(personArt(one.who, one.who !== 'xiaowo' && (lift || fast) ? 'jump' : blink && one.who === 'nvliu' ? 'blink' : 'stand'), one.x, one.y - lift)
      if (carries) put(palArms, one.x + PAL_PARTS.arms.x, one.y + PAL_PARTS.arms.y - lift)
      if (wears) put(wears === 'duoduo' ? helmetSmall : helmetArt, one.x + HELMET_FIT[wears].x, one.y + HELMET_FIT[wears].y - lift)
      if (carries) put(palFace, one.x + PAL_PARTS.face.x, one.y + PAL_PARTS.face.y - (wears ? PAL_OVER_HELMET : 0) - lift)
    })
    // 摘下来的头盔搁在抽屉左边的托板上（右边是按钮），一顶一顶往上摞，朵朵那顶小的在最上头；刚摘的那一下从头上飞过去
    if (aside.length) {
      put(tray, -23, 15)
      const k = still ? 1 : Math.min(1, (clock - asideAt) / 0.5)
      let top = 15
      ;[...aside].sort((a, b) => Number(a === 'duoduo') - Number(b === 'duoduo')).forEach((who, level) => {
        const [small, one] = [who === 'duoduo', RIDERS.find((rider) => rider.who === who)]
        // 摞得越高晃得越厉害
        const lean = still || k < 1 ? 0 : Math.round(Math.sin(clock * 2.6 - level * 0.7) * level * 0.45)
        const to = { x: (small ? -20 : -23) + lean, y: top - (small ? 9 : 16) }
        top -= 9
        const from = one ? { x: one.x + HELMET_FIT[who].x, y: one.y + HELMET_FIT[who].y } : to
        put(small ? helmetSmallDrop : helmetDrop, from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k - Math.sin(k * Math.PI) * 14)
      })
    }
    const rider = (index: number) => {
      const one = riding[index]
      const place = SEATS[index % SEATS.length]
      const t = Math.min(1, (clock - one.at) / 0.45)
      const wobble = still || t < 1 ? 0 : Math.round(Math.sin(clock * 5 + index * 2) * 0.6)
      const to = { x: at.x + place.x * seat, y: at.y + (place.y + wobble) * seat, size: one.art.width * seat }
      const x = one.from.x + (to.x - one.from.x) * t
      const y = one.from.y + (to.y - one.from.y) * t - Math.sin(t * Math.PI) * h * 0.14
      const size = one.from.size + (to.size - one.from.size) * t
      ctx.drawImage(one.art, Math.round(x), Math.round(y), size, (size * one.art.height) / one.art.width)
    }
    riding.forEach((_, i) => { if (!SEATS[i % SEATS.length].front) rider(i) })
    put(front, -6, -8)
    riding.forEach((_, i) => { if (SEATS[i % SEATS.length].front) rider(i) })
  }

  type Box = { x: number; y: number; width: number; height: number }
  const touches = (a: Box, b: Box) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
  /** 它整只都看得见：没飞出画面，前面没有别的东西、对话框、抽屉里的人挡着。`spare`：离边上还要宽裕几个像素 */
  const visible = (thing: Thing, spare: number) => {
    const { x, y, width, height } = boxOf(thing)
    if (x < spare || y < spare || x + width > w - spare || y + height > h - foot - spare) return false
    const own = { x: x - spare, y: y - spare, width: width + spare * 2, height: height + spare * 2 }
    const at = drawer()
    if (touches(own, { x: at.x - 6 * seat, y: at.y - 14 * seat, width: (DRAWER.w + 12) * seat, height: 44 * seat })) return false
    const over = card()
    if (over && touches(own, over)) return false
    return !things.some((one) => one !== thing && one.caught === undefined && one.z - pos > (one.kind === 'outfit' ? TOUCH : 0.6) && one.z < thing.z && touches(own, boxOf(one)))
  }
  /** 隔几帧才看一次有没有史莱姆好点 */
  let looked = 0

  /* ── 往外报告 ── */
  const report = () => {
    const near = nearest(pos)
    // 两段回忆之间，年份跟着往回数；小时候那一段没有年份
    const along = Math.max(0, Math.min(last, (pos - first) / GAP))
    const [from, to] = [yearOf(Math.floor(along)), yearOf(Math.ceil(along))]
    const year = from && to ? String(Math.round(from + (to - from) * (along % 1))) : ''
    if (year !== shownYear) { shownYear = year; onYear(year) }
    const stop = !entering && Math.abs(pos - restOf(near)) < BESIDE ? near : null
    if (stop !== shownStop) { shownStop = stop; onStop(stop) }
    runScreens(stop)
    if (still || (looked = (looked + 1) % 6) === 0) {
      const ahead = entering ? undefined : slimes.find((one) => one.caught === undefined && one.z - pos > 1 && one.z - pos < 8 && visible(one, shownNear ? 0 : 6))
      const slime = !ahead ? 0 : ahead.x < 0 ? -1 : 1
      if (slime !== shownNear) { shownNear = slime; onNear(slime) }
    }
    let outfit: Outfit | null = null
    for (const one of dressing) if (pos > one.z - TOUCH) outfit = one.outfit
    if (outfit !== dressed) { dressed = outfit; dressedAt = clock; if (!entering) onDress(outfit) }
    if (!ended && pos >= length) { ended = true; onEnd() }
  }

  /* ── 动 ── */
  const tick = (now: number) => {
    // 第一帧的时间戳可能比开始的那一刻还早一点
    const dt = Math.max(0, Math.min(0.05, (now - before) / 1000))
    before = now
    clock += dt
    const was = pos
    if (entering) {
      const t = Math.min(1, (now - entering) / ENTER_MS)
      pos = first - 9 * (1 - t) ** 3
      if (t === 1) {
        entering = 0
        onReady()
        if (wish.hold) begin(wish.hold)
        else if (wish.tap) step(wish.tap)
        wish = {}
      }
    } else if (held) {
      // 经过一段回忆时慢下来，看得清
      const beside = Math.abs(pos - restOf(nearest(pos)))
      const want = held * (rushing ? RUSH : beside < 1.7 ? 3.6 : 10)
      speed += (want - speed) * Math.min(1, dt * 7)
      pos += speed * dt
    } else if (goal !== null) {
      const gap = goal - pos
      const pace = Math.min(12, Math.max(1.2, Math.abs(gap) * 3.4))
      pos = Math.abs(gap) <= pace * dt ? goal : pos + Math.sign(gap) * pace * dt
      if (pos === goal) goal = null
    }
    if (!entering) pos = Math.max(first, Math.min(length, pos))
    gust += ((rushing && held && !entering ? 1 : 0) - gust) * Math.min(1, dt * 7)
    if (gust < 0.02) gust = 0
    if (!held) speed = dt ? (pos - was) / dt : 0
    report()
    draw()
    if (!ended) frame = requestAnimationFrame(tick)
  }
  const refresh = () => { if (still) { report(); draw() } }
  const measure = () => {
    // 整页被收起来了（后台手机上切到「改字」）：量出来全是零，照着画会没完没了。露出来还会再量一次
    if (!canvas.clientWidth || !canvas.clientHeight) return
    w = canvas.clientWidth
    h = canvas.clientHeight
    ratio = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
    px = Math.max(2, Math.round(Math.min(w, h) / 190))
    unit = Math.min(w * 0.46, h * 0.42) / 48
    cell = Math.max(2, Math.floor(Math.min((w * (w < h ? 0.92 : 0.5)) / (CLIP_W + EDGE * 2), (h * 0.5) / (CLIP_H + EDGE * 2)) * ratio) / ratio)
    seat = Math.max(2, Math.floor(Math.min((w * 0.66) / DRAWER.w, (h * 0.2) / 30)))
    draw()
  }
  const go = (to: number) => {
    held = 0
    if (still) { pos = to; refresh() } else goal = to
  }
  /** 松手就停在原地，和外面那条路一样，不往哪一段上吸；手指甩出去的，再滑一截 */
  const settle = (fling = 0) => {
    const to = Math.max(first, pos + fling)
    go(to > restOf(last) + 3 ? length : to)
  }
  const begin = (direction: -1 | 1) => { held = direction; goal = null }
  const step = (direction: -1 | 1) => {
    // 停在两段中间的时候，往前就是眼前那段，往后就是身后那段，不隔过去
    const at = goal ?? pos
    let next = direction > 0 ? 0 : last
    while (next >= 0 && next <= last && (restOf(next) - at) * direction < BESIDE) next += direction
    go(next > last ? length : restOf(Math.max(0, next)))
  }
  const take = (thing: Thing) => {
    const box = boxOf(thing)
    thing.caught = clock
    riding.push({ art: thing.art, from: { x: box.x, y: box.y, size: box.width }, at: still ? -9 : clock })
    if (thing.color) { onCatch(thing.color); markEgg('slime') }
    refresh()
  }
  const hop = () => { hopped = clock * 1000; onHop() }
  /** 小剧场里正等着人反应的那几秒：点一下就往下演 */
  const skip = (clip: Clip) => {
    const ask = clip.scene?.play.ask
    const t = clip.from === null ? -1 : clock - clip.from - 0.3
    if (!ask || t < ask[0] || t >= ask[1]) return false
    clip.from = clock - 0.3 - ask[1]
    onHop()
    return true
  }

  const observer = new ResizeObserver(measure)
  observer.observe(canvas)
  measure()
  report()
  if (!entering) onReady()
  if (!still) { before = performance.now(); frame = requestAnimationFrame(tick) }

  return {
    hold: (direction) => {
      if (ended) return
      if (entering) { wish = direction ? { hold: direction } : {}; return }
      if (still) { stepped = direction !== 0; if (direction) step(direction); return }
      if (direction) begin(direction)
      else if (held) { held = 0; speed = 0 }
    },
    tap: (direction) => {
      if (ended) return
      if (entering) wish = { tap: direction }
      else if (stepped) stepped = false
      else step(direction)
    },
    push: (by) => {
      if (entering || ended) return
      held = 0
      goal = null
      pos = Math.max(first, Math.min(length, pos + by))
      refresh()
    },
    rush: (on) => { rushing = on },
    settle: (fling = 0) => { if (!entering && !ended) settle(fling) },
    act: () => {
      if (entering) { entering = 1; return }
      if (screens.some((one) => one.clip && Math.abs(one.z - FOCUS - pos) < 2.6 && skip(one.clip))) return
      const ready = slimes.filter((one) => one.caught === undefined && one.z - pos > 0.9 && one.z - pos < 8).sort((a, b) => a.z - b.z)[0]
      const over = screens.find((one) => one.clip?.done && Math.abs(one.z - FOCUS - pos) < 2.6)?.clip
      if (ready) take(ready)
      else if (over) rewind(over)
      else hop()
    },
    press: (x, y) => {
      if (entering) { entering = 1; return true }
      for (const thing of screens) {
        const [d, box] = [thing.z - pos, boxOf(thing)]
        if (still || !thing.clip || d < 1 || d > 6 || x < box.x || x > box.x + box.width || y < box.y || y > box.y + box.height) continue
        if (skip(thing.clip)) return true
        if (!thing.clip.done) continue
        rewind(thing.clip)
        return true
      }
      for (const thing of things) {
        const d = thing.z - pos
        if ((thing.kind !== 'slime' && thing.kind !== 'cast') || thing.caught !== undefined || d < 0.7 || d > 14) continue
        const box = boxOf(thing)
        if (x < box.x - 16 || x > box.x + box.width + 16 || y < box.y - 16 || y > box.y + box.height + 16) continue
        if (thing.kind === 'slime') take(thing)
        else { thing.poke = clock; if (thing.trick) markEgg(thing.trick); onHop() }
        return true
      }
      const at = drawer()
      if (x > at.x && x < at.x + DRAWER.w * seat && y > at.y - 12 * seat && y < at.y + 20 * seat) { hop(); return true }
      return false
    },
    over: (x, y) => !still && screens.some((thing) => {
      const [d, box] = [thing.z - pos, boxOf(thing)]
      return Boolean(thing.clip?.done) && d >= 1 && d <= 6 && x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height
    }),
    wear: (list, rest) => { helmets = list; aside = rest; asideAt = clock; hopped = clock * 1000; refresh() },
    destroy: () => { ended = true; cancelAnimationFrame(frame); observer.disconnect() },
  }
}
