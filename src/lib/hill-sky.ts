import type { Rect, WalkArt } from './walk-art'

/**
 * 最后一幕头顶那片天：月亮、慢慢飘的云、隔一会儿划过去的流星。
 * 月亮就是陪她走完第一幕的那一个，到这儿离得近了，看着大一圈。
 */
const [LIT, DIM] = ['#ffe9b0', '#f2cc78']

/** 直径 26 格的圆月，几块深一点的坑 */
export const FULL_MOON: WalkArt = (() => {
  const size = 26
  const rects: Rect[] = []
  for (let y = 0; y < size; y++) {
    const half = Math.round(Math.sqrt((size / 2) ** 2 - (y + 0.5 - size / 2) ** 2))
    rects.push([size / 2 - half, y, half * 2, 1, LIT])
  }
  return {
    w: size,
    h: size,
    rects: [...rects,
      [6, 6, 5, 1, DIM], [5, 7, 7, 3, DIM], [6, 10, 5, 1, DIM],
      [16, 4, 3, 2, DIM], [17, 11, 5, 1, DIM], [16, 12, 7, 4, DIM], [17, 16, 5, 1, DIM],
      [8, 16, 4, 1, DIM], [7, 17, 6, 2, DIM], [8, 19, 4, 1, DIM], [14, 21, 3, 2, DIM], [3, 13, 2, 2, DIM]],
  }
})()

/** 一朵云：几层叠起来的平块，每一行 [从第几格起, 宽]；上半截亮一点 */
const cloud = (rows: readonly (readonly [x: number, w: number])[], top: string, low: string): WalkArt => ({
  w: Math.max(...rows.map(([x, w]) => x + w)),
  h: rows.length * 2,
  rects: rows.map(([x, w], i) => [x, i * 2, w, 2, i < rows.length / 2 ? top : low] as Rect),
})
const NEAR = ['#4456a6', '#3a4a94'] as const
const FAR = ['#33408a', '#2e3a80'] as const

/** 几朵云：离顶上多高（占天空的百分比）、飘完一趟几秒、现在飘到哪（秒） */
export const CLOUDS: readonly { art: WalkArt; top: number; seconds: number; from: number; near?: true }[] = [
  { art: cloud([[14, 14], [8, 26], [3, 40], [0, 50]], ...FAR), top: 3, seconds: 170, from: 60 },
  { art: cloud([[20, 12], [12, 26], [6, 46], [0, 60], [4, 48]], ...NEAR), top: 9, seconds: 120, from: 20, near: true },
  { art: cloud([[6, 12], [2, 24], [0, 32]], ...FAR), top: 17, seconds: 210, from: 150 },
  { art: cloud([[10, 16], [4, 30], [0, 42], [6, 28]], ...NEAR), top: 21, seconds: 140, from: 98, near: true },
  { art: cloud([[8, 10], [3, 22], [0, 30]], ...FAR), top: 38, seconds: 190, from: 25 },
]

/** 流星：从天上哪儿划起（百分比）、隔几秒来一颗、错开几秒 */
export const METEORS: readonly { left: number; top: number; every: number; wait: number }[] = [
  { left: 88, top: 4, every: 13, wait: 3 },
  { left: 58, top: 1, every: 19, wait: 9 },
  { left: 98, top: 16, every: 29, wait: 21 },
]
