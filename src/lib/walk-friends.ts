import { spriteCells, type SpriteName } from './pixel-art'
import type { Rect, WalkArt } from './walk-art'

/**
 * 直播里认识的人，和一起去过的地方。衣服照当时的照片画；谁长什么样没有照片能对上的，只画个普通小人，写上名字。
 */
const OUTLINE = '#fff6e6'
const SKIN = '#ffdcc4'

/** 照着一家人的小人换身衣服 */
export function person(who: SpriteName, x: number, y: number, colors: Readonly<Record<string, string>>): Rect[] {
  return spriteCells(who, 'stand', OUTLINE).map(([cx, cy, color]) => [cx + x, cy + y, 1, 1, colors[color] ?? color])
}
const [RED, BLUE] = ['#d9403c', '#3a4a86']
/** 右手举起来晃 */
export const wave = (x: number, y: number, sleeve: string): WalkArt['flicker'] => [
  [[x + 11, y + 6, 2, 5, sleeve], [x + 11, y + 4, 2, 2, SKIN]],
  [[x + 11, y + 7, 2, 4, sleeve], [x + 12, y + 5, 2, 2, SKIN], [x + 12, y + 7, 1, 1, sleeve]],
]
const both = (...all: readonly WalkArt['flicker'][]): WalkArt['flicker'] => [all.flatMap((one) => one?.[0] ?? []), all.flatMap((one) => one?.[1] ?? [])]

/**
 * 2017.04.22《寻找霹雳侠》收官那期（BV1S5CYY9EMS）。口号是「女流负责答题，壮壮负责惩罚」（24:33），答对了给鱼丸，答错了给黑鱼丸，一颗弹一下皮筋：桌上摆着一盘黄皮筋，壮壮戴上护目镜挨弹，她自己也动手（1:40:20）。鱼丸是橙色的小球。
 * 题目是他们那天真答过的第十六题（1:22:15）：「闭月」指的是哪一位。她按朝代排了半天，先选 A，又改成 B，对了。
 * 大梁穿黑色船长服、戴三角帽；凯源（字幕写「源儿」）一身红军装，胸前两条白带子，高高的黑帽子。
 */
