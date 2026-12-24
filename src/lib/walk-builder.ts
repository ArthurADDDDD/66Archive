import { spriteCells, type SpriteName } from './pixel-art'
import type { Rect, WalkArt } from './walk-art'

/**
 * 《勇者斗恶龙：创世小玩家》那一段，2016.05.10 起玩了半个月。每样东西都是录像里真有的一幕，引号里的字照她说的写。
 * - 起名字：05.10 BV14s411B7qn P1 6:46～8:30。先打 66，框里变成「####」，她说「为什么？连数字都不让用啊」（7:21），最后打的是「史學生肉」（7:50）。
 * - 两张床：同一场 P1 29:31，游戏里的姑娘说「两个睡觉的地方就更好了……我就可以睡在你旁边了」，她回「我们熟吗」（29:41）。
 * - 悬空的木块：同一场 P4 43:18「这为什么会悬在半空中啊，这不符合……牛顿，哭啦！」，05.16 又一回：「牛顿又哭晕在厕所」（P2 6:27）。
 * - 帽子：同一场 P5 7:35「怎么总有人问什么游戏啊，以后我是不是应该戴个帽子，然后把游戏名掖在帽子上，大家才会看得见」。
 * - 旅馆：同一场 P5 36:12 要改成旅馆，36:25「哎呀呀，做错了，道具店了」。
 * - 拆迁办：同一场 P4 17:39「所到之处，无所不拆」、8:02「根本停不下来」，弹幕刷「前有魔王后有66拆迁办啊」；05.26 她自称「拆迁办主任」（BV1ns411i74m P1 43:47、55:28）。
 */
const OUTLINE = '#fff6e6'
const RED = '#d9403c'
const [WOOD, LIGHT, DEEP] = ['#a9713f', '#c98d55', '#7a5230']
const person = (who: SpriteName, x: number, y: number, colors: Readonly<Record<string, string>>): Rect[] => spriteCells(who, 'stand', OUTLINE).map(([cx, cy, color]) => [cx + x, cy + y, 1, 1, colors[color] ?? color])

/** 起名字的框：打了 66、变成 ####、最后起好了；底下是抡着大木槌的她 */
export const BUILDER: readonly WalkArt[] = [0, 1, 2].map((step): WalkArt => ({
  w: 38,
  h: 36,
  rects: [
    [0, 0, 38, 13, OUTLINE], [1, 1, 36, 11, '#17142e'],
    [24, 30, 12, 6, '#8a5a33'], [24, 30, 12, 2, '#5fae7d'], [27, 33, 2, 1, '#6d4426'], [32, 34, 2, 1, '#6d4426'],
    ...(step === 2 ? [[26, 24, 8, 6, WOOD], [26, 24, 8, 1, LIGHT], [26, 27, 8, 1, DEEP]] as Rect[] : []),
    ...person('nvliu', 4, 19, { '#ffc22e': '#5fae7d', '#fffdf5': '#8a5a33' }),
  ],
  flicker: step === 2
    ? [[[16, 22, 1, 10, WOOD], [13, 18, 8, 5, LIGHT], [13, 18, 1, 5, DEEP], [20, 18, 1, 5, DEEP]], [[17, 28, 7, 1, WOOD], [23, 23, 5, 8, LIGHT], [23, 23, 5, 1, DEEP], [23, 30, 5, 1, DEEP]]]
    : [[[7, 10, 5, 1, OUTLINE]], []],
}))

/** 稻草床：铺盖、枕头 */
const bed = (x: number): Rect[] => [[x, 20, 13, 6, '#d9a93f'], [x, 20, 13, 1, '#f2d27a'], [x, 24, 13, 2, '#b8862a'], [x + 1, 19, 4, 2, OUTLINE], [x + 6, 21, 6, 2, '#5fae7d']]
/** 一间小屋：一张床、两张床；中间站着游戏里那个姑娘 */
export const BEDROOM: readonly WalkArt[] = [false, true, true].map((two): WalkArt => ({
  w: 46,
  h: 30,
  rects: [
    [2, 4, 42, 26, '#5b3d28'], ...[9, 15, 21, 27].map((y): Rect => [2, y, 42, 1, '#4c3221']),
    [0, 3, 2, 27, WOOD], [44, 3, 2, 27, WOOD], [0, 0, 46, 4, LIGHT], [0, 3, 46, 1, DEEP],
    [6, 8, 7, 6, '#ffe39a'], [9, 8, 1, 6, DEEP], [33, 8, 7, 6, '#ffe39a'], [36, 8, 1, 6, DEEP],
    ...bed(3).map(([x, y, w, h, color]): Rect => [x, y + 4, w, h, color]), ...(two ? bed(30).map(([x, y, w, h, color]): Rect => [x, y + 4, w, h, color]) : []),
    ...person('nvliu', 16, 13, { '#241d33': '#e8b84a', '#ffc22e': '#e98aa5', '#4c6fc4': '#b85c7a' }), [19, 15, 8, 1, RED],
  ],
}))

