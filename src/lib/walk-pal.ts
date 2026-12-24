import type { Rect, WalkArt } from './walk-art'

/**
 * 背在背上的艾瑞克：身子在她背后，两只前爪从背后搂过肩膀，下巴搁在她头顶上。
 * 三块分开画：`BACK` 垫在她后面，`ARMS`、`FACE` 盖在前面；坐标都从她那张小人（带描边，14×17）的左上角算。
 */
const [T, D, L, N, R, K] = ['#c9a27a', '#8f6846', '#ecd6b8', '#241d33', '#e0564f', '#241d33']
const both = (x: number, y: number, w: number, h: number, color: string): Rect[] => [[x, y, w, h, color], [16 - x - w, y, w, h, color]]

type Part = { art: WalkArt; x: number; y: number }
/** 身子和两条后腿，从她身子两边露出来 */
const BACK: Part = { x: -1, y: 5, art: { w: 16, h: 10, rects: [[1, 0, 14, 9, D], ...both(0, 2, 2, 6, T), ...both(0, 7, 3, 2, T)] } }
/** 两只前爪从肩膀上搂过来，在胸口碰到一块；后脚夹在腰上 */
const ARMS: Part = { x: -1, y: 8, art: { w: 16, h: 6, rects: [...both(2, 0, 3, 1, T), ...both(3, 1, 2, 1, T), ...both(4, 2, 2, 1, T), ...both(5, 3, 2, 1, L), ...both(0, 4, 3, 1, T), ...both(1, 5, 2, 1, L)] } }
/** 脑袋：耳朵耷拉着，大黑鼻子，吐着舌头 */
const FACE: Part = { x: -1, y: -7, art: { w: 16, h: 10, rects: [
  [5, 0, 6, 1, T], [3, 1, 10, 7, T], ...both(1, 2, 2, 5, D), ...both(2, 7, 1, 1, D),
  ...both(5, 2, 1, 2, K), [5, 5, 6, 3, L], [6, 8, 4, 1, L], [7, 4, 2, 1, L], [6, 5, 4, 1, N], [7, 6, 2, 1, N], [7, 7, 2, 2, R],
] } }
export const PAL_PARTS = { back: BACK, arms: ARMS, face: FACE } as const
/** 她戴着头盔的时候，下巴搁在头盔顶上，要再高几格 */
export const PAL_OVER_HELMET = 4
