import type { WalkArt } from './walk-art'

/**
 * 站在船上钓鱼。鱼自己在水里来回游，船开到哪儿都不带着它们走。
 * 按一下把饵丢下去，附近的一条会自己游过来咬；鱼漂沉下去的时候再按一下，拉上来的就是那一条。
 * 没有钓不上来这回事：没咬的时候按，是抖一抖饵，它来得快一点；咬了不理它，它松口游开，换一条来。
 * 前两条是小鱼，第三条就是 Moga。钓上来的都留在船上，不回水里；小鱼过一会儿又有新的游来，Moga 只有一条。
 * 横着的位置都是路上的第几格，时间单位是秒，随机数从外面给，好测。
 */
export type Swimmer = {
  /** 哪种鱼；Moga 是 `BIG` */
  art: number
  /** 正中间在第几格、背脊离水面几格、头朝哪边 */
  x: number
  y: number
  way: 1 | -1
  home: number
  lane: number
  pace: number
  /** 自己游 / 奔着饵来 / 吓跑了 / 不在水里 */
  mood: 'swim' | 'come' | 'flee' | 'gone'
  /** 多少秒以内不再理会饵 */
  shy: number
}
export type Pond = { from: number; to: number }
export type Angling = {
  phase: 'idle' | 'cast' | 'wait' | 'bite' | 'haul' | 'show'
  t: number
  until: number
  /** 奔着饵来的、咬着的、拉上来的那一条 */
  mate: Swimmer | null
  /** 饵在第几格，竿子朝哪边 */
  hook: number
  dir: 1 | -1
  caught: number
  pond: Pond
  fish: readonly Swimmer[]
}
export type AnglingEvent = 'cast' | 'plop' | 'bite' | 'slip' | 'hook' | 'landed'

/** Moga 的 `art` 是这个数 */
export const BIG = -1
const [FLY, NOTICE, NIBBLE, HOLD, PULL, PULL_BIG, SHOW] = [0.45, 0.45, 0.4, 3, 0.7, 1.5, 1.2]

const swimmer = (body: string, fin: string, belly: string, long = 0): WalkArt => ({ w: 11 + long, h: 7, rects: [
  [0, 1, 2, 5, fin], [2, 2, 1, 3, fin], [3, 1, 7 + long, 5, body], [4, 0, 5 + long, 7, body], [10 + long, 2, 1, 3, body], [4, 5, 5 + long, 1, belly], [5, 0, 3, 1, fin], [8 + long, 2, 1, 1, '#241d33'], [5 + long, 3, 2, 1, fin],
] })
/** 能钓上来的小鱼，都朝右 */
export const FISH: readonly WalkArt[] = [
  swimmer('#ff9d4d', '#e0782c', '#ffd0a0'), swimmer('#ffd66b', '#c98a1c', '#fff0c0'), swimmer('#7fd0b8', '#3f8a78', '#c6f0e2', 2), swimmer('#ff8fb0', '#c9607f', '#ffd3de'), swimmer('#8fb4ff', '#4a6fd0', '#d3e0ff', 3),
]
/** 饵沉到水面下几格；小鱼的嘴在背脊下面第几格 */
export const DEEP = 8
const MOUTH = 3
/** 从正中间到嘴几格 */
const nose = (art: number) => (art === BIG ? 14 : FISH[art].w / 2)

/** 水里都有谁：五条小鱼各占一段，Moga 来回逛 */
export function shoalOf(pond: Pond): Swimmer[] {
  const wide = pond.to - pond.from
  const small = FISH.map((_, art): Swimmer => {
    const home = Math.round(pond.from + wide * ((art + 0.5) / FISH.length))
    const lane = [4, 6, 5, 6, 4][art % 5]
    return { art, x: home, y: lane, way: art % 2 ? -1 : 1, home, lane, pace: 6 + (art * 3) % 5, mood: 'swim', shy: 0 }
  })
  return [...small, { art: BIG, x: Math.round(pond.from + wide * 0.62), y: 0, way: 1, home: pond.from + wide / 2, lane: 0, pace: 7, mood: 'swim', shy: 0 }]
}