/** 悬在半空的一块木头；顶过以后往下掉眼泪 */
export const FLOATING: readonly WalkArt[] = [0, 1, 2].map((tears): WalkArt => ({
  w: 14,
  h: 14,
  rects: [
    [0, 0, 14, 14, '#241d33'], [1, 1, 12, 12, WOOD], [1, 1, 12, 1, LIGHT], ...[4, 8].map((y): Rect => [1, y, 12, 1, DEEP]), [1, 12, 12, 1, DEEP],
    [4, 2, 1, 2, DEEP], [9, 5, 1, 3, DEEP], [5, 9, 1, 3, DEEP],
  ],
  ...(tears ? { flicker: [[[3, 15, 1, 2, '#7fe3ff'], [10, 18, 1, 2, '#7fe3ff'], ...(tears > 1 ? [[6, 20, 1, 2, '#7fe3ff'], [7, 16, 1, 2, '#7fe3ff']] as Rect[] : [])], [[3, 19, 1, 2, '#7fe3ff'], [10, 15, 1, 2, '#7fe3ff'], ...(tears > 1 ? [[6, 16, 1, 2, '#7fe3ff'], [7, 21, 1, 2, '#7fe3ff']] as Rect[] : [])]] } : {}),
}))

/** 一顶草帽，帽檐上掖着张小卡片（字由网页写在她头顶） */
const straw = (x: number, y: number): Rect[] => [
  [x, y + 5, 14, 2, '#e8c35a'], [x, y + 6, 14, 1, '#b8862a'], [x + 3, y + 1, 8, 4, '#f2d27a'], [x + 4, y, 6, 1, '#f2d27a'], [x + 3, y + 4, 8, 1, RED],
  [x + 8, y - 2, 5, 6, OUTLINE], [x + 9, y - 1, 3, 1, '#241d33'], [x + 9, y + 1, 3, 1, '#241d33'],
]
export const CAP: WalkArt = { w: 14, h: 7, rects: straw(0, 0) }
export const HAT_STAND: readonly WalkArt[] = [true, false].map((hung): WalkArt => ({
  w: 14,
  h: 24,
  rects: [[6, 6, 2, 17, WOOD], [7, 6, 1, 17, DEEP], [2, 22, 10, 2, DEEP], [4, 21, 6, 1, WOOD], ...(hung ? straw(0, 3) : [[5, 5, 4, 2, LIGHT] as Rect])],
}))

const plank = (x: number, y: number, w: number, h: number): Rect[] => [[x, y, w, h, WOOD], ...Array.from({ length: Math.floor(h / 4) }, (_, i): Rect => [x, y + 3 + i * 4, w, 1, DEEP]), [x, y, w, 1, LIGHT]]
/** 招牌挂错了的那栋小楼：好好的两层（招牌换一块）、没了顶、剩一层、一地木头 */
export const HOUSE: readonly WalkArt[] = [0, 0, 1, 2, 3].map((gone): WalkArt => ({
  w: 48,
  h: 34,
  rects: gone === 3
    ? [[2, 30, 9, 4, WOOD], [2, 30, 9, 1, LIGHT], [13, 31, 6, 3, DEEP], [21, 29, 7, 5, WOOD], [21, 29, 7, 1, LIGHT], [30, 31, 8, 3, '#8d95b8'], [39, 30, 7, 4, WOOD], [39, 30, 7, 1, LIGHT], [16, 30, 3, 1, '#c9584a'], [33, 30, 3, 1, '#c9584a']]
    : [
      ...plank(3, 22, 42, 12), [20, 24, 8, 10, '#3a2a1d'], [21, 25, 6, 9, '#5b3d28'], [25, 29, 1, 1, '#ffc22e'], [7, 25, 7, 5, '#ffe39a'], [10, 25, 1, 5, DEEP], [34, 25, 7, 5, '#ffe39a'], [37, 25, 1, 5, DEEP],
      ...(gone < 2 ? [...plank(5, 11, 38, 11), [13, 12, 22, 9, OUTLINE], [14, 13, 20, 7, '#241d33']] as Rect[] : [[4, 20, 5, 2, WOOD], [31, 20, 6, 2, WOOD], [31, 20, 6, 1, LIGHT]] as Rect[]),
      ...(gone < 1 ? [[1, 8, 46, 3, '#c9584a'], [4, 5, 40, 3, '#d9695a'], [8, 2, 32, 3, '#c9584a'], [13, 0, 22, 2, '#d9695a'], [1, 10, 46, 1, '#8f3a31']] as Rect[] : gone < 2 ? [[7, 9, 6, 2, WOOD], [35, 9, 5, 2, '#c9584a']] as Rect[] : []),
    ],
}))

/** 开局先在空地上插一面旗，周围亮起来，才开始盖房子 */
export const BANNER: WalkArt = {
  w: 26,
  h: 36,
  rects: [
    [4, 33, 18, 3, '#7a5230'], [6, 31, 14, 2, '#a9713f'], [6, 31, 14, 1, '#c98d55'],
    [12, 2, 2, 30, '#c98d55'], [12, 2, 1, 30, '#e8c79a'], [11, 0, 4, 3, '#ffe3a3'],
    [14, 5, 10, 13, '#ffb14a'], [14, 5, 10, 1, '#ffe3a3'], [14, 18, 8, 2, '#ffb14a'], [14, 20, 5, 1, '#e58a2c'], [22, 6, 2, 12, '#e58a2c'],
    [17, 8, 4, 1, '#fff6e6'], [18, 9, 2, 6, '#fff6e6'], [16, 11, 6, 1, '#fff6e6'],
  ],
  flicker: [[[2, 26, 1, 2, '#ffe3a3'], [22, 24, 1, 2, '#ffe3a3'], [8, 20, 1, 1, '#ffe3a3']], [[3, 22, 1, 2, '#ffe3a3'], [21, 28, 1, 2, '#ffe3a3'], [9, 14, 1, 1, '#ffe3a3']]],
}