const LIANG = (x: number, y: number): Rect[] => [
  ...person('paopao', x, y, { [RED]: '#241d33', [BLUE]: '#241d33' }),
  [x + 1, y - 1, 10, 3, '#17131f'], [x + 3, y - 2, 6, 1, '#17131f'], [x, y, 1, 2, '#17131f'], [x + 11, y, 1, 2, '#17131f'], [x + 1, y + 2, 10, 1, '#ffc22e'],
  [x + 3, y + 10, 2, 1, RED], [x + 7, y + 10, 2, 1, RED], [x + 5, y + 10, 2, 3, OUTLINE], [x + 4, y + 13, 4, 1, '#ffc22e'],
]
const KAI = (x: number, y: number): Rect[] => [
  ...person('paopao', x, y, { [BLUE]: '#5b4aa0' }),
  [x + 2, y - 5, 8, 7, '#17131f'], [x + 2, y + 1, 8, 1, '#ffc22e'],
  [x + 3, y + 10, 1, 1, OUTLINE], [x + 4, y + 11, 1, 1, OUTLINE], [x + 5, y + 12, 2, 1, OUTLINE], [x + 7, y + 11, 1, 1, OUTLINE], [x + 8, y + 10, 1, 1, OUTLINE], [x + 4, y + 13, 1, 1, OUTLINE], [x + 7, y + 13, 1, 1, OUTLINE],
]
/** 节目组摆在墙角的一副金盔甲 */
const ARMOUR: readonly Rect[] = [
  [78, 8, 6, 6, '#e0a92e'], [79, 7, 4, 1, '#ffc22e'], [79, 10, 4, 1, '#241d33'], [80, 4, 1, 3, '#d9403c'], [81, 3, 1, 4, '#d9403c'],
  [76, 14, 10, 8, '#ffc22e'], [75, 15, 2, 6, '#c98a1c'], [85, 15, 2, 6, '#c98a1c'], [80, 15, 2, 6, '#e0a92e'], [77, 22, 8, 2, '#c98a1c'], [77, 24, 3, 8, '#e0a92e'], [82, 24, 3, 8, '#e0a92e'], [76, 32, 4, 2, '#c98a1c'], [82, 32, 4, 2, '#c98a1c'],
]
/** 长桌，桌上一只装鱼丸的玻璃碗、一盘黄皮筋 */
const TABLE = (balls: number): Rect[] => [
  [0, 22, 74, 2, '#a9713f'], [0, 24, 74, 1, '#5b3b25'], [2, 25, 70, 9, '#7a5230'], [4, 27, 31, 5, '#6b4526'], [39, 27, 31, 5, '#6b4526'],
  [19, 21, 10, 1, '#3a4bd0'], [20, 20, 8, 1, '#ffd66b'], [22, 19, 4, 1, '#e0a92e'],
  [45, 17, 10, 1, '#dfe7f1'], [45, 18, 1, 3, '#a9b9ee'], [54, 18, 1, 3, '#a9b9ee'], [46, 21, 8, 1, '#a9b9ee'],
  ...([[47, 19], [50, 19], [52, 19], [48, 17], [51, 17], [49, 15]] as const).slice(0, balls).map(([x, y]): Rect => [x, y, 2, 2, '#ff9d4d']),
]
export const PILI_TABLE: readonly WalkArt[] = [
  { w: 87, h: 34, rects: [...ARMOUR, ...LIANG(5, 7), ...KAI(56, 7), ...TABLE(2)] },
  { w: 87, h: 34, rects: [...ARMOUR, ...LIANG(5, 7), ...KAI(56, 7), ...TABLE(6)], flicker: both(wave(5, 7, '#241d33'), wave(56, 7, RED)) },
]
/** 画架上的一块牌子，上面写着节目名和题目 */
export const PILI_BOARD: WalkArt = {
  w: 46,
  h: 38,
  rects: [
    [8, 24, 2, 14, '#4a3423'], [36, 24, 2, 14, '#4a3423'], [22, 24, 2, 12, '#3a2a1c'],
    [0, 0, 46, 25, '#ffc22e'], [1, 1, 44, 23, '#c98a1c'], [2, 2, 42, 21, '#a8232c'], [2, 2, 42, 10, '#c2352f'],
  ],
}
/** 悬在头上的四个答案。顶开以后：对的冒出鱼丸，错的冒出黑鱼丸 */
const LETTERS = {
  a: ['.##.', '#..#', '####', '#..#', '#..#'], b: ['###.', '#..#', '###.', '#..#', '###.'],
  c: ['.###', '#...', '#...', '#...', '.###'], d: ['###.', '#..#', '#..#', '#..#', '###.'],
} as const
export type Answer = keyof typeof LETTERS
export const RIGHT: Answer = 'b'
export function answerArt(letter: Answer): readonly WalkArt[] {
  const mark = (color: string): Rect[] => LETTERS[letter].flatMap((row, y) => [...row].flatMap((on, x): Rect[] => (on === '#' ? [[3 + x * 2, 14 + y * 2 - 2, 2, 2, color]] : [])))
  const box = (face: string, edge: string, top: string): Rect[] => [[0, 10, 14, 14, '#241d33'], [1, 11, 12, 12, face], [1, 11, 12, 1, top], [1, 22, 12, 1, edge]]
  const ball = (x: number, y: number, body: string, shine: string): Rect[] => [[x + 1, y, 3, 1, body], [x, y + 1, 5, 3, body], [x + 1, y + 4, 3, 1, body], [x + 1, y + 1, 1, 1, shine]]
  const right = letter === RIGHT
  const out = right ? [...ball(-2, 4, '#ff9d4d', '#ffe39a'), ...ball(4, 1, '#ff9d4d', '#ffe39a'), ...ball(11, 4, '#ff9d4d', '#ffe39a')] : ball(4, 4, '#3a3f58', '#8f97bd')
  return [
    { w: 14, h: 24, rects: [...box('#e08a1c', '#a8610f', '#ffc22e'), ...mark(OUTLINE)] },
    { w: 14, h: 24, rects: [...out, ...(right ? box('#3f8a63', '#2c6a4a', '#8fe3b8') : box('#5b628a', '#454b6e', '#8f97bd')), ...mark(right ? OUTLINE : '#a9b1c9')] },
  ]
}

