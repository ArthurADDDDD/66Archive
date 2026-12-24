import { spriteCells, type SpriteFrame } from './pixel-art'
import type { Rect, WalkArt } from './walk-art'

/**
 * 2021 年冬天的她：坐在电脑前念心灵砒霜的来信，念完掐着人中往后一仰，魂飘出来了。
 * 三封信都是名场面：《大力士》BV1xP4y1J7LB、《原味鸡》BV1vu411U7MZ、「感谢大自然的馈赠」BV14S4y1n73w 3:25:23。
 * 粉色卫衣、仰头是《大力士》那期封面上的样子。
 */
const H = 38
const W = 77
/** 显示器摆在第几格；字从记事本左边第几格写起 */
const PC = 25
export const LETTER_LEFT = PC + 4
const OUTLINE = '#fff6e6'
const PINK = '#f4a3c4'
const ROSE = '#d97aa4'

type Cell = readonly [x: number, y: number, color: string]
const rects = (cells: readonly Cell[]): Rect[] => cells.map(([x, y, color]) => [x, y, 1, 1, color])
const paint = (cells: readonly Cell[], colors: Readonly<Record<string, string>>): Cell[] => cells.map(([x, y, color]) => [x, y, colors[color] ?? color])
const her = (frame: SpriteFrame): Cell[] => paint(spriteCells('nvliu', frame, OUTLINE), { '#ffc22e': PINK, '#fffdf5': PINK })
const at = (cells: readonly Cell[], dx: number, dy: number): Cell[] => cells.map(([x, y, color]) => [x + dx, y + dy, color])

/** 一张电脑桌，桌上一台显示器、键盘、杯子；屏幕上开着记事本 */
const COMPUTER: readonly Rect[] = [
  [17, H - 10, 60, 2, '#a9713f'], [17, H - 10, 60, 1, '#c98d55'], [19, H - 8, 2, 8, '#7a5230'], [73, H - 8, 2, 8, '#7a5230'], [58, H - 8, 13, 5, '#8a5a33'], [63, H - 6, 3, 1, '#c98d55'],
  [PC + 20, H - 13, 8, 2, '#4a5578'], [PC + 16, H - 11, 16, 1, '#4a5578'],
  [PC, 0, 48, 25, '#17131f'], [PC + 1, 1, 46, 22, '#3f78b8'], [PC + 23, 23, 2, 1, '#6ccf8a'],
  // 记事本
  [PC + 2, 2, 44, 20, '#fffdf5'], [PC + 2, 2, 44, 3, '#c3cbe6'], [PC + 3, 2, 2, 3, '#5cb8ea'], [PC + 38, 3, 2, 1, '#4a5578'], [PC + 42, 3, 2, 1, '#e0483e'],
  [73, H - 13, 3, 3, '#ff8a6b'], [76, H - 12, 1, 1, '#ff8a6b'],
  // 键盘
  [20, H - 11, 11, 1, '#e6e9f5'],
]
const CHAIR: readonly Rect[] = [[7, H - 21, 2, 14, '#3f5fa8'], [8, H - 7, 12, 2, '#5572c0'], [13, H - 5, 2, 4, '#6f7799'], [9, H - 1, 10, 1, '#6f7799']]
const CHAIR_DOWN: readonly Rect[] = [[4, H - 3, 14, 2, '#3f5fa8'], [18, H - 13, 2, 12, '#5572c0'], [20, H - 8, 3, 2, '#6f7799'], [23, H - 12, 1, 10, '#6f7799']]

const SEAT = [8, H - 22] as const
const reading = (frame: SpriteFrame): Rect[] => [...CHAIR, ...rects(at(her(frame), ...SEAT))]
/** 两只手轮着敲键盘 */
const TYPING: NonNullable<WalkArt['flicker']> = [
  [[16, H - 13, 5, 2, ROSE], [20, H - 13, 3, 2, '#ffdcc4'], [23, H - 12, 2, 1, '#ffdcc4']],
  [[16, H - 13, 5, 2, ROSE], [20, H - 14, 3, 2, '#ffdcc4'], [23, H - 14, 2, 1, '#ffdcc4']],
]
/** 手抬起来掐着人中 */
const PINCH: readonly Rect[] = [[15, H - 11, 5, 2, ROSE], [19, H - 14, 2, 4, ROSE], [17, H - 15, 3, 2, '#ffdcc4'], [17, H - 15, 1, 1, '#e0483e']]
/** 往后仰：越靠上的歪得越多 */
const leaning: readonly Rect[] = [
  ...CHAIR.map(([x, y, w, h, color]): Rect => [x - (y < H - 10 ? 3 : 1), y, w, h, color]),
  ...rects(at(her('right0').map(([x, y, color]) => [x - Math.round((16 - y) / 3), y, color]), ...SEAT)),
]
/** 仰面躺在地上：整个人转四分之一圈 */
const down: readonly Rect[] = [...CHAIR_DOWN, ...rects(at(her('right0').map(([x, y, color]) => [y, 13 - x, color]), 0, H - 16))]

const ghostly = paint(spriteCells('nvliu', 'blink', '#ffffff'), { '#241d33': '#8d9ce0', '#ffdcc4': '#eef3ff', '#ffc22e': '#d4defc', '#fffdf5': '#d4defc', '#3a4a86': '#d4defc' }).filter(([, y]) => y < 13)
/** 飘出来的魂：头顶一个圈，手垂着，脚是一条尾巴 */
const ghost = (top: number, sway: 0 | 1): Rect[] => [
  [6, top - 3, 6, 1, '#ffc22e'], [5, top - 2, 1, 1, '#ffc22e'], [12, top - 2, 1, 1, '#ffc22e'], [6, top - 1, 6, 1, '#ffc22e'],
  ...rects(at(ghostly, 2, top)),
  [5, top + 13, 8, 2, '#ffffff'], [6, top + 13, 6, 2, '#d4defc'], [6 + sway, top + 15, 6, 2, '#ffffff'], [7 + sway, top + 15, 4, 1, '#d4defc'], [8 + sway * 2, top + 17, 3, 1, '#ffffff'],
  [6, top + 6, 2, 1, '#5a68b8'], [10, top + 6, 2, 1, '#5a68b8'], [8, top + 8, 2, 1, '#5a68b8'],
]
const scene = (rest: readonly Rect[], flicker?: WalkArt['flicker']): WalkArt => ({ w: W, h: H, rects: [...COMPUTER, ...rest], ...(flicker ? { flicker } : {}) })

/** 一幕一幕：等信、三封信一行一行念出来、掐人中、往后仰、倒地、魂飘上去 */
export const LETTER_LOOKS: readonly WalkArt[] = [
  scene(reading('right0'), TYPING),
  scene(reading('right0'), TYPING),
  scene(reading('right0'), TYPING),
  scene(reading('right0')),
  scene([...reading('blink'), ...PINCH]),
  scene(leaning),
  scene(down),
  scene(down, [ghost(H - 26, 0), ghost(H - 26, 1)]),
  scene(down, [ghost(H - 31, 0), ghost(H - 31, 1)]),
  scene(down, [ghost(H - 34, 0), ghost(H - 35, 1)]),
]