export const resting = (pond: Pond): Angling => ({ phase: 'idle', t: 0, until: 0, mate: null, hook: 0, dir: 1, caught: 0, pond, fish: shoalOf(pond) })
const turn = (a: Angling, phase: Angling['phase'], until: number) => { a.phase = phase; a.t = 0; a.until = until }
const inside = ({ pond }: Angling, one: Swimmer, x: number) => Math.max(pond.from + nose(one.art) + 1, Math.min(pond.to - nose(one.art) - 1, x))

/** 咬着的那条松了口，游开。已经拉上来的留在船上，不回水里 */
function free(a: Angling) {
  const one = a.mate
  a.mate = null
  if (!one) return
  one.shy = one.mood === 'gone' ? 3 : 5
  if (one.mood !== 'gone') one.mood = 'flee'
}

/** 小鱼钓走了一条，过一会儿从水底又游上来一条；Moga 只有一条，钓走就没有了 */
function restock(a: Angling, one: Swimmer, dt: number, random: () => number) {
  one.shy -= dt
  if (one.shy > 0) return
  one.x = inside(a, one, one.home + (random() - 0.5) * 30)
  one.y = 14
  one.way = random() < 0.5 ? 1 : -1
  one.shy = 0
  one.mood = 'swim'
}

/** 接着上次玩：Moga 上次就钓上来了 */
export function stowed(a: Angling): void {
  a.caught = 3
  const moga = a.fish[a.fish.length - 1]
  moga.mood = 'gone'
}

/** 按了一下。`from` 是她在第几格，饵丢到前面 `REACH` 格 */
export function pressRod(a: Angling, from: number, dir: 1 | -1): AnglingEvent | null {
  if (a.phase === 'idle' || a.phase === 'show') {
    free(a)
    a.hook = from + REACH * dir
    a.dir = dir
    turn(a, 'cast', FLY)
    return 'cast'
  }
  if (a.phase === 'bite' && a.mate) {
    a.caught += 1
    a.mate.mood = 'gone'
    turn(a, 'haul', a.mate.art === BIG ? PULL_BIG : PULL)
    return 'hook'
  }
  if (a.phase === 'wait') a.until = -1
  return null
}

/** 谁来咬：轮到 Moga 就是它，不然是附近的一条；就在饵跟前的先不算，要看得见它游过来 */
function nearest(a: Angling): Swimmer | null {
  const moga = a.fish[a.fish.length - 1]
  if (a.caught >= 2 && moga.mood !== 'gone') return moga
  const small = a.fish.filter((one) => one.art !== BIG && one.mood !== 'gone')
  const keen = small.filter((one) => one.shy <= 0)
  return !small.length ? null : (keen.length ? keen : small).reduce((best, one) => (Math.abs(Math.abs(one.x - a.hook) - 24) < Math.abs(Math.abs(best.x - a.hook) - 24) ? one : best))
}

/** 奔着饵去：嘴正好停在饵上。返回到了没有 */
function approach(a: Angling, one: Swimmer, dt: number): boolean {
  let side: 1 | -1 = one.x <= a.hook ? 1 : -1
  if (inside(a, one, a.hook - side * nose(one.art)) !== a.hook - side * nose(one.art)) side = side === 1 ? -1 : 1
  const to = a.hook - side * nose(one.art)
  const gap = to - one.x
  // 抖过饵（`until` 是 -1）就来得更快；到跟前慢下来
  const speed = (one.art === BIG ? 42 : 24) * (a.until < 0 ? 1.7 : 1) * (Math.abs(gap) < 7 ? 0.5 : 1)
  const step = Math.min(Math.abs(gap), speed * dt)
  one.x += Math.sign(gap) * step
  const deep = one.art === BIG ? 0 : DEEP - MOUTH
  one.y += Math.sign(deep - one.y) * Math.min(Math.abs(deep - one.y), 5 * dt)
  const there = Math.abs(gap) - step < 0.05
  one.way = there || Math.abs(gap) < 0.6 ? side : gap > 0 ? 1 : -1
  return there
}