/** 《我的世界》里的小人：方脑袋。皮肤照录像里各人当时用的画；`face` 是脸上的东西，从头的左上角算 */
type Skin = { head: string; face: readonly Rect[]; shirt: string; sleeve: string; pants: string; coat?: readonly Rect[] }
const eyes = (y: number, color: string): readonly Rect[] => [[1, y, 2, 1, color], [5, y, 2, 1, color]]
const SKINS = {
  /** a_chu：从头到脚一身白，两只小眼睛，一条笑着的嘴 */
  chu: { head: '#e6e9f5', face: [[1, 4, 1, 1, '#241d33'], [6, 4, 1, 1, '#241d33'], [2, 5, 4, 1, '#241d33']], shirt: '#d3d8ea', sleeve: '#e6e9f5', pants: '#c3cbe6' },
  /** old__cat：灰白条纹的猫 */
  cat: { head: '#c3c7d6', face: [[0, 0, 2, 2, '#ff9ebb'], [6, 0, 2, 2, '#ff9ebb'], [2, 1, 1, 2, '#7f8599'], [5, 1, 1, 2, '#7f8599'], ...eyes(4, '#241d33'), [3, 5, 2, 1, '#ff8fb0']], shirt: '#e6e9f5', sleeve: '#a9b1c9', pants: '#a9b1c9', coat: [[0, 9, 1, 1, '#7f8599'], [7, 9, 1, 1, '#7f8599'], [0, 11, 1, 1, '#7f8599'], [7, 11, 1, 1, '#7f8599'], [1, 14, 3, 1, '#7f8599'], [5, 14, 2, 1, '#7f8599']] },
  /** Cheng_brother：白盔甲，眼睛上一道黑罩子 */
  long: { head: '#eef0f8', face: [[0, 3, 8, 2, '#241d33'], [5, 3, 1, 1, '#d9403c']], shirt: '#eef0f8', sleeve: '#c3cbe6', pants: '#d3d8ea', coat: [[1, 10, 6, 1, '#241d33'], [0, 11, 1, 1, '#241d33'], [7, 11, 1, 1, '#241d33'], [1, 15, 3, 1, '#241d33'], [5, 15, 2, 1, '#241d33']] },
  /** Snow_fish：黑头发，红黑格子外套 */
  fish: { head: SKIN, face: [[0, 0, 8, 3, '#2b2230'], [0, 3, 2, 3, '#2b2230'], [7, 3, 1, 3, '#2b2230'], [3, 4, 1, 1, '#3a2a3a'], [5, 4, 1, 1, '#3a2a3a']], shirt: '#c8432f', sleeve: '#c8432f', pants: '#2b2230', coat: [[3, 8, 2, 5, '#2b2230'], [1, 10, 2, 1, '#2b2230'], [5, 10, 2, 1, '#2b2230']] },
  /** Monk_Bai：长颈鹿那样的黄，白格子 */
  bai: { head: '#f0d34a', face: [[2, 0, 1, 2, '#fff6e6'], [6, 0, 1, 3, '#fff6e6'], [0, 2, 3, 1, '#fff6e6'], [4, 1, 2, 1, '#fff6e6'], [2, 4, 1, 1, '#241d33'], [5, 4, 1, 1, '#241d33'], [3, 6, 2, 1, '#b5872a'], [1, 5, 1, 1, '#ffb36b'], [6, 5, 1, 1, '#ffb36b']], shirt: '#f0d34a', sleeve: '#f0d34a', pants: '#f0d34a', coat: [[3, 8, 1, 5, '#fff6e6'], [1, 10, 6, 1, '#fff6e6'], [0, 11, 1, 1, '#fff6e6'], [7, 10, 1, 1, '#fff6e6'], [1, 15, 3, 1, '#fff6e6'], [5, 14, 2, 1, '#fff6e6']] },
  /** Dormant_K：蓝绿头发，白袖子，黑背心（2017 年那几场） */
  k: { head: SKIN, face: [[0, 0, 8, 3, '#2f8fa3'], [0, 3, 1, 2, '#2f8fa3'], [7, 3, 1, 2, '#2f8fa3'], [1, 4, 2, 1, '#ffffff'], [5, 4, 2, 1, '#ffffff'], [2, 4, 1, 1, '#3f5fa8'], [5, 4, 1, 1, '#3f5fa8'], [3, 6, 2, 1, '#c98d6b']], shirt: '#2b2230', sleeve: '#fff6e6', pants: '#3a3550' },
} satisfies Record<string, Skin>

