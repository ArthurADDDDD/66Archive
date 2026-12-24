import type { Rect, WalkArt } from './walk-art'
import { person } from './walk-friends'

/**
 * 《结石记》里她一个人跑的那几趟（2018-01-24 直播，BV1UW411e799）：
 * 壮壮说渴，保安指路「前面左拐，右拐，左拐」（27:23），绕到一间开水间，没有杯子（27:42）；
 * 绕回来看见一台自动售货机，前面那个人不是买水的，是来修的（28:31）；
 * 挂号只收现金，她去取款机一档一档往下试，试到一百才出来一张（54:38）。
 */
const [WOOD, DARK, CREAM, GOLD, RED, INK] = ['#a9713f', '#7a5230', '#fff6e6', '#ffc22e', '#e0483e', '#241d33']
const STEEL = ['#c3cbe4', '#8b93b5', '#6f7799'] as const

/** 指路的木牌：三块箭头，一会儿指这边一会儿指那边。`way` 1 是朝右 */
const board = (y: number, way: 1 | -1, color: string): Rect[] => {
  const x = way > 0 ? 5 : 3
  return [[x, y, 22, 9, color], [x, y + 8, 22, 1, DARK], ...(way > 0 ? [[27, y + 1, 1, 7, color], [28, y + 2, 1, 5, color], [29, y + 3, 1, 3, color]] : [[2, y + 1, 1, 7, color], [1, y + 2, 1, 5, color], [0, y + 3, 1, 3, color]]) as Rect[]]
}
const post = (ways: readonly (1 | -1)[]): WalkArt => ({ w: 30, h: 41, rects: [[14, 0, 3, 41, DARK], [14, 0, 1, 41, WOOD], ...ways.flatMap((way, i) => board(2 + i * 11, way, i % 2 ? '#c98d55' : WOOD))] })
/** 保安说的是「左拐，右拐，左拐」；绕着绕着就乱了，最后又转回来 */
export const SIGNPOST_WAYS: readonly (readonly (1 | -1)[])[] = [[-1, 1, -1], [1, 1, -1], [1, -1, -1], [1, -1, 1], [-1, 1, -1]]
export const SIGNPOST: readonly WalkArt[] = SIGNPOST_WAYS.map(post)

/** 开水间：门开了，里面一只大铁桶，冒着热气 */
const boiler = (open: boolean): WalkArt => ({
  w: 44,
  h: 41,
  rects: [
    [0, 6, 44, 35, '#5d6796'], [0, 6, 44, 2, STEEL[1]], [0, 39, 44, 2, '#454e78'], [6, 0, 32, 10, '#26326a'], [7, 1, 30, 8, '#141c3c'],
    [9, 13, 26, 28, '#454e78'],
    ...(open
      ? [
          [11, 15, 22, 26, '#ffe3a3'], [11, 36, 22, 5, '#c98d55'],
          // 桶、龙头、表、底下的架子
          [15, 18, 14, 15, STEEL[0]], [15, 18, 3, 15, '#eef2ff'], [26, 18, 3, 15, STEEL[1]], [16, 16, 12, 2, STEEL[2]], [20, 21, 4, 4, CREAM], [22, 21, 1, 3, RED],
          [20, 29, 4, 2, RED], [21, 31, 2, 2, STEEL[2]], [15, 33, 2, 5, STEEL[2]], [27, 33, 2, 5, STEEL[2]], [15, 38, 14, 1, STEEL[2]],
          [5, 14, 4, 27, '#7f8abf'], [5, 26, 1, 2, GOLD],
        ] as Rect[]
      : [[11, 15, 22, 26, '#7f8abf'], [13, 17, 18, 9, '#8fb4e8'], [13, 17, 18, 1, '#c3e6f7'], [29, 29, 2, 3, GOLD]] as Rect[]),
  ],
  ...(open ? { flicker: [
    [[17, 13, 2, 2, CREAM], [22, 11, 2, 3, CREAM], [26, 13, 1, 2, CREAM], [20, 34, 1, 2, '#c9f0ff']],
    [[18, 11, 2, 2, CREAM], [23, 13, 2, 2, CREAM], [27, 10, 1, 2, CREAM], [23, 34, 1, 2, '#c9f0ff']],
  ] as const } : {}),
})
export const BOILER: readonly WalkArt[] = [boiler(false), boiler(true)]

