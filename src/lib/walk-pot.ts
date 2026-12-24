import type { Rect, WalkArt } from './walk-art'

/**
 * 抡大锤（和班尼特·福迪一起攻克难关）那座山。2017.11.14 第一场（BV1Tx411L7Vr）壮壮就坐在旁边，17 日又播了一场。
 * 走到山脚她就坐进罐子里，手里一把长锤子，走一步抡一下；翻过山顶从背面掉下去，走远了罐子自己留在路边。
 * 山石、红铁架、长满苔的石头照那场录像 P3 20:00 前后的画面。
 */

/** 坐在罐子里的那一段：从那一站数第几格到第几格 */
export const POT_ROAD = { stop: 'getting-over-it', from: 32, to: 166 } as const
/** 罐子没人坐的时候搁在哪儿 */
export const POT_REST = { before: 20, after: 170 } as const

/** 一口黑铁锅似的罐子，盖住她半个身子 */
export const POT: WalkArt = {
  w: 18,
  h: 12,
  rects: [
    [1, 1, 16, 9, '#2a2d3a'], [0, 3, 18, 5, '#2a2d3a'], [3, 10, 12, 2, '#2a2d3a'], [0, 0, 18, 2, '#4a4f63'], [1, 0, 16, 1, '#6f7799'],
    [2, 3, 3, 4, '#4a4f63'], [3, 7, 2, 1, '#4a4f63'], [15, 3, 1, 5, '#1c1e28'],
  ],
}

const SHAFT = '#c98a3f'
const head = (x: number, y: number): Rect[] => [[x, y, 5, 5, '#8d93a3'], [x, y, 5, 1, '#c3c8d6'], [x + 4, y, 1, 5, '#6f7799'], [x + 1, y + 5, 3, 1, '#6f7799']]
/** 斜着的木柄，一格一格画 */
const shaft = (x0: number, y0: number, x1: number, y1: number): Rect[] => {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
  return Array.from({ length: steps + 1 }, (_, i): Rect => [Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps), 2, 1, SHAFT])
}
/** 锤子朝右抡的四拍：举过头顶、往前落、砸在地上、往后收；最后一张是空中那一下 */
export const HAMMERS: readonly WalkArt[] = [
  { w: 44, h: 34, rects: [...shaft(20, 24, 27, 6), ...head(26, 1)] },
  { w: 44, h: 34, rects: [...shaft(20, 24, 36, 14), ...head(36, 10)] },
  { w: 44, h: 34, rects: [...shaft(20, 24, 36, 29), ...head(36, 27)] },
  { w: 44, h: 34, rects: [...shaft(20, 24, 10, 10), ...head(6, 5)] },
  // 在半空里又按了一下：锤子往罐子底下一杵，把自己顶上去
  { w: 44, h: 46, rects: [...shaft(20, 24, 26, 40), ...head(24, 39), [20, 44, 2, 1, '#fff6e6'], [32, 44, 2, 1, '#fff6e6'], [18, 42, 1, 1, '#ffe39a'], [35, 42, 1, 1, '#ffe39a']] },
]
/** 锤子那张画，她的脚在第几格 */
export const GRIP = 21

/** 立在山脚的石头和一把插着的锤子：这一站的主角 */
export const CAIRN: WalkArt = {
  w: 30,
  h: 26,
  rects: [
    [2, 14, 24, 12, '#6d7078'], [0, 18, 30, 8, '#6d7078'], [5, 11, 14, 3, '#7f828a'], [2, 14, 24, 1, '#a9a68c'], [5, 11, 14, 1, '#c4c1a4'], [0, 18, 2, 1, '#a9a68c'], [26, 18, 4, 1, '#a9a68c'],
    [4, 20, 5, 1, '#565a66'], [15, 17, 6, 1, '#565a66'], [20, 22, 6, 1, '#565a66'], [9, 15, 4, 2, '#8a9a5e'], [22, 19, 4, 1, '#8a9a5e'],
    [11, 2, 2, 10, SHAFT], [8, 0, 8, 4, '#8d93a3'], [8, 0, 8, 1, '#c3c8d6'], [15, 0, 1, 4, '#6f7799'],
  ],
}

/** 斜搭在山顶上空的红铁架，跳得上去 */
export const GIRDER: WalkArt = {
  w: 40,
  h: 9,
  rects: [
    [0, 0, 40, 2, '#c23a3a'], [0, 7, 40, 2, '#8f2b30'], [0, 0, 40, 1, '#e0635c'],
    ...Array.from({ length: 5 }, (_, i): Rect[] => [[i * 9 + 1, 2, 1, 5, '#a8323c'], [i * 9 + 2, 3, 2, 1, '#a8323c'], [i * 9 + 4, 4, 2, 1, '#a8323c'], [i * 9 + 6, 5, 2, 1, '#a8323c']]).flat().filter(([x, , w]) => x + w <= 40),
  ],
}
/** 铁架挂在哪儿：`lift` 是它的底离脚下那块石头几格 */
export const GIRDER_AT = { stop: 'getting-over-it', spot: 84, lift: 26 } as const