const at = (rects: readonly Rect[], x: number, y: number): Rect[] => rects.map(([dx, dy, w, h, color]) => [dx + x, dy + y, w, h, color])
const face = ({ head, face: marks }: Skin, x: number, y: number): Rect[] => [[x, y, 8, 8, head], ...at(marks, x, y)]
const blocky = (skin: Skin, x: number, y: number): Rect[] => [
  [x - 1, y - 1, 10, 10, OUTLINE], [x, y + 9, 8, 9, OUTLINE], [x - 1, y + 8, 10, 6, OUTLINE],
  ...face(skin, x, y),
  [x + 1, y + 8, 6, 5, skin.shirt], [x, y + 8, 1, 5, skin.sleeve], [x + 7, y + 8, 1, 5, skin.sleeve], [x + 1, y + 13, 6, 4, skin.pants], ...at(skin.coat ?? [], x, y), [x + 4, y + 13, 1, 4, '#1b2142'],
]

/**
 * 2016.06.29 大周重新开张第一天的宿舍（BV1Ys411v77B P1 51:40 起，条目 2016-06-29-live-01）。
 * 她插好「1号床位」到「5号床位」，把人叫到门口，在聊天栏里打：「一共有五个数字，大家随机自己挑选一个」。
 * 1 阿处（a_chu）、2 老猫（old__cat）、3 小龙（她打「小龙选几」，Cheng_brother 答 3）、5 大神（Snow_fish）——剩下的 4 号是她自己，挨着狗窝。
 * 小白（Monk_Bai）说「4号可以 跟我邻居」，她就把狗挪出去，给他摆了张床，牌子上写「小白卧榻」。
 * 小龙、大神、小白是她自己打的字；阿处、老猫照弹幕的写法（好几场都这么叫）。大神不是 K神，K神第二天才来。
 */