/** 没人管它的时候：在自己那一段来回游，偶尔想掉头就掉头 */
function wander(a: Angling, one: Swimmer, dt: number, random: () => number) {
  one.shy = Math.max(0, one.shy - dt)
  if (one.mood === 'flee' && one.shy < 3.8) one.mood = 'swim'
  one.x += one.way * one.pace * (one.mood === 'flee' ? 4 : 1) * dt
  one.y += Math.sign(one.lane - one.y) * Math.min(Math.abs(one.lane - one.y), 3 * dt)
  const kept = inside(a, one, one.x)
  const far = one.art === BIG ? Infinity : 20
  if (kept !== one.x) { one.way = kept > one.x ? 1 : -1; one.x = kept } else if (one.mood === 'swim' && (one.x - one.home) * one.way > far) one.way = one.way === 1 ? -1 : 1
  else if (one.mood === 'swim' && random() < dt * 0.1) one.way = one.way === 1 ? -1 : 1
}

/** 过了 `dt` 秒。`still`：不要自己动的东西，只有奔着饵来的那条会动 */
export function stepRod(a: Angling, dt: number, random: () => number, still = false): AnglingEvent | null {
  for (const one of a.fish) {
    if (one.mood === 'gone') { if (one !== a.mate && one.art !== BIG) restock(a, one, dt, random) } else if (!still && one.mood !== 'come' && one !== a.mate) wander(a, one, dt, random)
  }
  if (a.phase === 'idle') return null
  a.t += dt
  if (a.phase === 'wait') {
    if (!a.mate) {
      if (a.t < a.until) return null
      a.mate = nearest(a)
      if (!a.mate) return null
      a.mate.mood = 'come'
    }
    // 到了先啄两口，再一口咬住
    if (!approach(a, a.mate, dt)) { a.t = 0; return null }
    if (a.t < NIBBLE) return null
    turn(a, 'bite', HOLD)
    return 'bite'
  }
  if (a.t < a.until) return null
  if (a.phase === 'cast') { turn(a, 'wait', NOTICE); return 'plop' }
  if (a.phase === 'bite') {
    if (a.mate) a.mate.way = a.mate.way === 1 ? -1 : 1
    free(a)
    turn(a, 'wait', 0.8)
    return 'slip'
  }
  if (a.phase === 'haul') { turn(a, 'show', SHOW); return 'landed' }
  free(a)
  turn(a, 'idle', 0)
  return null
}

/** 走开了、船靠岸了：收竿 */
export const reelIn = (a: Angling) => { free(a); turn(a, 'idle', 0) }

/* ── 画面：一块小画布，她站在 HER.x 那一格、脸朝右；朝左的时候整块翻过来 ── */
export const ROD_W = 68
export const ROD_H = 50
/** 画布的底比路面低几格 */
export const ROD_UNDER = 12
export const HER = { x: 8, y: ROD_H - ROD_UNDER - 3 } as const
/** 饵落在她前面第几格 */
export const REACH = 42
const SEA = ROD_H - ROD_UNDER
const FLOATER = HER.x + REACH

type Pen = Pick<CanvasRenderingContext2D, 'fillStyle' | 'fillRect' | 'clearRect'>
const [WOOD, LINE, BAIT] = ['#c98d55', '#fff6e6', '#ff6f91']

