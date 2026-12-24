import { spriteCells } from './pixel-art'
import type { Rect, WalkArt } from './walk-art'
import type { WalkLine } from './walk-play'

/**
 * 《结石记》里打车去医院那一段（2018-01-24 直播，BV1UW411e799，14:33～17:56）：
 * 招手拦下的第三辆出租车，师傅全程没说一句话。她坐在后面一路骗壮壮「还有二百米」，过了二百米还说「还有二百米」（15:25），
 * 每次听到二百米他眼睛里就有光（15:32），偏偏一路红灯（15:39），后视镜里师傅的眉头逐渐皱起来（16:01）；
 * 他一转过来问「姐，到了吗」，她赶紧把手机背过去，那段路是红的（17:05）。最后那段太堵了，两个人下车走过去（17:48）。
 */
const [GOLD, AMBER, DARK, BLUE, CREAM, TYRE, HUB, STEEL, RED, INSIDE, SEAT] = ['#ffc22e', '#e0a92e', '#c98a1c', '#3f8fc4', '#fff6e6', '#17131f', '#cfd6ea', '#6f7799', '#ff6b6b', '#2b2740', '#5a4a78']
const SKIN = '#ffdcc4'

/** 车多大。`seat`：她坐在从车尾数第几格；`gap`：壮壮在她左边几格；`sit`：坐下来脚离地几格 */
const [W, H, AT] = [72, 30, 33] as const

/**
 * `spot`：停在那一站的第几格；`far`：一共开出去多远；`road`：这一段路比原来多出多少，后面医院那些东西都往后让这么多。
 * `door`：走到离车尾几格就上车。
 */
export const TAXI = { id: 'taxi', stop: 'zhushi-ji', spot: 50, w: W, h: H, seat: AT, gap: 13, sit: 5, door: 14, far: 290, road: 440 } as const

export const TAXI_VOICES = {
  hold: { src: '/audio/voice-taxi-hold.mp3', ms: 1640 },
  more: { src: '/audio/voice-taxi-more.mp3', ms: 900 },
  brow: { src: '/audio/voice-taxi-brow.mp3', ms: 2820 },
  there: { src: '/audio/voice-taxi-there.mp3', ms: 2030 },
} as const

export type Leg = {
  /** 从上车的地方算，开到第几格 */
  to: number
  /** 边开边说的 */
  says: readonly WalkLine[]
  /** 停下来以后说的 */
  waits: readonly WalkLine[]
  /** 停在哪盏红灯前面；没有就是堵住了 */
  light?: string
  /** 说这几句的时候，车上面弹出来的一小格：后视镜里师傅的眉头、她手机上那段路 */
  shows?: 'mirror' | 'phone'
}
/** 三段路：红灯、红灯、堵死了 */
export const LEGS: readonly Leg[] = [
  {
    to: 100, light: 'light-1',
    says: [{ who: 'zhuangGrey', text: 'home-walk-say-cannot' }],
    waits: [{ who: 'nvliu', text: 'home-walk-say-hold-on', voice: TAXI_VOICES.hold }],
  },
  {
    to: 192, light: 'light-2', shows: 'mirror',
    says: [{ who: 'nvliu', text: 'home-walk-say-200', voice: TAXI_VOICES.more }],
    waits: [{ who: 'nvliu', text: 'home-walk-say-brow', voice: TAXI_VOICES.brow }],
  },
  {
    to: TAXI.far, shows: 'phone',
    says: [{ who: 'zhuangGrey', text: 'home-walk-say-are-we' }, { who: 'nvliu', text: 'home-walk-say-arrived', voice: TAXI_VOICES.there }],
    waits: [],
  },
]
/** 她这几句里有「二百米」，他听了眼睛里就有光 */
export const HOPES: readonly string[] = ['home-walk-say-200', 'home-walk-say-arrived']

/** 起步慢、中间匀、停下来慢 */
export const ease = (k: number) => {
  const a = 0.25
  if (k < a) return (k * k) / (2 * a * (1 - a))
  if (k < 1 - a) return (k - a / 2) / (1 - a)
  return 1 - ((1 - k) * (1 - k)) / (2 * a * (1 - a))
}

const wheel = (x: number): Rect[] => [[x - 3, 22, 6, 8, TYRE], [x - 4, 23, 8, 6, TYRE], [x - 2, 24, 4, 4, HUB]]
/** 师傅：看着前面，一句话不说 */
const driver = (x: number, y: number): Rect[] => spriteCells('zhuang', 'right0', CREAM).map(([cx, cy, color]) => [cx + x, cy + y, 1, 1, { '#4fa3d8': '#e8eefc', '#3a4a86': '#4a5680' }[color] ?? color])

