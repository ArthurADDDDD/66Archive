import { eraColors } from '@/config/site'
import { spriteCells, type SpriteName } from './pixel-art'
import type { Rect } from './walk-art'

/**
 * 时光隧道里的画：路上没走到的那些事，每件一颗回忆泡泡。键是大事件里那张卡的 id，文字也取自那张卡。
 * 全是照着事情重新画的，不放原图。
 */
export type TunnelArt = { w: number; h: number; rects: readonly Rect[] }

const CREAM = '#fff6e6'
const INK = '#241d33'
const LAMP = eraColors.video
const GOLD = '#ffc22e'
const RED = '#ff6b6b'
const WINE = '#c23a3a'
const SKY = '#7fc4e8'
const SEA = '#3f8fc4'
const LEAF = '#5fae7d'
const PINE = '#3f8a63'
const WOOD = '#a9713f'
const BARK = '#7a5230'
const PINK = '#ff8fb0'
const STEEL = '#a9b1c9'
const SLATE = '#6f7799'

const SKIN: Record<string, string> = { K: INK, S: '#ffdcc4', E: INK, W: CREAM, Y: GOLD, B: '#4fa3d8' }
const map = (rows: readonly string[], dx: number, dy: number, colors: Record<string, string>): Rect[] =>
  rows.flatMap((row, y) => [...row].flatMap((cell, x) => (cell === '.' ? [] : [[x + dx, y + dy, 1, 1, colors[cell]] as Rect])))

/** 只露出上半身：从头顶往下数 `rows` 行 */
const bust = (who: SpriteName, dx: number, dy: number, rows = 99): Rect[] =>
  spriteCells(who, 'stand', CREAM).filter(([, y]) => y < rows).map(([x, y, color]) => [x + dx, y + dy, 1, 1, color] as Rect)

/** 一阶一阶往上收的山 */
const hill = (cx: number, top: number, bottom: number, grow: number, color: string): Rect[] =>
  Array.from({ length: Math.ceil((bottom - top) / 2) }, (_, i) => [cx - 1 - i * grow, top + i * 2, 2 + i * grow * 2, 2, color] as Rect)

const GIRL = ['.KKKKKK.', 'KKKKKKKK', 'KKSSSSKK', 'KKESSEKK', 'KKSSSSKK', 'K.YYYY.K', '.YYYYYY.', '..S..S..', '..W..W..']
const BOY = ['..KKKK..', '.KKKKKK.', '.KSSSSK.', '.SESSES.', '.SSSSSS.', '..BBBB..', '.BBBBBB.', '..S..S..', '..W..W..']