const BED_X = [4, 17, 30, 43, 56] as const
const SLEEPERS = [SKINS.chu, SKINS.cat, SKINS.long, null, SKINS.fish] as const
const DIGITS = [[[1, 0, 1, 5], [0, 1, 1, 1]], [[0, 0, 3, 1], [2, 1, 1, 1], [0, 2, 3, 1], [0, 3, 1, 1], [0, 4, 3, 1]], [[0, 0, 3, 1], [2, 1, 1, 3], [0, 2, 2, 1], [0, 4, 3, 1]], [[0, 0, 1, 3], [2, 0, 1, 5], [1, 2, 1, 1]], [[0, 0, 3, 1], [0, 1, 1, 1], [0, 2, 3, 1], [2, 3, 1, 1], [0, 4, 3, 1]]] as const
const bed = (x: number, who: Skin | null): Rect[] => [
  [x, 19, 10, 9, '#e6e9f5'], [x, 27, 10, 1, '#c3cbe6'],
  // 睡着了，眼睛闭上
  ...(who ? face(who, x + 1, 20) : []),
  [x, 28, 10, 6, '#c2352f'], [x, 28, 10, 1, '#e0483e'], [x, 34, 2, 2, '#7a5230'], [x + 8, 34, 2, 2, '#7a5230'],
]
const board = (x: number, digit: (typeof DIGITS)[number]): Rect[] => [[x + 1, 3, 8, 8, '#7a5230'], [x + 1, 3, 8, 7, '#d9b27c'], ...digit.map(([dx, dy, w, h]): Rect => [x + 4 + dx, 4 + dy, w, h, '#3a2a1c'])]
/** 戴红项圈的狗 */
const hound = (x: number, y: number): Rect[] => [[x, y + 2, 2, 1, '#c3cbe6'], [x + 1, y + 3, 7, 4, '#e6e9f5'], [x + 7, y + 2, 1, 5, '#d9403c'], [x + 8, y + 1, 4, 5, '#eef0f8'], [x + 8, y, 1, 1, '#c3cbe6'], [x + 11, y, 1, 1, '#c3cbe6'], [x + 10, y + 2, 1, 1, '#241d33'], [x + 12, y + 3, 1, 2, '#241d33'], [x + 1, y + 7, 1, 3, '#c3cbe6'], [x + 3, y + 7, 1, 3, '#e6e9f5'], [x + 6, y + 7, 1, 3, '#c3cbe6'], [x + 8, y + 7, 1, 3, '#e6e9f5']]
const FENCE: readonly Rect[] = [[70, 28, 19, 1, '#c98d55'], [70, 32, 19, 1, '#c98d55'], ...[70, 79, 87].map((x): Rect => [x, 26, 2, 10, '#a9713f'])]
const ROOM: readonly Rect[] = [
  [0, 0, 92, 41, '#7a5230'], [2, 2, 88, 34, '#a87f4e'], ...[5, 11, 17, 23, 29, 35].map((y): Rect => [2, y, 88, 1, '#956e41']), [2, 36, 88, 5, '#8a6238'], [2, 36, 88, 1, '#c98d55'],
  ...[29, 68].flatMap((x): Rect[] => [[x, 6, 1, 5, '#5b3a29']]),
]
const torches = (tall: number): Rect[] => [29, 68].flatMap((x): Rect[] => [[x, 5 - tall, 1, 1 + tall, '#ffc22e'], [x - tall, 5, 1 + tall * 2, 1, '#ff9d4d']])
export const DORM: readonly WalkArt[] = [
  { w: 106, h: 41, rects: [...ROOM, ...BED_X.flatMap((x, i) => board(x, DIGITS[i])), ...bed(BED_X[3], null), ...SLEEPERS.flatMap((who, i) => (who ? blocky(who, BED_X[i] + 1, 19) : [])), ...blocky(SKINS.bai, 72, 19), ...hound(75, 26), ...FENCE], flicker: [torches(1), torches(0)] },
  { w: 106, h: 41, rects: [...ROOM, ...BED_X.flatMap((x, i) => board(x, DIGITS[i])), ...SLEEPERS.flatMap((who, i) => bed(BED_X[i], who)), ...bed(74, SKINS.bai), ...hound(93, 31)], flicker: [torches(1), torches(0)] },
]
/** 名牌贴在各人头顶，睡下了也还在 */
export const DORM_TAGS = [['home-walk-citizen-chu', 9], ['home-walk-citizen-cat', 22], ['home-walk-citizen-long', 35], ['home-walk-citizen-fish', 61]] as const

/** 一层一层往上垒的木块 */
const layer = (y: number): Rect[] => [0, 6, 12].flatMap((x, i): Rect[] => [[x + 1, y, 6, 6, i % 2 ? '#c98d55' : '#b97f49'], [x + 1, y, 6, 1, '#dca56a'], [x + 1, y + 5, 6, 1, '#7a5230']])
/**
 * 大周里总能见到的水友：小白站在自己垒的塔上，弹幕叫他「建塔狂魔」；K神建得又快又好。
 * 出处是弹幕：BV1gx411n7Rf、BV1Hs411y7ma、BV1PW411i7Gv；2015.07.28 建筑大赛的截图里，聊天栏也有 xiaobai（画廊 g55-t2015_221）。
 */
export const CITIZENS: readonly WalkArt[] = [0, 1, 2].map((floors) => ({
  w: 40,
  h: 38,
  rects: [
    ...Array.from({ length: floors }, (_, i) => layer(32 - i * 6)).flat(),
    ...blocky(SKINS.bai, 6, 21 - floors * 6),
    ...blocky(SKINS.k, 27, 21),
  ],
}))
/** 小白头顶的名字跟着塔往上走 */
export const CITIZEN_TAGS = [10, 4, -2] as const