/** 人后面的那一层：车厢里头、座椅、师傅 */
export const CAB_BACK: WalkArt = {
  w: W,
  h: H,
  rects: [
    [10, 6, 45, 14, INSIDE], [7, 12, 4, 7, INSIDE], [55, 10, 4, 9, INSIDE], [58, 14, 3, 5, INSIDE],
    [14, 8, 24, 6, '#3a4a86'], [43, 8, 13, 6, '#3a4a86'],
    [8, 13, 5, 7, SEAT], [8, 12, 4, 1, '#6d5b8f'], [40, 12, 4, 8, SEAT], [40, 11, 4, 1, '#6d5b8f'],
    ...driver(43, 9),
    // 师傅的帽子
    [47, 10, 6, 1, '#7d89b8'], [46, 11, 8, 2, '#5f6b9a'], [50, 13, 7, 1, '#3a4470'],
    [57, 13, 1, 4, TYRE], [56, 14, 1, 2, TYRE],
  ],
}
/** 人前面的那一层：车身、车顶、窗柱、轮子 */
export const CAB_FRONT: WalkArt = {
  w: W,
  h: H,
  rects: [
    // 顶灯
    [34, 0, 13, 4, TYRE], [35, 0, 11, 3, CREAM], [37, 1, 1, 1, RED], [39, 1, 1, 1, RED], [41, 1, 1, 1, RED], [43, 1, 1, 1, RED],
    // 车顶、窗柱
    [14, 4, 38, 1, '#ffd977'], [12, 5, 42, 2, GOLD], [10, 7, 3, 2, GOLD], [8, 9, 3, 2, GOLD], [7, 11, 2, 3, GOLD], [5, 14, 3, 4, GOLD],
    [53, 7, 2, 2, GOLD], [55, 9, 2, 2, GOLD], [57, 11, 2, 3, GOLD], [59, 14, 2, 4, GOLD], [40, 7, 2, 11, AMBER],
    // 车身，中间一道蓝腰带
    [1, 18, 69, 1, '#ffd977'], [0, 19, 71, 8, GOLD], [71, 21, 1, 5, GOLD], [0, 22, 71, 3, BLUE], [2, 27, 67, 1, DARK],
    [24, 19, 1, 8, DARK], [41, 19, 1, 8, DARK], [57, 19, 1, 8, DARK], [36, 20, 3, 1, DARK], [52, 20, 3, 1, DARK],
    // 尾灯、大灯
    [0, 19, 2, 3, RED], [69, 19, 3, 3, '#fff2c4'],
    ...wheel(13), ...wheel(60),
  ],
}
/** 停在路边的一整辆 */
export const CAB: WalkArt = { w: W, h: H, rects: [...CAB_BACK.rects, ...CAB_FRONT.rects] }
/** 轮子上的一道，转起来才看得出在走 */
export const SPOKES: WalkArt = { w: W, h: H, rects: [], flicker: [
  [13, 60].map((x): Rect => [x - 2, 25, 4, 2, STEEL]),
  [13, 60].map((x): Rect => [x - 1, 24, 2, 4, STEEL]),
] }

/** 前面堵着的那辆 */
export const JAM: WalkArt = {
  w: 46,
  h: 21,
  rects: [
    [10, 0, 24, 1, '#a9b1c9'], [8, 1, 28, 2, '#8b93b5'], [6, 3, 32, 6, '#8b93b5'], [10, 3, 10, 5, '#bfe6f5'], [22, 3, 11, 5, '#bfe6f5'], [33, 5, 2, 3, '#bfe6f5'],
    [0, 9, 45, 8, '#8b93b5'], [1, 8, 43, 1, '#a9b1c9'], [45, 11, 1, 5, '#8b93b5'], [2, 17, 41, 1, '#5a6384'], [21, 9, 1, 7, '#5a6384'], [17, 10, 3, 1, '#5a6384'], [30, 10, 3, 1, '#5a6384'],
    // 刹车灯一直亮着
    [0, 9, 3, 3, '#ff3b3b'], [43, 9, 3, 3, '#fff2c4'],
    ...[9, 36].flatMap((x): Rect[] => [[x - 3, 13, 6, 8, TYRE], [x - 4, 14, 8, 6, TYRE], [x - 1, 16, 2, 2, HUB]]),
  ],
}

