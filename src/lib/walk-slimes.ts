import { eraColors } from '@/config/site'
import type { Rect } from './walk-art'

/**
 * 史莱姆：圆滚滚的一滴，头顶一个小尖，点点眼、小红脸。她喜欢这种东西，路上和时光隧道里都放了几只。
 * 自己画的，和小人用同一圈米白描边。
 */
const OUTLINE = '#fff6e6'
const INK = '#241d33'

export const SLIME_COLORS = {
  blue: ['#5cb8ea', '#a6def8', '#3b8cc4'],
  coral: ['#ff8a6b', '#ffc0a8', '#d85f49'],
  green: ['#6ccf8a', '#b3ecc0', '#43a066'],
  lemon: ['#ffcf4d', '#ffeaa6', '#d99f26'],
  lilac: ['#b79bf0', '#dccdfb', '#8a6cc9'],
  silver: ['#b9c3da', '#e6ebf6', '#8590ad'],
} as const
export type SlimeColor = keyof typeof SLIME_COLORS

const ROUND = [2, 2, 4, 6, 10, 12, 12, 14, 14, 14, 14, 12]
const FLAT = [2, 4, 8, 12, 14, 16, 16, 16, 14]
const SMALL = [2, 2, 4, 8, 10, 10, 10, 8]
const HUGE = [2, 4, 6, 10, 14, 18, 22, 24, 26, 28, 30, 30, 32, 32, 32, 32, 32, 30, 28]

/** 一行一行摞起来的圆身子。`cx` 是正中，`y` 是头顶那一行。 */
function body(widths: readonly number[], cx: number, y: number, color: SlimeColor): Rect[] {
  const [base, light, dark] = SLIME_COLORS[color]
  const rows = widths.map((w, i) => ({ x: cx - w / 2, y: y + i, w }))
  const last = rows.length - 1
  return [
    ...rows.flatMap((row): Rect[] => [[row.x - 1, row.y, row.w + 2, 1, OUTLINE], [row.x, row.y - 1, row.w, 3, OUTLINE]]),
    ...rows.map((row, i): Rect => [row.x, row.y, row.w, 1, i >= last - (last > 12 ? 1 : 0) ? dark : base]),
    // 左上角的一点高光
    ...rows.slice(Math.ceil(last * 0.34), Math.ceil(last * 0.62)).map((row, i): Rect => [row.x + 2 - (i > 1 ? 1 : 0), row.y, last > 12 ? 4 : 2, 1, light]),
  ]
}

function face(cx: number, y: number, gap: number, mood: 'happy' | 'asleep' = 'happy'): Rect[] {
  const cheeks: Rect[] = [[cx - gap - 3, y + 2, 2, 1, '#ff8fb0'], [cx + gap + 1, y + 2, 2, 1, '#ff8fb0']]
  if (mood === 'asleep') return [[cx - gap - 1, y + 1, 2, 1, INK], [cx + gap - 1, y + 1, 2, 1, INK], ...cheeks]
  return [[cx - gap, y, 1, 2, INK], [cx + gap - 1, y, 1, 2, INK], [cx - 1, y + 2, 2, 1, INK], ...cheeks]
}

/** 站着的一只，16×14；`flat` 是落地压扁的那一下，18×14，脚底对齐。 */
export const slime = (color: SlimeColor, mood?: 'asleep'): Rect[] => [...body(ROUND, 9, 1, color), ...face(9, 7, 2, mood)]
export const slimeFlat = (color: SlimeColor): Rect[] => [...body(FLAT, 9, 4, color), ...face(9, 8, 3)]
/** 坐在抽屉边上的小个子，12×10 */
export const slimeSmall = (color: SlimeColor): Rect[] => [...body(SMALL, 6, 1, color), [4, 5, 1, 2, INK], [7, 5, 1, 2, INK]]
/**
 * 垒名字用的小家伙，没有描边：一只正好填满字上的一格。`mini` 给电脑（一格 6 格宽），`small` 给手机（一格 9 格多宽）。
 * 三个样子：往上冲的时候拉长、平时、落地压扁；脚底对齐。
 */
