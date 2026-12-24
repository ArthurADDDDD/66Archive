import type { SpriteFrame, SpriteName } from './pixel-art'
import type { Rect, WalkArt } from './walk-art'

/**
 * 最后一幕里每个人手上的事：炮炮啃鸭货，她啃甘蔗，壮壮吃面，小涡洗脸，朵朵东看西看。
 * 甘蔗是她 2018.02.22 直播里啃过的；鸭货是维护者说炮炮爱吃的；壮壮那碗面只是「在吃东西」，没有哪一场的出处。
 *
 * 坐标按小人自己那张画布算（含一格描边），可以画到身子外头去。
 */
export type Beat = { ms: number; pose?: SpriteFrame; hands?: readonly Rect[]; hop?: number }

const SKIN = '#ffdcc4'
const CREAM = '#fff6e6'
const INK = '#241d33'
const DUCK = '#9c3a26'
const DUCK_LIT = '#d0694a'
const CANE = '#8f6bb0'
const CANE_NODE = '#d8c4ea'
const CANE_FLESH = '#f3efc4'

/** 鸭脖：`left` 是还剩几格肉，啃完就是一根骨头 */
const neck = (x: number, y: number, left: number): Rect[] => [
  [x - 1, y, 8, 2, CREAM],
  ...(left > 0 ? [[x + 6 - left, y, left, 2, DUCK], [x + 6 - left, y, left, 1, DUCK_LIT]] as Rect[] : []),
]
const gnaw = (left: number): Rect[] => [...neck(4, 7, left), [3, 8, 1, 2, SKIN], [10, 8, 1, 2, SKIN]]
const hold = (left: number): Rect[] => [...neck(4, 10, left), [3, 10, 1, 2, SKIN], [10, 10, 1, 2, SKIN]]
/** 鼓着腮帮子嚼：左边一下，右边一下 */
const chew = (side: 0 | 1): Rect[] => [[side ? 9 : 4, 7, 1, 1, '#ffb9a0'], [6, 7, 2, 1, '#c9735f']]

/** 甘蔗：竖着拿在手里，咬的时候斜过来 */
const stick = (long: number): Rect[] => [
  ...Array.from({ length: long }, (_, i): Rect => [12, 12 - i, 2, 1, i % 5 === 4 ? CANE_NODE : CANE]), [12, 12 - long, 2, 1, CANE_FLESH], [11, 10, 3, 2, SKIN],
]
const nibble = (long: number): Rect[] => [
  ...Array.from({ length: Math.ceil(long / 2) }, (_, i): Rect => [7 + i * 2, 7 - i, 2, 2, i % 3 === 2 ? CANE_NODE : CANE]), [7, 7, 1, 1, CANE_FLESH], [9, 8, 2, 1, SKIN], [11, 7, 2, 1, SKIN],
]

/** 一碗面，冒着热气 */
const bowl = (puff: 0 | 1): Rect[] => [
  [3, 9, 8, 1, CREAM], [4, 10, 6, 1, '#7fb0e6'], [4, 11, 6, 1, CREAM], [5, 12, 4, 1, '#c9d4ff'], [4, 9, 6, 1, '#ffe3a3'], [2, 10, 2, 2, SKIN], [10, 10, 2, 2, SKIN],
  [puff ? 4 : 5, puff ? 3 : 5, 1, 2, '#dfe6ff'], [puff ? 9 : 8, puff ? 5 : 3, 1, 2, '#dfe6ff'],
]
const slurp = (tail: 0 | 1): Rect[] => [...bowl(tail), [6, 7, 1, 2 + tail, '#ffe3a3'], [8, 7, 1, 3 - tail, '#ffe3a3'], [9, 6, 5, 1, '#c98d55'], [9, 7, 3, 1, '#c98d55'], [11, 7, 1, 3, SKIN]]

/** 小涡抬爪子洗脸 */
const paw = (up: 0 | 1): Rect[] => [[4, 6 - up, 2, 4, '#a3978a'], [4, 6 - up, 2, 1, '#eadfce']]

const chews = (rounds: number, hands: (side: 0 | 1) => Rect[]): Beat[] => Array.from({ length: rounds * 2 }, (_, i) => ({ ms: 210, hands: hands((i % 2) as 0 | 1) }))
const LOOK: readonly Beat[] = [{ ms: 900, pose: 'left0' }, { ms: 260, pose: 'stand' }, { ms: 900, pose: 'right0' }, { ms: 500, pose: 'stand' }]
const BLINK: readonly Beat[] = [{ ms: 130, pose: 'blink' }, { ms: 1700, pose: 'stand' }, { ms: 130, pose: 'blink' }, { ms: 120, pose: 'stand' }, { ms: 130, pose: 'blink' }, { ms: 900, pose: 'stand' }]