/** 「200米」，牌子一路上每一块都一样 */
const WORDS = ['.##...##...##..#..#..#', '#..#.#..#.#..#..#.#.#.', '...#.#..#.#..#.#######', '..#..#..#.#..#...###..', '.#...#..#.#..#..#.#.#.', '####..##...##..#..#..#']
export const PLATE: WalkArt = {
  w: 30,
  h: 46,
  rects: [
    [14, 15, 2, 31, STEEL], [0, 0, 30, 16, '#2f6f5c'], [1, 1, 28, 14, '#3f9a74'],
    ...WORDS.flatMap((row, y) => [...row].flatMap((dot, x): Rect[] => (dot === '#' ? [[4 + x, 5 + y, 1, 1, '#ffffff']] : []))),
  ],
}
/** 红绿灯：她来的时候是绿的，车一到就红 */
const light = (red: boolean): WalkArt => ({
  w: 12,
  h: 44,
  rects: [
    [5, 22, 2, 22, STEEL], [0, 0, 12, 23, '#141c3c'], [1, 1, 10, 21, '#26326a'],
    [3, 2, 6, 6, red ? '#ff4b45' : '#4a2540'], [3, 9, 6, 5, '#4a4030'], [3, 15, 6, 6, red ? '#24503f' : '#5fd08a'],
    ...(red ? [[4, 3, 2, 2, '#ffd0c8']] : [[4, 16, 2, 2, '#d4ffe2']]) as Rect[],
  ],
})
export const LIGHT: readonly WalkArt[] = [light(false), light(true)]

/** 路边的牌子和灯各摆在哪（从那一站算） */
const stopAt = (to: number) => TAXI.spot + W + to
export const LIGHTS: readonly { id: string; spot: number }[] = LEGS.flatMap((leg) => (leg.light ? [{ id: leg.light, spot: stopAt(leg.to) + 22 }] : []))
export const PLATES: readonly number[] = [146, 262, 356, stopAt(TAXI.far) + 52]
export const JAM_AT = stopAt(TAXI.far) + 4

/** 后视镜里师傅的眉头，一格一格往中间皱 */
export const MIRROR: readonly WalkArt[] = [0, 1, 2, 3].map((knit): WalkArt => ({
  w: 34,
  h: 13,
  rects: [
    [1, 0, 32, 13, TYRE], [0, 1, 34, 11, TYRE], [2, 1, 30, 11, HUB], [3, 2, 28, 9, SKIN], [3, 2, 28, 1, '#241d33'],
    ...[8, 20].map((x): Rect => [x, 7, 6, 3, CREAM]), ...[11, 22].map((x): Rect => [x, 7, 2, 3, '#241d33']),
    // 眉毛：外头不动，里头往下压
    ...Array.from({ length: 8 }, (_, i): Rect[] => { const down = Math.round((i / 7) * knit); return [[7 + i, 4 + down, 1, 1 + (knit > 1 ? 1 : 0), '#241d33'], [26 - i, 4 + down, 1, 1 + (knit > 1 ? 1 : 0), '#241d33']] }).flat(),
    ...(knit > 1 ? [[16, 4, 1, knit, '#c98d63'], [18, 4, 1, knit, '#c98d63']] as Rect[] : []),
  ],
}))
/** 她横着拿的手机：前面那段路是红的；赶紧背过去 */
export const PHONE: readonly WalkArt[] = [
  {
    w: 28,
    h: 14,
    rects: [
      [0, 0, 28, 14, TYRE], [2, 1, 23, 12, '#e9e4d6'], [26, 5, 1, 4, STEEL],
      [2, 4, 23, 2, '#ffffff'], [2, 9, 23, 2, '#ffffff'], [8, 1, 2, 12, '#ffffff'], [17, 1, 2, 12, '#ffffff'],
      [5, 9, 5, 2, '#e8302f'], [8, 4, 2, 7, '#e8302f'], [8, 4, 11, 2, '#e8302f'], [17, 4, 2, 5, '#e8302f'], [17, 9, 5, 2, '#e8302f'],
      [3, 8, 4, 4, '#2f6fd0'], [4, 9, 2, 2, '#ffffff'], [21, 7, 3, 4, RED], [22, 8, 1, 1, '#ffffff'], [22, 11, 1, 1, RED],
    ],
  },
  { w: 28, h: 14, rects: [[0, 0, 28, 14, TYRE], [1, 1, 26, 12, '#e9a7b8'], [2, 2, 5, 5, TYRE], [3, 3, 2, 2, '#3f8fc4'], [13, 6, 2, 2, CREAM]] },
]
