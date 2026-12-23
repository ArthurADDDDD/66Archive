import { eraColors } from '@/config/site'
import type { Rect } from './walk-art'

/**
 * 时光隧道里的画：没有找到画面的那几段，每件一颗回忆泡泡（有画面的在 trip-clips.ts）。键是大事件里那张卡的 id，文字也取自那张卡。
 * 全是照着事情重新画的，不放原图。
 */
export type TunnelArt = { w: number; h: number; rects: readonly Rect[] }

const CREAM = '#fff6e6'
const INK = '#241d33'
const LAMP = eraColors.video
const GOLD = '#ffc22e'
const RED = '#ff6b6b'
const SKY = '#7fc4e8'
const WOOD = '#a9713f'
const BARK = '#7a5230'
const PINK = '#ff8fb0'
const STEEL = '#a9b1c9'
const SLATE = '#6f7799'

export const TUNNEL_ART: Record<string, TunnelArt> = {
  // 建筑学院：绘图板、丁字尺和一个小模型
  'tsinghua-arch': {
    w: 36, h: 28,
    rects: [
      [2, 10, 26, 14, CREAM], [2, 23, 26, 1, STEEL], [5, 13, 12, 8, SKY], [6, 14, 10, 6, CREAM], [11, 14, 1, 4, SKY], [6, 17, 4, 1, SKY], [19, 13, 1, 8, SKY], [19, 17, 6, 1, SKY],
      [1, 21, 28, 1, WOOD], [26, 8, 2, 15, WOOD], [4, 24, 2, 4, BARK], [24, 24, 2, 4, BARK],
      [30, 20, 6, 8, LAMP], [29, 18, 8, 2, RED], [31, 16, 4, 2, RED], [32, 24, 2, 4, BARK],
      [8, 2, 10, 2, STEEL], [8, 4, 2, 5, STEEL], [5, 8, 6, 2, LAMP],
    ],
  },
}

/**
 * 三个时期的门口，各挂一块「山寨台标」：一条裤子、一条戴拳套的胖鱼、一个穿鞋跳舞的音符。
 * 图形是重新设计的玩笑，不描任何一家的标志；字在 SITE_COPY.texts 里。
 */
export const GATE_ART = {
  pants: {
    w: 24, h: 24,
    rects: [
      [3, 1, 18, 3, '#2f7fd0'], [3, 1, 18, 1, '#7cc0f5'], [2, 4, 20, 6, '#3f97e6'], [2, 10, 9, 12, '#3f97e6'], [13, 10, 9, 12, '#3f97e6'], [11, 4, 2, 8, '#2f7fd0'], [2, 21, 9, 2, PINK], [13, 21, 9, 2, PINK],
      [4, 11, 1, 1, CREAM], [4, 11, 2, 7, CREAM], [6, 12, 1, 5, CREAM], [7, 13, 1, 3, CREAM], [8, 14, 1, 1, CREAM], [15, 6, 5, 1, CREAM],
    ],
  },
  fish: {
    w: 34, h: 24,
    rects: [
      [8, 4, 16, 16, '#ff8a3c'], [6, 7, 20, 10, '#ff8a3c'], [10, 2, 10, 2, '#ff8a3c'], [9, 15, 14, 5, '#ffd9a8'], [12, 0, 6, 2, '#e0642a'], [2, 6, 4, 4, '#e0642a'], [2, 14, 4, 4, '#e0642a'], [4, 9, 4, 6, '#e0642a'],
      [18, 6, 5, 5, CREAM], [20, 8, 2, 2, INK], [17, 4, 6, 1, INK], [20, 14, 5, 1, INK], [15, 12, 2, 1, PINK],
      [27, 9, 6, 6, RED], [26, 10, 8, 4, RED], [28, 10, 2, 1, CREAM], [25, 12, 2, 3, CREAM], [10, 18, 6, 5, RED], [11, 19, 2, 1, CREAM],
    ],
  },
  note: {
    w: 26, h: 26,
    rects: [
      [12, 1, 3, 15, CREAM], [15, 1, 4, 3, CREAM], [18, 3, 4, 3, CREAM], [20, 5, 3, 4, CREAM], [5, 11, 9, 9, CREAM], [4, 13, 11, 5, CREAM], [7, 14, 1, 2, INK], [11, 14, 1, 2, INK], [8, 17, 3, 1, INK], [5, 16, 2, 1, PINK], [12, 16, 2, 1, PINK],
      [6, 20, 1, 3, CREAM], [12, 20, 1, 3, CREAM], [3, 23, 5, 2, '#4fd3d8'], [11, 22, 5, 2, RED], [1, 10, 2, 1, '#4fd3d8'], [0, 13, 2, 1, '#4fd3d8'], [18, 13, 2, 1, RED], [18, 16, 3, 1, RED],
    ],
  },
} as const satisfies Record<string, TunnelArt>

/** 钟面，17×17；指针由程序画 */
export const CLOCK_FACE: TunnelArt = {
  w: 17, h: 17,
  rects: [
    [5, 0, 7, 17, GOLD], [3, 1, 11, 15, GOLD], [1, 3, 15, 11, GOLD], [0, 5, 17, 7, GOLD],
    [5, 1, 7, 15, CREAM], [3, 3, 11, 11, CREAM], [2, 4, 13, 9, CREAM], [1, 5, 15, 7, CREAM],
    [8, 2, 1, 1, INK], [8, 14, 1, 1, INK], [2, 8, 1, 1, INK], [14, 8, 1, 1, INK],
  ],
}

/** 一家人坐的那只抽屉：先画里面，人坐进去，再画前面的面板 */
export const DRAWER = {
  w: 76,
  back: [[3, 0, 70, 6, '#4d3119'], [0, 0, 3, 8, '#e8b27a'], [73, 0, 3, 8, '#e8b27a']] as readonly Rect[],
  front: [
    [0, 4, 76, 15, '#c98d55'], [0, 4, 76, 2, '#e8b27a'], [0, 17, 76, 2, '#7a5230'], [4, 8, 68, 7, WOOD], [33, 10, 10, 3, LAMP], [33, 12, 10, 1, '#d99f26'],
    [-3, -2, 2, 12, SLATE], [-6, -8, 8, 6, LAMP], [-5, -7, 3, 3, CREAM],
  ] as readonly Rect[],
}
