import type { Rect, WalkArt } from './walk-art'

/**
 * 《集合啦！动物森友会》：2020.03.22 起她连着播了五场，4 月 2 日又上了一次岛。
 * 岛上的东西照 2020.03.24 那场（BV1u7411C7gy P1）的画面：560 秒橙瓦白墙的房子、圆拱门上挂着花环，
 * 院里一只火烈鸟、一架秋千椅、砖铺的小路、红的蓝的白的花；720 秒包里两摞梨。
 * 那场她收到的信、小人叼的奶嘴，维护者说不放（2026.12.24）。
 */

const [ROOF, ROOF_DARK, ROOF_LIT] = ['#ff9d2e', '#d9771c', '#ffc05a']
/** 她家：橙瓦、白墙木架、红拱门 */
export const HOUSE: WalkArt = {
  w: 44,
  h: 36,
  rects: [
    [4, 17, 36, 19, '#f4ead6'], [4, 34, 36, 2, '#8d95a8'], [4, 17, 2, 17, '#a9713f'], [38, 17, 2, 17, '#a9713f'], [4, 24, 36, 1, '#c98d55'],
    [8, 0, 28, 3, ROOF_LIT], [6, 3, 32, 4, ROOF], [4, 7, 36, 4, ROOF], [2, 11, 40, 4, ROOF], [0, 15, 44, 3, ROOF_DARK],
    ...[3, 7, 11].flatMap((y, row) => Array.from({ length: 7 + row }, (_, i): Rect => [6 - row * 2 + i * 5 + (row % 2) * 2, y + 3, 3, 1, ROOF_DARK])).filter(([x]) => x < 40),
    [30, 1, 4, 5, '#8d95a8'], [29, 0, 6, 1, '#c3c8d6'],
    // 门、花环、台阶
    [15, 21, 12, 13, '#7a2f22'], [16, 20, 10, 14, '#c9502f'], [18, 19, 6, 2, '#c9502f'], [18, 23, 6, 5, '#5fae7d'], [20, 24, 2, 3, '#c9502f'], [18, 23, 2, 1, '#ff6b6b'], [23, 25, 1, 2, '#fff6e6'], [19, 28, 2, 1, '#ff6b6b'], [24, 30, 1, 2, '#ffc22e'], [13, 34, 16, 2, '#c3c8d6'],
    // 窗
    [30, 25, 7, 6, '#a9713f'], [31, 26, 5, 4, '#ffd98a'], [33, 26, 1, 4, '#a9713f'], [7, 25, 6, 6, '#a9713f'], [8, 26, 4, 4, '#ffd98a'],
  ],
}

/** 木头信箱，只是个摆设 */
export const LETTERBOX: WalkArt = {
  w: 12,
  h: 18,
  rects: [[5, 9, 2, 9, '#7a5230'], [1, 2, 10, 7, '#a9713f'], [0, 1, 12, 2, '#c98d55'], [2, 4, 8, 1, '#7a5230'], [9, 0, 2, 1, '#6cc7e8']],
}

/** 火烈鸟：单脚立着 */
export const FLAMINGO: WalkArt = { w: 12, h: 20, rects: [[7, 1, 4, 3, '#ff5f9a'], [10, 2, 2, 2, '#241d33'], [9, 2, 1, 1, '#ffffff'], [6, 3, 2, 6, '#ff5f9a'], [1, 8, 8, 5, '#ff5f9a'], [0, 9, 2, 2, '#ff8fb8'], [3, 9, 4, 2, '#ff8fb8'], [5, 13, 1, 7, '#c23a6a'], [4, 19, 3, 1, '#c23a6a'], [6, 15, 2, 1, '#c23a6a']] }

/** 秋千椅：架子是死的，椅子没人坐的时候两拍来回荡；坐上去怎么荡见 walk-swing */
const FRAME: readonly Rect[] = [[0, 2, 2, 26, '#c9a06a'], [28, 2, 2, 26, '#c9a06a'], [0, 0, 30, 3, '#dcb784'], [0, 0, 30, 1, '#ecd0a4']]
const seat = (dx: number): Rect[] => [[6 + dx, 3, 1, 14, '#a9854f'], [23 + dx, 3, 1, 14, '#a9854f'], [5 + dx, 10, 20, 2, '#e6c596'], [5 + dx, 17, 20, 3, '#e6c596'], [5 + dx, 19, 20, 1, '#a9854f']]
export const SWING_SEAT: readonly Rect[] = seat(0)
export const SWING: WalkArt = { w: 30, h: 28, rects: FRAME }
export const SWING_IDLE: WalkArt = { w: 30, h: 28, rects: [], flicker: [seat(0), seat(2)] }
export const SWING_AT = { stop: 'animal-crossing', spot: 184 } as const

/** 梨树：晃一下掉三只梨 */
const pear = (x: number, y: number): Rect[] => [[x + 1, y, 1, 1, '#7a5230'], [x, y + 1, 3, 1, '#b8d83e'], [x, y + 2, 3, 3, '#b8d83e'], [x + 2, y + 2, 1, 3, '#8fae2a']]
const CROWN: readonly Rect[] = [
  [12, 24, 6, 14, '#8a5a34'], [12, 24, 2, 14, '#a9713f'], [9, 36, 12, 2, '#8a5a34'],
  [6, 0, 18, 26, '#4f9e4a'], [2, 4, 26, 18, '#4f9e4a'], [0, 9, 30, 10, '#4f9e4a'], [6, 0, 14, 3, '#7fc466'], [3, 4, 8, 4, '#7fc466'], [16, 7, 7, 4, '#7fc466'], [5, 14, 6, 3, '#7fc466'], [4, 22, 22, 3, '#3a7d3a'], [22, 14, 6, 5, '#3a7d3a'],
]
export const PEAR_TREE: readonly WalkArt[] = [
  { w: 30, h: 38, rects: [...CROWN, ...pear(4, 11), ...pear(19, 13), ...pear(12, 18)] },
  { w: 30, h: 38, rects: [...CROWN, ...pear(-1, 33), ...pear(24, 33), ...pear(28, 33)] },
]

/** 一丛花 */
const bloom = (x: number, color: string): Rect[] => [[x + 1, 4, 1, 4, '#3a7d3a'], [x, 1, 3, 3, color], [x + 1, 0, 1, 5, color], [x + 1, 2, 1, 1, '#ffd23e']]
export const BLOOMS: WalkArt = { w: 21, h: 8, rects: [[0, 7, 21, 1, '#3a7d3a'], ...bloom(0, '#fff6e6'), ...bloom(5, '#ff6b6b'), ...bloom(10, '#5d86ff'), ...bloom(14, '#fff6e6'), ...bloom(18, '#ff6b6b')] }

/** 飘着的礼物：气球拴着一只盒子，顶一下掉下来 */
export const BALLOON: readonly WalkArt[] = [
  { w: 14, h: 29, rects: [[3, 0, 8, 12, '#ff6b6b'], [1, 2, 12, 8, '#ff6b6b'], [4, 2, 2, 4, '#ffb0ac'], [6, 12, 2, 1, '#c23a3a'], [7, 13, 1, 5, '#fff6e6'], [2, 18, 11, 11, '#6cc7e8'], [2, 18, 11, 2, '#c9f0ff'], [6, 18, 3, 11, '#fff6e6'], [2, 28, 11, 1, '#3f8fc4']] },
  { w: 14, h: 29, rects: [[7, 19, 1, 5, '#fff6e6'], [2, 23, 3, 1, '#ff6b6b'], [10, 21, 3, 1, '#ff6b6b'], [5, 17, 2, 1, '#ff6b6b']] },
]