/** 2019.07.17 纳斯达克的敲钟台：她穿白西装站在台上，背后一整面红红绿绿的屏（画廊 g55-tb20190718_6197837919_1_3934） */
const TICKER: readonly Rect[] = [
  [0, 0, 58, 26, '#1b2142'],
  ...[0, 1, 2].flatMap((row) => [0, 1, 2, 3].map((col): Rect => [1 + col * 14, 1 + row * 8, 13, 7, ['#2d2c66', '#1f4a66', '#26326a'][(row + col) % 3]])),
  ...[0, 1, 2].flatMap((row) => [0, 1, 2, 3].flatMap((col): Rect[] => {
    const [x, y, up] = [2 + col * 14, 3 + row * 8, (row * 3 + col) % 3 !== 1]
    return [[x, y, 5, 2, '#a9b9ee'], [x + 7, y + (up ? 1 : 0), 3, 1, up ? '#6ccf8a' : '#ff6b6b'], [x + 8, y + (up ? 0 : 1), 1, 1, up ? '#6ccf8a' : '#ff6b6b'], [x, y + 3, 9, 1, up ? '#3f8a63' : '#a8323c']]
  })),
]
const PODIUM: readonly Rect[] = [
  ...person('nvliu', 34, 15, { '#ffc22e': '#fff6e6', '#fffdf5': '#e6e9f5' }),
  // 台上那只斗鱼的鲨鱼
  [22, 19, 6, 6, '#a9b1c9'], [23, 17, 2, 2, '#a9b1c9'], [28, 21, 2, 3, '#a9b1c9'], [23, 21, 1, 1, '#241d33'], [26, 21, 1, 1, '#241d33'], [23, 23, 4, 2, '#fff6e6'],
  [4, 25, 50, 4, '#e6e9f5'], [4, 28, 50, 1, '#a9b1c9'], [12, 29, 34, 9, '#241d33'], [12, 29, 2, 9, '#a9b1c9'], [44, 29, 2, 9, '#a9b1c9'],
]
const CONFETTI = (shift: number): Rect[] => Array.from({ length: 16 }, (_, i): Rect => [(i * 17 + shift * 3) % 57, (i * 11 + shift * 5) % 24, 1, 2, ['#ffc22e', '#ff8fb0', '#7fe3ff', '#ff9d4d'][i % 4]])
export const NASDAQ: readonly WalkArt[] = [
  { w: 58, h: 38, rects: [...TICKER, ...PODIUM] },
  { w: 58, h: 38, rects: [...TICKER, ...PODIUM], flicker: [CONFETTI(0), CONFETTI(1)] },
]

/**
 * 壮壮的外号：她起的叫「安神豆腐脑」，他自己改成了「渣」（BV1LPgy6yEMZ 1:07），一叫叫了十年。
 * 一碗豆腐脑晃着晃着就散了，招牌跟着变，散了就不再复原。
 */
