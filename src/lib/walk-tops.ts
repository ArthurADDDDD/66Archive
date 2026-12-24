import type { WalkArt } from './walk-art'

/** 一件东西顶上站得住人的一截：左右两头在它自己的第几格，离它底下几格 */
export type Top = { from: number; to: number; top: number }

/** 高低差不超过这么多，算同一片顶 */
const EVEN = 2
/** 至少这么宽才站得住，至少这么高才值得跳 */
const [WIDE, HIGH] = [5, 7]
const known = new WeakMap<WalkArt, readonly Top[]>()

/** 顺着轮廓找出所有平一点的顶：房顶、树冠、灯罩、桌面，画成什么样就站在哪儿，不用另外记 */
export function topsOf(art: WalkArt): readonly Top[] {
  const had = known.get(art)
  if (had) return had
  const height = new Array<number>(art.w).fill(0)
  for (const [x, y, w] of art.rects) {
    for (let i = Math.max(0, Math.floor(x)); i < Math.min(art.w, x + w); i++) height[i] = Math.max(height[i], art.h - y)
  }
  const tops: Top[] = []
  for (let from = 0; from < art.w;) {
    let [low, high, to] = [height[from], height[from], from + 1]
    while (to < art.w && Math.max(high, height[to]) - Math.min(low, height[to]) <= EVEN) {
      low = Math.min(low, height[to])
      high = Math.max(high, height[to])
      to += 1
    }
    if (to - from >= WIDE && high >= HIGH) tops.push({ from, to, top: high })
    from = to
  }
  known.set(art, tops)
  return tops
}
