import type { Rect, WalkArt } from './walk-art'

/**
 * 最后一幕山坡上的杏树。
 *
 * 奶奶家院子里有一棵陪她一起长大的杏树，2018 年枯了、被放倒了；6 月 21 日那场《我的童年》里她很舍不得，
 * 说「小的时候你感觉树这东西，永远都不会死的」（BV17s41177AL 3:31 起）。在这儿它一直开着花。
 * 没有它的照片，是照杏花的样子画的：先开花后长叶，分叉低，花白里透粉，花萼发红。
 */
const BARK = '#5b3a29'
const BARK_LIT = '#8a5a3a'
const PETAL = '#fff1f3'
const BLUSH = '#ffc9d6'
const SHADE = '#e79bb2'
const BUD = '#c2566a'

/** 树干和大枝：从下往上，[x, y, 宽, 高] */
const WOOD: readonly (readonly [number, number, number, number])[] = [
  [25, 47, 10, 3], [26, 43, 8, 4], [27, 36, 6, 7], [26, 33, 8, 3],
  // 左枝
  [23, 31, 5, 3], [20, 28, 5, 3], [17, 25, 4, 3], [14, 22, 4, 3], [11, 19, 4, 3], [9, 16, 3, 3], [20, 23, 3, 5], [21, 18, 2, 5],
  // 中枝
  [29, 28, 4, 5], [30, 22, 3, 6], [29, 16, 3, 6], [30, 10, 2, 6],
  // 右枝
  [33, 31, 5, 3], [37, 28, 5, 3], [41, 25, 4, 3], [44, 22, 4, 3], [47, 19, 3, 3], [40, 20, 2, 5], [41, 15, 2, 5],
]
/** 一团一团的花：[圆心 x, y, 横半径, 纵半径] */
const CLUSTERS: readonly (readonly [number, number, number, number])[] = [
  [9, 19, 8, 5], [18, 12, 9, 6], [30, 8, 10, 6], [42, 12, 9, 6], [51, 19, 7, 5], [24, 19, 6, 4], [37, 20, 6, 4], [14, 26, 5, 3], [47, 27, 5, 3],
]

export const APRICOT: WalkArt = (() => {
  const w = 60
  const h = 50
  const grid: (string | null)[][] = Array.from({ length: h }, () => Array.from({ length: w }, () => null))
  const dot = (x: number, y: number, color: string) => { if (x >= 0 && x < w && y >= 0 && y < h) grid[y][x] = color }
  for (const [x, y, width, height] of WOOD) for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) dot(x + i, y + j, i === 0 ? BARK_LIT : BARK)
  // 每一格花按位置定深浅：上面受光、底下带粉，边上零零碎碎，枝子才透得出来
  const noise = (x: number, y: number) => ((x * 73 + y * 151 + ((x * y) % 17) * 29) % 100) / 100
  for (const [cx, cy, rx, ry] of CLUSTERS) {
    for (let y = cy - ry; y <= cy + ry; y++) {
      for (let x = cx - rx; x <= cx + rx; x++) {
        const far = ((x - cx) / (rx + 0.5)) ** 2 + ((y - cy) / (ry + 0.5)) ** 2
        const n = noise(x >> 1, y >> 1)
        if (far > 1 || (far > 0.55 && n > 0.72)) continue
        const low = (y - cy) / ry
        dot(x, y, noise(x + 7, y + 3) > 0.965 ? BUD : low > 0.45 + n * 0.3 ? SHADE : low > -0.25 + n * 0.5 ? BLUSH : PETAL)
      }
    }
  }
  const rects: Rect[] = []
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const color = grid[y][x]
      if (!color) continue
      let run = 1
      while (grid[y][x + run] === color) run++
      rects.push([x, y, run, 1, color])
      x += run - 1
    }
  }
  return { w, h, rects: rects.sort((a, b) => (a[4] < b[4] ? -1 : a[4] > b[4] ? 1 : 0)) }
})()

/** 飘着的花瓣：从树的哪儿掉（格）、往右飘多远、飘几秒、错开几秒、粉一点还是白一点 */
export const PETALS: readonly { x: number; y: number; drift: number; fall: number; wait: number; blush: boolean }[] = [
  { x: 8, y: 26, drift: 14, fall: 9, wait: 0, blush: false },
  { x: 16, y: 30, drift: 26, fall: 12, wait: 5, blush: true },
  { x: 24, y: 24, drift: 40, fall: 14, wait: 9, blush: false },
  { x: 33, y: 24, drift: 22, fall: 10, wait: 3, blush: true },
  { x: 41, y: 25, drift: 58, fall: 16, wait: 12, blush: false },
  { x: 47, y: 30, drift: 34, fall: 11, wait: 7, blush: false },
  { x: 54, y: 24, drift: 72, fall: 18, wait: 2, blush: true },
]
/** 树底下落了一地的：[x, y]，一格一格 */
export const FALLEN: readonly (readonly [number, number])[] = [[2, 1], [9, 3], [15, 0], [21, 2], [38, 1], [43, 3], [49, 0], [56, 2], [63, 3], [70, 1]]

/** 从天上掉下来的那颗鱼丸：白白胖胖，咧着嘴 */
export const FISHBALL: WalkArt = {
  w: 9,
  h: 9,
  rects: [
    [2, 0, 5, 9, '#26316f'], [0, 2, 9, 5, '#26316f'], [1, 1, 7, 7, '#26316f'],
    [2, 1, 5, 7, '#fff6e6'], [1, 2, 7, 5, '#fff6e6'], [2, 7, 5, 1, '#d9c9b0'], [7, 3, 1, 4, '#d9c9b0'], [2, 2, 2, 1, '#ffffff'],
    [3, 3, 1, 2, '#241d33'], [6, 3, 1, 2, '#241d33'], [4, 5, 2, 1, '#e8756b'],
  ],
}

/**
 * 发光的气球：透明的一只球，里头绕着一圈圈小灯，蓝的紫的。
 * [x, y]，从里往外、一颗一颗亮；球 19 格宽，下面一根绳子。
 */
export const BALLOON = {
  w: 19,
  h: 38,
  shell: [[6, 0, 7, 1], [4, 1, 2, 1], [13, 1, 2, 1], [3, 2, 1, 1], [15, 2, 1, 1], [2, 3, 1, 1], [16, 3, 1, 1], [1, 4, 1, 2], [17, 4, 1, 2], [0, 6, 1, 7], [18, 6, 1, 7], [1, 13, 1, 2], [17, 13, 1, 2], [2, 15, 1, 1], [16, 15, 1, 1], [3, 16, 1, 1], [15, 16, 1, 1], [4, 17, 2, 1], [13, 17, 2, 1], [6, 18, 7, 1], [8, 19, 3, 1], [9, 20, 1, 5], [10, 25, 1, 5], [9, 30, 1, 4], [8, 34, 1, 4]] as readonly (readonly [number, number, number, number])[],
  glass: [[6, 1, 7, 17], [4, 2, 11, 15], [3, 3, 13, 13], [2, 4, 15, 11], [1, 6, 17, 7]] as readonly (readonly [number, number, number, number])[],
  lights: [[9, 21], [9, 17], [7, 15], [11, 14], [13, 12], [5, 12], [3, 9], [8, 11], [11, 10], [15, 8], [13, 5], [6, 8], [9, 6], [4, 5], [10, 3], [7, 3], [12, 15], [10, 27]] as readonly (readonly [number, number])[],
} as const