/** 白帽子、白褂子，手里一把铜勺伸向碗里 */
const TOFU_MAKER = (x: number, y: number): Rect[] => [
  ...person('zhuang', x, y, { '#4fa3d8': '#fff6e6' }), ...EYES_AT(x, y, 3, 8),
  [x + 2, y - 3, 8, 1, OUTLINE], [x + 1, y - 2, 10, 3, OUTLINE], [x + 2, y - 2, 8, 3, '#ffffff'], [x + 2, y, 8, 1, '#c9d2e6'],
  [x - 4, y + 9, 5, 1, '#c98d55'], [x - 6, y + 9, 2, 2, '#e0a92e'],
]
const EYES_AT = (x: number, y: number, left: number, right: number): Rect[] => [[x + left, y + 5, 1, 1, '#241d33'], [x + right, y + 5, 1, 1, '#241d33']]
const STALL = (bowl: number, crumbs: boolean): Rect[] => [
  // 做豆腐的师傅站在台子后头，台面挡住他下半身
  ...TOFU_MAKER(25, 15),
  [3, 9, 2, 20, '#7a5230'], [37, 9, 2, 20, '#7a5230'],
  [1, 0, 40, 10, '#7a5230'], [2, 1, 38, 8, '#241d33'],
  ...Array.from({ length: 7 }, (_, i): Rect => [i * 6, 10, 6, 3, i % 2 ? '#fff6e6' : '#5fae7d']),
  [0, 26, 42, 2, '#c98d55'], [1, 28, 40, 11, '#7a5230'], [3, 30, 17, 7, '#6b4526'], [22, 30, 17, 7, '#6b4526'],
  [8 + bowl, 21, 13, 2, '#8fb4ff'], [9 + bowl, 23, 11, 2, '#6f8fd8'], [11 + bowl, 25, 7, 1, '#6f8fd8'],
  ...(crumbs
    ? [[9, 20, 2, 1, OUTLINE], [12, 19, 2, 2, OUTLINE], [15, 20, 1, 1, OUTLINE], [17, 19, 2, 2, OUTLINE], [5, 25, 2, 1, OUTLINE], [21, 24, 1, 1, OUTLINE], [23, 25, 2, 1, OUTLINE], [19, 17, 1, 1, OUTLINE], [13, 16, 1, 1, OUTLINE]] as Rect[]
    : [[10 + bowl, 18, 9, 3, OUTLINE], [11 + bowl, 17, 7, 1, '#ffffff'], [13 + bowl, 18, 3, 1, '#e0a92e']] as Rect[]),
]
export const TOFU: readonly WalkArt[] = [0, 1, -1, 1, 0].map((bowl, i, all) => ({ w: 42, h: 39, rects: STALL(bowl, i === all.length - 1) }))

/**
 * 2025.12 奶奶难得看一眼炮炮的直播，见他掐脸薅头发，急得给妈妈打电话（BV1LiBQBPEmY 0:35、1:15）。
 * 左边奶奶守着电视，座机抓在手里；右边妈妈举着手机。`ring`：妈妈的手机在响；`talk`：谁在说。两个人长什么样没有照片能对，只画个普通的小人。
 */