const BITS = {
  mini: { tall: [1, 3, 4, 4, 4, 4, 4], still: [2, 4, 6, 6, 6, 6], flat: [4, 8, 8, 8] },
  small: { tall: [2, 2, 4, 6, 8, 8, 8, 8, 8, 6], still: [2, 4, 8, 10, 10, 10, 10, 10, 8], flat: [6, 10, 12, 12, 12, 10] },
} as const
export type BitSize = keyof typeof BITS
export type BitPose = keyof (typeof BITS)['mini']
export function slimeBit(size: BitSize, pose: BitPose, color: SlimeColor, blink = false): { w: number; h: number; rects: Rect[] } {
  const [base, light, dark] = SLIME_COLORS[color]
  const widths = BITS[size][pose]
  const [w, h] = [Math.max(...widths), widths.length]
  const [eye, apart] = [Math.max(2, Math.round(h * 0.55) - (size === 'mini' ? 1 : 0)), size === 'mini' ? 1 : pose === 'flat' ? 3 : 2]
  return {
    w, h,
    rects: [
      ...widths.map((wide, y): Rect => [(w - wide) / 2, y, wide, 1, y === h - 1 ? dark : base]),
      [w / 2 - (size === 'mini' ? 2 : 3), eye - 1, size === 'mini' ? 1 : 2, 1, light],
      ...(blink ? [] : [w / 2 - apart - 1, w / 2 + apart].map((x): Rect => [x, eye, 1, size === 'mini' ? 1 : 2, INK])),
    ],
  }
}
/** 戴王冠的大块头，34×27 */
export const slimeKing = (): Rect[] => [
  ...body(HUGE, 17, 7, 'blue'),
  ...face(17, 17, 5),
  [15, 20, 4, 1, INK], [16, 21, 2, 1, '#ff6b6b'],
  [11, 4, 12, 4, '#ffc22e'], [11, 1, 2, 3, '#ffc22e'], [16, 0, 2, 4, '#ffc22e'], [21, 1, 2, 3, '#ffc22e'], [16, 5, 2, 2, '#ff6b6b'], [11, 7, 12, 1, '#d99f26'],
]

/** 三只摞在一起，18×34 */
export const slimeTower = (): Rect[] => [...slime('blue').map(shift(0, 21)), ...slime('coral').map(shift(0, 11)), ...slime('lemon').map(shift(0, 1))]
/** 抱枕：闭着眼，侧边一圈缝线和一块布标，22×16 */
export const slimePlush = (): Rect[] => [
  [2, 13, 18, 2, '#c2566a'], [1, 14, 20, 2, '#e07f92'], [3, 13, 2, 1, eraColors.video], [17, 13, 2, 1, eraColors.video],
  ...slime('blue', 'asleep').map(shift(2, 0)),
  [17, 8, 3, 2, '#ff6b6b'],
]
/** 一罐小史莱姆，18×22 */
export const slimeJar = (): Rect[] => [
  [2, 3, 14, 19, '#fff6e6'], [3, 4, 12, 17, '#2f4a7a'],
  ...(['green', 'lilac', 'lemon'] as const).flatMap((color, i): Rect[] => {
    const [base, light] = SLIME_COLORS[color]
    const [x, y] = [[3, 16], [9, 15], [6, 10]][i]
    return [[x + 2, y - 1, 2, 1, base], [x + 1, y, 4, 1, base], [x, y + 1, 6, 4, base], [x + 1, y + 1, 1, 1, light], [x + 1, y + 2, 1, 1, INK], [x + 4, y + 2, 1, 1, INK]]
  }),
  [13, 5, 1, 9, '#7fa0d8'],
  [1, 0, 16, 3, '#c98d55'], [1, 2, 16, 1, '#7a5230'],
]

function shift(dx: number, dy: number) {
  return ([x, y, w, h, color]: Rect): Rect => [x + dx, y + dy, w, h, color]
}
