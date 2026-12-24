import type { Rect } from './walk-art'

/**
 * 站在船上钓鱼：按一下甩竿，鱼漂沉下去再按一下，鱼就上来了。
 * 没有钓不上来这回事：按早了只会把鱼逗得快一点过来，按晚了鱼松口游一圈，过一会儿又来咬。
 * 前两条是小鱼，第三条就是 Moga；往后偶尔还会再来。时间单位是秒，随机数从外面给，好测。
 */
export type Angling = { phase: 'idle' | 'cast' | 'wait' | 'bite' | 'haul' | 'show'; t: number; until: number; fish: number; caught: number }
export type AnglingEvent = 'cast' | 'plop' | 'bite' | 'slip' | 'hook' | 'landed'

/** 钓上来的是它的时候，`fish` 是这个数 */
export const BIG = -1
const [FLY, HOLD, PULL, PULL_BIG, SHOW] = [0.45, 2.4, 0.6, 1.5, 1.2]

export const resting = (): Angling => ({ phase: 'idle', t: 0, until: 0, fish: 0, caught: 0 })
const turn = (a: Angling, phase: Angling['phase'], until: number) => { a.phase = phase; a.t = 0; a.until = until }

/** 按了一下 */
export function pressRod(a: Angling): AnglingEvent | null {
  if (a.phase === 'idle' || a.phase === 'show') { turn(a, 'cast', FLY); return 'cast' }
  if (a.phase === 'bite') { a.caught += 1; turn(a, 'haul', a.fish === BIG ? PULL_BIG : PULL); return 'hook' }
  if (a.phase === 'wait') a.until = Math.min(a.until, Math.max(a.t + 0.25, a.until - 0.5))
  return null
}

/** 过了 `dt` 秒 */
export function stepRod(a: Angling, dt: number, random: () => number): AnglingEvent | null {
  if (a.phase === 'idle') return null
  a.t += dt
  if (a.t < a.until) return null
  if (a.phase === 'cast') { turn(a, 'wait', 1.1 + random() * 1.6); return 'plop' }
  if (a.phase === 'wait') {
    a.fish = a.caught === 2 || (a.caught > 2 && random() < 0.2) ? BIG : Math.floor(random() * FISH.length)
    turn(a, 'bite', HOLD)
    return 'bite'
  }
  if (a.phase === 'bite') { turn(a, 'wait', 0.8 + random()); return 'slip' }
  if (a.phase === 'haul') { turn(a, 'show', SHOW); return 'landed' }
  turn(a, 'idle', 0)
  return null
}

/** 走开了、船靠岸了：收竿 */
export const reelIn = (a: Angling) => { turn(a, 'idle', 0) }

/* ── 画面：一块小画布，她站在 HER.x 那一格、脸朝右；朝左的时候整块翻过来 ── */
export const ROD_W = 60
export const ROD_H = 46
/** 画布的底比路面低几格 */
export const ROD_UNDER = 8
export const HER = { x: 8, y: ROD_H - ROD_UNDER - 3 } as const
/** 鱼漂落在她前面第几格 */
export const REACH = 34
const SEA = ROD_H - ROD_UNDER
const FLOATER = HER.x + REACH

const swimmer = (body: string, fin: string, belly: string, long = 0): readonly Rect[] => [
  [0, 1, 2, 5, fin], [2, 2, 1, 3, fin], [3, 1, 7 + long, 5, body], [4, 0, 5 + long, 7, body], [10 + long, 2, 1, 3, body], [4, 5, 5 + long, 1, belly], [5, 0, 3, 1, fin], [8 + long, 2, 1, 1, '#241d33'], [5 + long, 3, 2, 1, fin],
]
/** 能钓上来的小鱼，都朝右 */
export const FISH: readonly (readonly Rect[])[] = [
  swimmer('#ff9d4d', '#e0782c', '#ffd0a0'), swimmer('#ffd66b', '#c98a1c', '#fff0c0'), swimmer('#7fd0b8', '#3f8a78', '#c6f0e2', 2), swimmer('#ff8fb0', '#c9607f', '#ffd3de'), swimmer('#8fb4ff', '#4a6fd0', '#d3e0ff', 3),
]

type Pen = Pick<CanvasRenderingContext2D, 'fillStyle' | 'fillRect' | 'clearRect'>
const [WOOD, LINE] = ['#c98d55', '#fff6e6']