const [GREY, GREY_DARK] = ['#cfd3de', '#a3a9bb']
const EYES = (x: number, y: number, left: number, right: number): Rect[] => [[x + left, y + 5, 1, 1, '#241d33'], [x + right, y + 5, 1, 1, '#241d33']]
const GRANNY = (x: number, y: number): Rect[] => [
  // 盘起来的发髻
  [x + 3, y - 3, 6, 1, OUTLINE], [x + 3, y - 2, 6, 3, OUTLINE], [x + 4, y - 2, 4, 3, GREY_DARK],
  ...person('zhuang', x, y, { '#241d33': GREY, '#4fa3d8': '#8d6fb0', [BLUE]: '#5b4a78' }),
  [x + 4, y, 4, 1, GREY_DARK], ...EYES(x, y, 3, 8),
  // 老花镜、开衫的扣子
  [x + 2, y + 6, 3, 1, '#6f7799'], [x + 7, y + 6, 3, 1, '#6f7799'], [x + 5, y + 5, 2, 1, '#6f7799'], [x + 6, y + 9, 1, 1, '#ffe3a3'], [x + 6, y + 11, 1, 1, '#ffe3a3'],
]
const MOM = (x: number, y: number): Rect[] => [...person('nvliu', x, y, { '#241d33': '#6b4330', '#ffc22e': '#3f8f78', '#fffdf5': '#57b894', [BLUE]: '#5a4a6e' }), ...EYES(x, y, 4, 7)]
/** 电视里的炮炮：两只手抓着头发 */
const SCREEN = (shake: number): Rect[] => [
  [5 + shake, 13, 8, 3, '#241d33'], [6 + shake, 16, 6, 4, '#ffdcc4'], [7 + shake, 17, 1, 1, '#241d33'], [10 + shake, 17, 1, 1, '#241d33'], [8 + shake, 18, 2, 2, '#a8323c'],
  [4 + shake, 12, 2, 3, '#ffdcc4'], [12 + shake, 12, 2, 3, '#ffdcc4'], [3 + shake, 15, 2, 6, '#d9403c'], [13 + shake, 15, 2, 6, '#d9403c'], [5 + shake, 20, 8, 3, '#d9403c'],
]
const CALL = ({ phone, ring = 0, talk }: { phone: boolean; ring?: -1 | 0 | 1; talk?: 'granny' | 'mom' }): WalkArt => {
  const [g, m] = [23, 82]
  return {
    w: 98,
    h: 34,
    rects: [
      // 电视柜和电视
      [0, 27, 18, 7, '#7a5230'], [0, 27, 18, 1, '#a9713f'], [0, 9, 18, 17, '#241d33'], [1, 10, 16, 14, '#26326a'], [6, 26, 6, 1, '#241d33'],
      ...GRANNY(g, 17), ...MOM(m, 17),
      // 小桌、座机
      [40, 20, 20, 2, '#c98d55'], [42, 22, 2, 12, '#7a5230'], [56, 22, 2, 12, '#7a5230'], [43, 14, 14, 6, '#d9403c'], [43, 18, 14, 2, '#a8323c'], [47, 15, 6, 4, '#fff6e6'], [49, 16, 2, 2, '#a8323c'],
      ...(phone
        ? [[g + 11, 19, 2, 6, '#f0504f'], [g + 10, 19, 1, 2, '#f0504f'], [g + 10, 23, 1, 2, '#f0504f'], [g + 11, 25, 1, 2, '#ffdcc4'], [36, 25, 1, 1, '#a8323c'], [38, 24, 1, 1, '#a8323c'], [40, 23, 1, 1, '#a8323c'], [42, 22, 1, 1, '#a8323c']] as Rect[]
        : [[43, 12, 14, 2, '#f0504f'], [42, 12, 3, 3, '#f0504f'], [55, 12, 3, 3, '#f0504f']] as Rect[]),
      // 妈妈的手机：响着举在面前，接起来贴着耳朵
      ...(phone ? talk || !ring ? [[m - 1, 19, 2, 5, '#8fe3ff'], [m, 24, 1, 2, '#ffdcc4']] as Rect[] : [[m - 5 + ring, 22, 3, 5, '#8fe3ff'], [m - 2, 25, 3, 1, '#ffdcc4'], [m - 8, 20, 1, 3, '#ffe39a'], [m - 7, 18, 2, 1, '#ffe39a'], [m - 2, 18, 2, 1, '#ffe39a']] as Rect[] : []),
      ...(talk === 'granny' ? [[g + 5, 24, 2, 1, '#a8323c']] as Rect[] : talk === 'mom' ? [[m + 5, 24, 2, 1, '#a8323c']] as Rect[] : []),
    ],
    flicker: [SCREEN(0), SCREEN(1)],
  }
}
/** 她学奶奶、学妈妈打电话那几句，都是她自己的声音，BV1LiBQBPEmY 0:41、1:15；妈妈的话连着说到 1:21.7 才停，分成两截写 */
export const CALL_VOICES = [{ src: '/audio/voice-granny.mp3', ms: 2540 }, { src: '/audio/voice-granny-mom-1.mp3', ms: 3200 }, { src: '/audio/voice-granny-mom-2.mp3', ms: 3120 }] as const
export const GRANNY_CALL: readonly WalkArt[] = [CALL({ phone: false }), CALL({ phone: true, ring: -1 }), CALL({ phone: true, ring: 1 }), CALL({ phone: true, ring: -1 }), CALL({ phone: true, ring: 1 }), CALL({ phone: true, talk: 'granny' }), CALL({ phone: true, talk: 'mom' }), CALL({ phone: true, talk: 'mom' }), CALL({ phone: false })]

/** 朵朵和小涡扔来扔去的毛线球 */
export const YARN: WalkArt = { w: 6, h: 6, rects: [[1, 0, 4, 6, '#ff8fb0'], [0, 1, 6, 4, '#ff8fb0'], [1, 1, 2, 1, '#ffd0de'], [3, 2, 2, 1, '#d9607f'], [1, 3, 3, 1, '#d9607f'], [3, 4, 2, 1, '#ffd0de']] }