export const TUNNEL_ART: Record<string, TunnelArt> = {
  // 小时候：姐弟俩守着一台大脑袋电脑
  'maplestory-memory': {
    w: 36, h: 24,
    rects: [
      [9, 2, 18, 14, '#d9d2c0'], [11, 4, 14, 9, '#7ec8e3'], [11, 11, 14, 2, LEAF], [16, 5, 4, 1, '#ff8a3c'], [15, 6, 6, 3, '#ff8a3c'], [17, 9, 2, 2, BARK], [14, 16, 8, 2, '#aaa392'],
      [7, 18, 22, 2, WOOD], [8, 20, 2, 4, BARK], [26, 20, 2, 4, BARK],
      ...map(GIRL, 0, 15, SKIN), ...map(BOY, 28, 15, SKIN),
    ],
  },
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
  // 去台湾交换：一架飞机穿过云
  'taiwan-2013': {
    w: 38, h: 22,
    rects: [
      [6, 8, 26, 6, CREAM], [32, 9, 3, 4, CREAM], [35, 11, 1, 2, CREAM], [8, 14, 22, 1, STEEL], [2, 2, 5, 7, SEA], [5, 6, 4, 4, SEA], [30, 9, 3, 2, SKY],
      ...[11, 15, 19, 23, 27].map((x) => [x, 10, 2, 2, SKY] as Rect), [14, 13, 9, 3, SEA], [11, 16, 8, 2, SEA], [9, 18, 5, 2, SEA],
      [24, 18, 12, 3, '#c3cbe4'], [27, 16, 6, 2, '#c3cbe4'], [18, 1, 9, 2, '#c3cbe4'],
    ],
  },
  // 第一次过周年：一根蜡烛的蛋糕
  'anniversary-2016-live': {
    w: 28, h: 28,
    rects: [
      [12, 1, 4, 5, '#ff8a3c'], [13, 2, 2, 3, GOLD], [13, 6, 2, 6, SKY], [6, 12, 16, 7, CREAM], [6, 12, 16, 2, PINK], [7, 14, 2, 2, PINK], [12, 14, 2, 3, PINK], [18, 14, 2, 2, PINK],
      [2, 19, 24, 7, '#ffe3a3'], [2, 19, 24, 2, RED], [4, 21, 2, 2, RED], [10, 21, 2, 2, RED], [16, 21, 2, 2, RED], [22, 21, 2, 2, RED], [0, 26, 28, 2, STEEL],
    ],
  },
  // 几何冲刺：方块跳过一排尖刺
  'geometry-dash-2017': {
    w: 38, h: 26,
    rects: [
      [0, 23, 38, 3, SEA], [0, 23, 38, 1, SKY],
      ...[14, 21, 28].flatMap((x) => [[x + 2, 17, 2, 2, CREAM], [x + 1, 19, 4, 2, CREAM], [x, 21, 6, 2, CREAM]] as Rect[]),
      [16, 2, 11, 11, INK], [17, 3, 9, 9, GOLD], [19, 5, 2, 2, INK], [23, 5, 2, 2, INK], [19, 9, 6, 1, INK],
      [10, 8, 4, 2, LAMP], [6, 12, 4, 2, LAMP], [2, 16, 4, 2, LAMP], [33, 4, 2, 2, PINK],
    ],
  },
  // 去京都：鸟居和月亮
  'morimi-2017': {
    w: 34, h: 30,
    rects: [
      [24, 0, 6, 6, '#ffe3a3'], [23, 1, 8, 4, '#ffe3a3'],
      [0, 5, 34, 3, WINE], [2, 8, 30, 2, RED], [4, 14, 26, 2, RED], [15, 10, 4, 4, INK], [7, 10, 4, 18, RED], [23, 10, 4, 18, RED], [6, 26, 6, 3, SLATE], [22, 26, 6, 3, SLATE],
      [13, 27, 8, 1, STEEL], [12, 29, 10, 1, STEEL],
    ],
  },
  // 第一次吃到鸡
  'first-chicken-2017': {
    w: 32, h: 26,
    rects: [
      [9, 0, 1, 3, STEEL], [10, 2, 1, 3, STEEL], [16, 0, 1, 3, STEEL], [15, 2, 1, 3, STEEL], [22, 1, 1, 3, STEEL], [23, 3, 1, 3, STEEL],
      [8, 9, 16, 11, '#d98a3d'], [6, 12, 20, 8, '#d98a3d'], [10, 8, 11, 2, '#eeb067'], [9, 11, 5, 2, '#eeb067'], [22, 14, 4, 5, '#b86b28'], [26, 12, 3, 3, '#b86b28'], [28, 10, 3, 3, CREAM],
      [2, 20, 28, 2, CREAM], [4, 22, 24, 2, STEEL], [4, 18, 4, 2, LEAF], [24, 18, 4, 2, LEAF],
    ],
  },
  // 抡大锤：坐在锅里爬山
  'getting-over-it': {
    w: 36, h: 32,
    rects: [
      [20, 14, 16, 18, SLATE], [24, 9, 12, 5, SLATE], [28, 5, 8, 4, SLATE], [20, 14, 16, 1, STEEL], [24, 9, 12, 1, STEEL], [28, 5, 8, 1, STEEL], [0, 28, 20, 4, SLATE], [0, 28, 20, 1, STEEL],
      ...bust('nvliu', 2, 6, 13), [2, 18, 14, 2, '#8590ad'], [3, 20, 12, 7, '#454e70'], [5, 27, 8, 1, '#454e70'],
      ...Array.from({ length: 9 }, (_, i) => [13 + i, 18 - i, 2, 1, WOOD] as Rect), [20, 4, 3, 7, STEEL], [19, 5, 5, 5, STEEL],
    ],
  },
  // Celeste：一座要爬很多很多次的雪山
  'celeste-chronicle': {
    w: 38, h: 30,
    rects: [
      ...hill(28, 14, 30, 2, '#4a5a96'), ...hill(16, 6, 30, 2, SLATE), ...hill(16, 6, 14, 2, CREAM), [10, 14, 3, 2, CREAM], [15, 14, 4, 3, CREAM], [22, 14, 2, 2, CREAM],
      [16, 0, 1, 7, WOOD], [17, 0, 6, 4, RED], [4, 4, 1, 1, CREAM], [30, 8, 1, 1, CREAM], [34, 3, 1, 1, CREAM], [8, 10, 1, 1, CREAM], [26, 2, 1, 1, CREAM],
    ],
  },
  // 敲钟
  nasdaq: {
    w: 30, h: 30,
    rects: [
      [2, 2, 26, 3, WOOD], [3, 5, 3, 23, BARK], [24, 5, 3, 23, BARK], [0, 28, 30, 2, WOOD], [13, 5, 4, 3, STEEL],
      [12, 8, 6, 3, GOLD], [10, 11, 10, 6, GOLD], [9, 17, 12, 3, GOLD], [8, 20, 14, 2, '#d99f26'], [12, 11, 2, 7, '#ffeaa6'], [14, 22, 2, 3, BARK],
      [0, 9, 2, 1, CREAM], [0, 13, 1, 2, CREAM], [28, 9, 2, 1, CREAM], [29, 13, 1, 2, CREAM],
    ],
  },
  // Jump King：姐姐在上面爬，弟弟在下面笑
  'jump-king': {
    w: 36, h: 36,
    rects: [
      [0, 34, 36, 2, SLATE], [20, 26, 16, 3, SLATE], [20, 26, 16, 1, STEEL], [4, 18, 13, 3, SLATE], [4, 18, 13, 1, STEEL], [20, 10, 16, 2, SLATE], [20, 10, 16, 1, STEEL],
      ...bust('nvliu', 4, 1), ...bust('zhuang', 21, 17, 9), [21, 26, 16, 3, SLATE], [21, 26, 15, 1, STEEL],
      [17, 14, 2, 1, LAMP], [18, 19, 1, 2, LAMP], [31, 4, 1, 3, GOLD], [29, 6, 5, 3, GOLD],
    ],
  },
  // 跨年歌会：话筒和烟花
  'kuanian-2020': {
    w: 34, h: 30,
    rects: [
      [14, 9, 7, 7, STEEL], [13, 10, 9, 5, STEEL], [15, 10, 2, 2, CREAM], [14, 16, 7, 1, INK], [15, 17, 5, 10, '#454e70'], [16, 19, 1, 2, RED], [12, 27, 11, 2, SLATE],
      ...([[5, 6, RED], [29, 5, SKY], [28, 18, PINK]] as const).flatMap(([x, y, color]) => [[x, y - 4, 1, 2, color], [x, y + 3, 1, 2, color], [x - 4, y, 2, 1, color], [x + 3, y, 2, 1, color], [x - 2, y - 2, 1, 1, color], [x + 2, y - 2, 1, 1, color], [x - 2, y + 2, 1, 1, color], [x + 2, y + 2, 1, 1, color], [x, y, 1, 1, GOLD]] as Rect[]),
      [4, 17, 1, 6, LAMP], [5, 17, 3, 1, LAMP], [7, 17, 1, 5, LAMP], [2, 22, 3, 2, LAMP], [5, 21, 3, 2, LAMP],
    ],
  },
  // 除夕那天的八周年
  'anniversary-2023-eight-years': {
    w: 32, h: 32,
    rects: [
      ...([[1, 4], [19, 0]] as const).flatMap(([x, y]) => [[x + 5, y, 1, 3, GOLD], [x + 3, y + 3, 6, 2, GOLD], [x + 1, y + 5, 10, 10, RED], [x, y + 7, 12, 6, RED], [x + 3, y + 5, 1, 10, WINE], [x + 8, y + 5, 1, 10, WINE], [x + 3, y + 15, 6, 2, GOLD], [x + 4, y + 17, 1, 4, LAMP], [x + 7, y + 17, 1, 4, LAMP]] as Rect[]),
      [9, 26, 14, 5, CREAM], [9, 26, 14, 1, PINK], [15, 22, 2, 4, SKY], [15, 20, 2, 2, GOLD], [7, 31, 18, 1, STEEL],
    ],
  },
  // 黑神话：一根棍子、一朵云
  'black-myth-era': {
    w: 34, h: 28,
    rects: [
      ...Array.from({ length: 22 }, (_, i) => [5 + i, 23 - i, 3, 2, i < 4 || i > 17 ? GOLD : WINE] as Rect),
      [4, 18, 24, 6, CREAM], [8, 15, 8, 3, CREAM], [16, 13, 8, 5, CREAM], [1, 20, 32, 4, CREAM], [4, 24, 24, 2, '#c3cbe4'], [10, 19, 5, 1, '#c3cbe4'], [18, 17, 4, 1, '#c3cbe4'],
      [28, 9, 2, 2, LAMP], [3, 6, 2, 2, LAMP], [12, 3, 1, 1, LAMP],
    ],
  },
  // 双人成行的那种游戏：两只手柄
  'split-fiction-2025': {
    w: 38, h: 24,
    rects: [
      ...([[0, 9, GOLD, '#d99f26'], [20, 9, '#58b56f', PINE]] as const).flatMap(([x, y, color, dark]) => [[x + 2, y, 14, 3, color], [x, y + 3, 18, 6, color], [x, y + 9, 5, 4, color], [x + 13, y + 9, 5, 4, color], [x, y + 12, 5, 1, dark], [x + 13, y + 12, 5, 1, dark], [x + 4, y + 3, 1, 3, INK], [x + 3, y + 4, 3, 1, INK], [x + 12, y + 3, 1, 1, INK], [x + 14, y + 4, 1, 1, INK], [x + 12, y + 5, 1, 1, INK], [x + 7, y + 7, 4, 1, dark]] as Rect[]),
      ...map(['.rr.rr.', 'rwrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'], 15, 0, { r: RED, w: CREAM }),
    ],
  },
  // 游戏先暂停，去喂个娃
  'feeding-milk': {
    w: 36, h: 28,
    rects: [
      [0, 3, 22, 16, INK], [1, 4, 20, 13, SEA], [8, 7, 2, 7, CREAM], [12, 7, 2, 7, CREAM], [8, 19, 6, 2, SLATE], [5, 21, 12, 2, SLATE],
      [28, 2, 2, 3, PINK], [26, 5, 6, 2, PINK], [25, 7, 8, 2, SKY], [24, 9, 10, 16, CREAM], [25, 10, 8, 4, '#c3cbe4'], [24, 25, 10, 2, STEEL], [30, 15, 3, 1, SKY], [30, 18, 3, 1, SKY], [30, 21, 3, 1, SKY],
    ],
  },
  // 时之笛
  'ocarina-remake-launch': {
    w: 36, h: 26,
    rects: [
      [6, 12, 22, 10, SEA], [4, 14, 26, 6, SEA], [10, 10, 12, 2, SEA], [13, 5, 6, 5, SEA], [14, 3, 4, 2, STEEL], [8, 13, 8, 2, SKY], [6, 21, 22, 1, '#2f6f9e'], [28, 15, 4, 4, STEEL],
      [11, 16, 2, 2, INK], [16, 15, 2, 2, INK], [21, 16, 2, 2, INK], [25, 15, 2, 2, INK],
      [31, 1, 1, 7, LAMP], [29, 7, 3, 2, LAMP], [32, 1, 3, 1, LAMP], [3, 2, 1, 6, PINK], [1, 7, 3, 2, PINK], [24, 1, 1, 5, SKY], [22, 5, 3, 2, SKY],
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