/** `clock` 是一直在走的秒数，只管水波和抖动 */
export function paintRod(pen: Pen, a: Angling, clock: number): void {
  const put = (x: number, y: number, w: number, h: number, color: string) => { pen.fillStyle = color; pen.fillRect(Math.round(x), Math.round(y), w, h) }
  pen.clearRect(0, 0, ROD_W, ROD_H)
  const { phase, t } = a
  const heavy = phase === 'haul' || phase === 'bite'
  // 从船头那只猫的头顶上伸出去
  const [hand, tip] = [{ x: HER.x + 5, y: HER.y - 8 }, heavy ? { x: HER.x + 26, y: HER.y - 19 } : { x: HER.x + 24, y: HER.y - 27 }]
  // 竿子：直的，或者被扯弯了
  for (let i = 0; i <= 24; i++) {
    const p = i / 24
    put(hand.x + (tip.x - hand.x) * p, hand.y + (tip.y - hand.y) * p - (heavy ? Math.sin(p * Math.PI) * 4 : 0), i < 5 ? 2 : 1, i < 5 ? 2 : 1, i < 5 ? '#7a5230' : WOOD)
  }
  if (phase === 'idle' || phase === 'show') {
    // 线收着，绕在竿头
    put(tip.x, tip.y + 1, 1, 3, LINE)
    if (phase === 'show' && a.fish !== BIG) {
      // 举过头顶给大家看一眼
      const up = HER.y - 28 - Math.round(Math.max(0, 1 - t / 0.2) * -3)
      for (const [x, y, w, h, color] of FISH[a.fish]) put(HER.x - 5 + x, up + y, w, h, color)
      if (t % 0.4 < 0.2) for (const [x, y] of [[-8, -2], [9, -3], [-7, 8], [10, 7]]) put(HER.x + x, up + y, 1, 1, '#ffe39a')
    }
    return
  }
  const flight = phase === 'cast' ? Math.min(1, t / FLY) : 1
  const pulled = phase === 'haul' && a.fish !== BIG ? Math.min(1, t / PULL) : 0
  const dip = phase === 'bite' ? 3 + (Math.floor(clock * 12) % 2) : phase === 'wait' ? Math.floor(clock * 1.6) % 2 : phase === 'haul' && a.fish === BIG ? 4 : 0
  const bob = pulled
    ? { x: FLOATER + (HER.x - FLOATER) * pulled, y: SEA + (HER.y - 24 - SEA) * pulled - Math.sin(pulled * Math.PI) * 9 }
    : { x: tip.x + (FLOATER - tip.x) * flight, y: tip.y + (SEA - 2 - tip.y) * flight - Math.sin(flight * Math.PI) * 9 + dip }
  const slack = heavy ? 0 : 5
  for (let i = 0; i <= 26; i++) {
    const p = i / 26
    const y = tip.y + (bob.y - tip.y) * p + Math.sin(p * Math.PI) * slack
    if (y < SEA + 1) put(tip.x + (bob.x - tip.x) * p, y, 1, 1, LINE)
  }
  if (pulled) { for (const [x, y, w, h, color] of FISH[a.fish]) put(bob.x - 5 + x, bob.y + y, w, h, color); return }
  if (phase === 'wait' && a.until - t < 0.9) {
    // 鱼影子凑过来了
    const near = (a.until - t) / 0.9
    put(FLOATER + 2 + near * 13, SEA + 5, 7, 2, '#174a6e'); put(FLOATER + 9 + near * 13, SEA + 4, 2, 4, '#174a6e')
  }
  put(bob.x - 1, bob.y, 3, 1, '#f0504f'); put(bob.x - 1, bob.y + 1, 3, 2, '#fff6e6'); put(bob.x, bob.y - 1, 1, 1, '#f0504f')
  if (phase === 'cast') return
  // 盖住鱼漂沉在水里的那一截，再画一圈水纹
  if (dip > 2) put(bob.x - 1, SEA, 3, 5, '#4aa3c7')
  const ring = phase === 'bite' ? 3 + (Math.floor(clock * 8) % 3) * 2 : 3 + (Math.floor(clock * 1.6) % 2)
  put(FLOATER - ring - 1, SEA, 3, 1, '#d9f3ff'); put(FLOATER + ring - 1, SEA, 3, 1, '#d9f3ff')
  if (phase === 'bite') { const y = SEA - 17 + (Math.floor(clock * 6) % 2); put(FLOATER - 2, y - 1, 5, 11, '#241d33'); put(FLOATER - 1, y, 3, 5, '#ffc22e'); put(FLOATER - 1, y + 7, 3, 2, '#ffc22e') }
}