/** 一瓶水 */
const bottle = (x: number, y: number): Rect[] => [[x + 1, y, 1, 1, '#3f8fc4'], [x, y + 1, 3, 4, '#a9e4ff'], [x, y + 3, 3, 1, '#7fc4e8']]
/** 修售货机的那位：蓝工装、鸭舌帽，站在机器跟前 */
const fixer = (x: number, y: number): Rect[] => [
  ...person('zhuang', x, y, { '#4fa3d8': '#3f6fb0', '#3a4a86': '#2f4f86' }),
  [x + 2, y, 9, 2, '#2f4f86'], [x, y + 2, 4, 1, '#2f4f86'], [x + 3, y - 1, 7, 1, '#3f6fb0'],
]
/** 自动售货机：门整扇打开着，里面空着，一瓶一瓶往里塞；旁边一辆装满水的小车。`filled` 塞了几瓶；`call` 接电话去了；`out` 出来两瓶 */
const vending = (filled: number, call = false, out = false): WalkArt => {
  const shelf = (row: number) => 7 + row * 8
  const people = fixer(33, 24)
  return {
    w: 68,
    h: 41,
    rects: [
      [2, 0, 26, 41, '#c23a3a'], [2, 0, 26, 1, '#ff6b6b'], [2, 40, 26, 1, '#7a2430'], [4, 4, 22, 28, '#141c3c'],
      ...[0, 1, 2].flatMap((row): Rect[] => [[4, shelf(row) + 5, 22, 1, STEEL[2]], ...Array.from({ length: 5 }, (_, i) => i).filter((i) => row * 5 + i < filled).flatMap((i) => bottle(5 + i * 4, shelf(row)))]),
      [7, 34, 14, 4, '#141c3c'], [23, 34, 2, 3, GOLD],
      // 敞开的那扇门
      ...(out ? [] : [[28, 1, 4, 39, '#8a2a34'], [28, 1, 1, 39, '#e0605c'], [30, 18, 1, 4, GOLD]] as Rect[]),
      ...(out ? [...bottle(9, 33), ...bottle(14, 33)] : []),
      ...people,
      ...(call ? [[43, 28, 2, 5, INK], [41, 32, 4, 2, '#ffdcc4']] as Rect[] : out ? [] : [[31, 33, 3, 2, '#ffdcc4'], ...bottle(28, 30)] as Rect[]),
      // 小车
      [50, 22, 1, 16, STEEL[2]], [50, 36, 17, 2, STEEL[1]], [52, 38, 3, 3, INK], [62, 38, 3, 3, INK],
      [52, 27, 14, 9, '#3f8fc4'], [52, 27, 14, 1, '#7fc4e8'], ...[53, 57, 61].flatMap((x) => bottle(x, 22)),
    ],
  }
}
export const VENDING: readonly WalkArt[] = [vending(3), vending(6), vending(8, true), vending(13, false, true)]

const DIGITS: Record<string, readonly string[]> = {
  '0': ['###', '#.#', '#.#', '#.#', '###'], '1': ['.#.', '##.', '.#.', '.#.', '###'], '2': ['###', '..#', '###', '#..', '###'], '3': ['###', '..#', '.##', '..#', '###'], '5': ['###', '#..', '###', '..#', '###'],
}
/** 一个像素占两格的大数字 */
const figures = (text: string, middle: number, y: number, color: string): Rect[] => {
  const from = Math.round(middle - (text.length * 8 - 2) / 2)
  return [...text].flatMap((char, i) => (DIGITS[char] ?? []).flatMap((row, r) => [...row].flatMap((dot, c): Rect[] => (dot === '#' ? [[from + i * 8 + c * 2, y + r * 2, 2, 2, color]] : []))))
}
/** 取款机：屏幕大，看得清数。`note` 是出来的那一张 */
const atm = (amount: string, note = false): WalkArt => ({
  w: 42,
  h: 47,
  rects: [
    [0, 0, 42, 47, '#2f6f5c'], [0, 0, 42, 9, '#5fae7d'], [0, 0, 42, 1, '#8fdc7a'], [0, 45, 42, 2, '#1f4a3e'],
    [2, 11, 38, 24, STEEL[2]], [3, 12, 36, 22, '#10241f'], ...figures(amount, 21, 14, '#8fdc7a'),
    [5, 37, 14, 7, STEEL[1]], ...[0, 1].flatMap((row) => [0, 1, 2, 3].map((i): Rect => [6 + i * 3, 38 + row * 3, 2, 2, CREAM])),
    [23, 37, 14, 2, INK], [23, 41, 14, 3, STEEL[1]], [25, 42, 10, 1, INK],
  ],
  ...(note ? { flicker: [
    [[26, 43, 8, 4, RED], [27, 44, 6, 2, '#ff9d8a'], [29, 44, 2, 2, CREAM]],
    [[27, 43, 8, 4, RED], [28, 44, 6, 2, '#ff9d8a'], [30, 44, 2, 2, CREAM]],
  ] as const } : {}),
})
/** 三千、一千、五百、三百、两百都不够，一百出来一张。每个数先亮出来，再说不够；第 0 张是还没插卡的 */
const TRIES = ['3000', '1000', '500', '300', '200'] as const
export const ATM: readonly WalkArt[] = [atm(''), ...TRIES.flatMap((amount) => [atm(amount), atm(amount)]), atm('100'), atm('100', true)]
/** 哪几张上写着「余额不足」 */
export const SHORT_OF: readonly number[] = TRIES.map((_, i) => 2 + i * 2)

/** 都是她自己讲这一段时的声音，27:42、28:31、28:36、29:11、29:14、54:38、55:06；取款机那句掐掉了中间的停顿，越试越快 */
export const ERRAND_VOICES = {
  boiler: { src: '/audio/voice-boiler.mp3', ms: 3290 },
  buying: { src: '/audio/voice-vend-1.mp3', ms: 1540 },
  fixer: { src: '/audio/voice-vend-2.mp3', ms: 3320 },
  phone: { src: '/audio/voice-vend-3.mp3', ms: 1180 },
  year: { src: '/audio/voice-vend-4.mp3', ms: 2200 },
  atm: { src: '/audio/voice-atm.mp3', ms: 8120 },
  hundred: { src: '/audio/voice-atm-2.mp3', ms: 3550 },
} as const