/** `clock` 是一直在走的秒数，只管水波和抖动。画的时候她总是朝右，朝左的整块翻过来 */
export function paintRod(pen: Pen, a: Angling, clock: number): void {
  const put = (x: number, y: number, w: number, h: number, color: string) => { pen.fillStyle = color; pen.fillRect(Math.round(x), Math.round(y), w, h) }
  pen.clearRect(0, 0, ROD_W, ROD_H)
  const { phase, t, mate } = a
  const big = mate?.art === BIG
  const heavy = phase === 'haul' || phase === 'bite'
  // 从船头那只猫的头顶上伸出去
  const [hand, tip] = [{ x: HER.x + 5, y: HER.y - 8 }, heavy ? { x: HER.x + 26, y: HER.y - 19 } : { x: HER.x + 24, y: HER.y - 27 }]
  // 竿子：直的，或者被扯弯了
  for (let i = 0; i <= 24; i++) {
    const p = i / 24
    put(hand.x + (tip.x - hand.x) * p, hand.y + (tip.y - hand.y) * p - (heavy ? Math.sin(p * Math.PI) * 4 : 0), i < 5 ? 2 : 1, i < 5 ? 2 : 1, i < 5 ? '#7a5230' : WOOD)
  }
  /** 一条小鱼，嘴在 (x, y)，`face` 是头朝哪边 */
  const fish = (x: number, y: number, face: number) => {
    if (!mate || big) return
    const { w: long, rects } = FISH[mate.art]
    for (const [fx, fy, w, h, color] of rects) put(face > 0 ? x - long + fx : x + long - fx - w, y - MOUTH + fy, w, h, color)
  }
  if (phase === 'idle' || phase === 'show') {
    // 线收着，绕在竿头，底下挂着饵
    put(tip.x, tip.y + 1, 1, 3, LINE); put(tip.x - 1, tip.y + 4, 2, 2, BAIT)
    if (phase === 'show' && mate && !big) {
      // 举过头顶给大家看一眼
      const up = HER.y - 25 - Math.round(Math.max(0, 1 - t / 0.2) * -3)
      // 看完往船里一放
      const down = Math.max(0, (t - SHOW + 0.3) / 0.3)
      fish(HER.x + FISH[mate.art].w / 2, up + Math.round(down * down * 24), 1)
      if (!down && t % 0.4 < 0.2) for (const [x, y] of [[-8, -5], [9, -6], [-7, 5], [10, 4]]) put(HER.x + x, up + y, 1, 1, '#ffe39a')
    }
    return
  }
  const flight = phase === 'cast' ? Math.min(1, t / FLY) : 1
  const pulled = phase === 'haul' && !big ? Math.min(1, t / PULL) : 0
  const nibbling = phase === 'wait' && mate !== null && t > 0
  const dip = phase === 'bite' ? 3 + (Math.floor(clock * 12) % 2) : nibbling ? Math.floor(t * 10) % 2 : phase === 'wait' ? Math.floor(clock * 1.6) % 2 : phase === 'haul' && big ? 4 : 0
  const bob = { x: tip.x + (FLOATER - tip.x) * flight, y: tip.y + (SEA - 2 - tip.y) * flight - Math.sin(flight * Math.PI) * 9 + dip }
  /** 饵：丢出去的时候跟着鱼漂飞，进了水往下沉，咬住了就跟着鱼上来 */
  const sunk = phase === 'cast' ? 2 : phase === 'wait' && !mate ? Math.min(DEEP + 2, 2 + t * 18) : DEEP + 2
  const bait = pulled
    ? { x: FLOATER + (HER.x + 6 - FLOATER) * pulled, y: SEA + DEEP + (HER.y - 25 - SEA - DEEP) * pulled - Math.sin(pulled * Math.PI) * 6 }
    : { x: bob.x, y: SEA - 2 + sunk + (phase === 'cast' ? bob.y - SEA + 2 : nibbling ? Math.floor(t * 10) % 2 : 0) }
  const end = pulled ? bait : bob
  const slack = heavy ? 0 : 5
  for (let i = 0; i <= 26; i++) {
    const p = i / 26
    const y = tip.y + (end.y - tip.y) * p + Math.sin(p * Math.PI) * slack
    if (pulled || y < SEA + 1) put(tip.x + (end.x - tip.x) * p, y, 1, 1, LINE)
  }
  if (pulled) { fish(bait.x, bait.y, (mate?.way ?? 1) * a.dir); return }
  // 水底下那一截线，和线头上的饵
  if (phase !== 'cast') for (let y = SEA + 1; y < bait.y; y++) put(FLOATER, y, 1, 1, '#a9d8ee')
  if (phase !== 'haul') { put(bait.x - 1, bait.y, 2, 2, BAIT); put(bait.x, bait.y - 1, 2, 1, BAIT) }
  put(bob.x - 1, bob.y, 3, 1, '#f0504f'); put(bob.x - 1, bob.y + 1, 3, 2, '#fff6e6'); put(bob.x, bob.y - 1, 1, 1, '#f0504f')
  if (phase === 'cast') return
  const ring = phase === 'bite' ? 3 + (Math.floor(clock * 8) % 3) * 2 : 3 + (Math.floor(clock * 1.6) % 2)
  put(FLOATER - ring - 1, SEA, 3, 1, '#d9f3ff'); put(FLOATER + ring - 1, SEA, 3, 1, '#d9f3ff')
  if (phase === 'bite') { const y = SEA - 17 + (Math.floor(clock * 6) % 2); put(FLOATER - 2, y - 1, 5, 11, '#241d33'); put(FLOATER - 1, y, 3, 5, '#ffc22e'); put(FLOATER - 1, y + 7, 3, 2, '#ffc22e') }
}