/** 没人找的时候各自忙的事，一样一样轮着来 */
export const SOLO: Readonly<Partial<Record<SpriteName, readonly (readonly Beat[])[]>>> = {
  paopao: [
    [5, 3, 1].flatMap((left): Beat[] => [{ ms: 420, pose: 'stand', hands: hold(left + 1) }, { ms: 260, pose: 'blink', hands: gnaw(left + 1) }, { ms: 260, pose: 'stand', hands: gnaw(left) }, ...chews(3, (side) => [...hold(left), ...chew(side)])])
      .concat({ ms: 900, pose: 'stand', hands: hold(0) }, { ms: 700, pose: 'left0', hands: [] }),
    [...BLINK, ...LOOK],
  ],
  nvliu: [
    [15, 13, 11].flatMap((long): Beat[] => [{ ms: 700, pose: 'stand', hands: stick(long) }, { ms: 300, pose: 'right0', hands: nibble(long) }, { ms: 240, pose: 'blink', hands: nibble(long - 1) }, ...chews(4, (side) => [...stick(long - 2), ...chew(side)])])
      .concat({ ms: 800, pose: 'stand', hands: stick(9) }),
    [{ ms: 1400, pose: 'left0', hands: [] }, ...BLINK, { ms: 1200, pose: 'right0' }],
  ],
  zhuang: [
    [0, 1].flatMap((): Beat[] => [...chews(2, bowl), ...chews(3, slurp), ...chews(2, (side) => [...bowl(side), ...chew(side)])]).concat({ ms: 700, pose: 'blink', hands: bowl(0) }),
    [{ ms: 100, hands: [] }, ...LOOK, ...BLINK],
  ],
  duoduo: [
    LOOK,
    [{ ms: 300, pose: 'right1' }, { ms: 300, pose: 'right2' }, { ms: 300, pose: 'left1' }, { ms: 300, pose: 'left2' }, { ms: 500, pose: 'stand', hop: 4 }, { ms: 900, pose: 'stand', hop: 6 }],
    BLINK,
  ],
  xiaowo: [
    [...chews(4, paw), { ms: 600, pose: 'blink', hands: paw(0) }, ...chews(3, paw), { ms: 900, pose: 'stand', hands: [] }],
    [{ ms: 2600, pose: 'blink', hands: [] }, { ms: 1200, pose: 'stand' }],
  ],
}

/** 果子：她递过来的那一颗 */
const fruit = (x: number, y: number): Rect[] => [[x, y, 3, 3, '#ff9d3c'], [x, y, 2, 1, '#ffd08a'], [x + 1, y - 1, 1, 1, '#5fae7d']]
/** 她往左递出去 */
export const OFFER: readonly Rect[] = [[0, 9, 4, 2, '#ffc22e'], [-2, 9, 2, 2, SKIN], ...fruit(-5, 8)]
/** 朵朵两只手捧着，低头咬 */
export const MUNCH: readonly (readonly Rect[])[] = [[...fruit(4, 6), [3, 7, 1, 1, SKIN], [7, 7, 1, 1, SKIN]], [...fruit(4, 5), [3, 6, 1, 1, SKIN], [7, 6, 1, 1, SKIN]]]
/** 她伸手摸小涡的脑袋 */
export const PAT: readonly (readonly Rect[])[] = [0, 1].map((up): Rect[] => [[10, 10, 3, 2, '#fffdf5'], [13, 9 - up, 4, 2, SKIN]])
/** 壮壮甩逗猫棒：羽毛在 [x, y] */
const wand = (x: number, y: number): Rect[] => [
  [0, 9, 3, 2, SKIN], ...Array.from({ length: 8 }, (_, i): Rect => [-i, 8 - i, 1, 1, '#c98d55']), ...Array.from({ length: Math.max(0, y + 1) }, (_, i): Rect => [Math.round(-7 + ((x + 8) * i) / Math.max(1, y)), i + 1, 1, 1, '#dfe6ff']),
  [x, y + 1, 3, 2, '#ff8fb0'], [x + 1, y, 1, 4, '#ffd0de'],
]
export const WAND = { left: wand(-19, 4), right: wand(-7, 4), low: wand(-14, 8), up: wand(-12, -2) } as const

/** 炮炮脚边那一盒鸭货 */
export const DUCK_BOX: WalkArt = {
  w: 15,
  h: 11,
  rects: [
    [2, 2, 3, 5, DUCK], [2, 2, 1, 5, DUCK_LIT], [6, 0, 3, 6, DUCK], [6, 0, 1, 6, DUCK_LIT], [10, 2, 3, 5, DUCK], [10, 2, 1, 5, DUCK_LIT], [2, 1, 2, 1, CREAM], [10, 1, 2, 1, CREAM],
    [0, 5, 15, 6, INK], [1, 5, 13, 1, CREAM], [1, 6, 13, 4, '#d9403c'], [3, 7, 9, 2, CREAM], [5, 7, 2, 1, DUCK], [8, 8, 2, 1, DUCK],
  ],
}
