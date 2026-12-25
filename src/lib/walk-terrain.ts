import type { Rect } from './walk-art'

/**
 * 路面的高低。哪一站的地长什么样，跟着那一站的故事走：《风之旅人》是沙丘，《我的世界》是方块，篝火在石阶上头，
 * 小猫钓鱼是水，抡大锤是一座山，动森是个小岛，科目二有一道坡，枫树长在台地上。
 *
 * 怎么走都不拦人：一级一级的坎自己就迈上去了；往下走，坎小就跟着下去，太陡就掉下去（抡大锤那座山的背面就是这样）。
 * 单位是格。一段地写成几个点：[从那一站数第几格, 多高]，两点之间按这种地的一级有多高分成台阶；平的那几截才放东西。
 */
export type Soil = 'sand' | 'block' | 'stone' | 'dock' | 'rock' | 'isle' | 'asphalt' | 'lawn' | 'terrace' | 'snow' | 'mine'
export type Rise = { stop: string; soil: Soil; points: readonly (readonly [spot: number, high: number])[] }

export const RISES: readonly Rise[] = [
  { stop: 'journey-video-2013', soil: 'sand', points: [[-7, 0], [6, 5], [68, 5], [80, 2], [102, 13], [126, 13], [142, 4], [148, 4], [158, 9], [180, 9], [192, 0]] },
  { stop: 'dazhou-formed', soil: 'block', points: [[-26, 0], [-26, 4], [-14, 4], [-14, 8], [57, 8], [57, 4], [90, 4], [90, 8], [146, 8], [146, 12], [190, 12], [190, 8], [200, 8], [200, 4], [210, 4], [210, 0]] },
  { stop: 'darksouls-3', soil: 'stone', points: [[-8, 0], [6, 10], [38, 10], [52, 0]] },
  { stop: 'dazhou-revival-2016', soil: 'block', points: [[70, 0], [70, 4], [194, 4], [194, 0]] },
  { stop: 'cat-fishing', soil: 'dock', points: [[2, 0], [9, 4], [44, 4], [44, 3], [210, 3], [210, 4], [226, 4], [232, 0]] },
  { stop: 'getting-over-it', soil: 'rock', points: [[42, 0], [50, 8], [66, 8], [74, 17], [90, 17], [96, 26], [110, 26], [116, 34], [138, 34], [138, 30], [140, 30], [140, 26], [142, 26], [142, 22], [144, 22], [144, 18], [146, 18], [146, 14], [148, 14], [148, 10], [150, 10], [150, 6], [152, 6], [152, 3], [154, 3], [154, 0]] },
  { stop: 'shishizi', soil: 'stone', points: [[-2, 0], [5, 4], [35, 4], [41, 0]] },
  { stop: 'animal-crossing', soil: 'isle', points: [[-8, 0], [4, 4], [99, 4], [110, 13], [172, 13], [182, 4], [216, 4], [226, 0]] },
  { stop: 'kemu-2', soil: 'asphalt', points: [[272, 0], [290, 11], [306, 11], [324, 0]] },
  { stop: 'duoduo-lail', soil: 'lawn', points: [[-10, 0], [2, 4], [51, 4], [57, 0]] },
  { stop: 'back-maple', soil: 'terrace', points: [[-8, 0], [-8, 4], [0, 4], [0, 8], [88, 8], [88, 4], [94, 4], [94, 0]] },
  // 冰封雪域
  { stop: 'maple-orbis', soil: 'snow', points: [[158, 0], [162, 3], [240, 3], [252, 9], [334, 9], [344, 3], [348, 3], [348, 0]] },
  // 废矿区，铺着旧铁轨，一路通到扎昆门口
  { stop: 'maple-orbis', soil: 'mine', points: [[352, 0], [358, 6], [410, 6], [422, 12], [444, 12], [456, 6], [620, 6], [632, 0]] },
]

/** 一级有多高 */
const TREAD: Readonly<Record<Soil, number>> = { sand: 1, block: 4, stone: 2, dock: 1, rock: 3, isle: 1, asphalt: 1, lawn: 1, terrace: 4, snow: 2, mine: 2 }
/** 往下走的时候，坎不超过这么高就跟着下去，再陡就掉下去 */
export const EASY = 2.5

/** 水面：她在 `from`～`to` 之间坐船，跟着的人套着游泳圈。都相对那一站 */
export const WATER = { stop: 'cat-fishing', from: 44, to: 210 } as const
/** 泡在水里的人往下沉多少 */
export const SOAKED = -5
/** 动森那条小河，上面架着一座木桥 */
export const BROOK = { stop: 'animal-crossing', from: 72, to: 84 } as const

type Stops = readonly { id: string }[]
export type Slope = { soil: Soil; from: number; heights: readonly number[] }

/** 每一段地在路上从第几格起、每一格多高 */
export function slopesOf(stops: Stops, places: readonly number[]): Slope[] {
  return RISES.flatMap(({ stop, soil, points }) => {
    const i = stops.findIndex((one) => one.id === stop)
    if (i < 0) return []
    const [first, last] = [points[0][0], points[points.length - 1][0]]
    const tread = TREAD[soil]
    const heights = Array.from({ length: last - first }, (_, n) => {
      const spot = first + n + 0.5
      const next = points.findIndex(([at]) => at > spot)
      const [[a, low], [b, high]] = [points[next - 1], points[next]]
      if (low === high) return low
      const now = low + ((spot - a) / (b - a)) * (high - low)
      // 从坎的低的那头数，一级一级往上；到头正好是写着的那个高度
      const base = Math.min(low, high)
      return Math.min(Math.max(low, high), base + Math.ceil((now - base) / tread - 0.25) * tread)
    })
    return [{ soil, from: places[i] + first, heights }]
  })
}

/** 第几格的地面多高 */
export type Ground = (cells: number) => number
export const FLAT: Ground = () => 0
export function groundOf(slopes: readonly Slope[]): Ground {
  return (cells) => {
    for (const { from, heights } of slopes) {
      const at = Math.floor(cells - from)
      if (at >= 0 && at < heights.length) return heights[at]
    }
    return 0
  }
}

/** 水在路上的哪一段 */
export function waterOf(stops: Stops, places: readonly number[]): { from: number; to: number } | null {
  const i = stops.findIndex((one) => one.id === WATER.stop)
  return i < 0 ? null : { from: places[i] + WATER.from, to: places[i] + WATER.to }
}

type Paint = { body: string; deep: string; top: string; edge: string }
const PAINT: Readonly<Record<Soil, Paint>> = {
  sand: { body: '#a8662f', deep: '#8f5426', top: '#e8b266', edge: '#c98a3f' },
  block: { body: '#7a5236', deep: '#5f3f2a', top: '#6db35a', edge: '#4c8a45' },
  stone: { body: '#4b5272', deep: '#3a4060', top: '#8d95b8', edge: '#646c90' },
  dock: { body: '#5b3b25', deep: '#452c1c', top: '#b9814c', edge: '#8a5c36' },
  rock: { body: '#565a66', deep: '#454955', top: '#a9a68c', edge: '#777768' },
  isle: { body: '#7f6242', deep: '#6a5036', top: '#7fc466', edge: '#5aa050' },
  asphalt: { body: '#39405f', deep: '#2d3350', top: '#5a638c', edge: '#454d72' },
  lawn: { body: '#2f6a55', deep: '#27594a', top: '#69b382', edge: '#458a68' },
  terrace: { body: '#8a5a34', deep: '#6f4728', top: '#86c04a', edge: '#5f9a3a' },
  mine: { body: '#4a3a3a', deep: '#382b2d', top: '#75615c', edge: '#5a4a4a' },
  snow: { body: '#8fa6cc', deep: '#7a90b8', top: '#ffffff', edge: '#d5e2f7' },
}
const SAND = { top: '#f0d9a0', edge: '#d9b878' }
const PLANK = { top: '#c98d55', edge: '#8a5c36' }
const RIVER = '#4aa3c7'

/** 写死的伪随机，服务端和浏览器画出来一样 */
const noise = (n: number, salt: number) => { const v = Math.sin(n * 91.7 + salt * 13.3) * 1000; return v - Math.floor(v) }

/** 一段地画成矩形，左下角是 (0, tall)。水面那一段另画，见 walk-boat */
export function slopeArt({ soil, heights }: Slope): { w: number; h: number; rects: Rect[] } {
  const tall = Math.max(...heights) + 2
  const { body, deep, top, edge } = PAINT[soil]
  const out: Rect[] = []
  const specks: Rect[] = []
  const wet = soil === 'dock' ? { from: WATER.from - RISES.find((one) => one.soil === 'dock')!.points[0][0], to: WATER.to - RISES.find((one) => one.soil === 'dock')!.points[0][0] } : null
  const brook = soil === 'isle' ? { from: BROOK.from - RISES.find((one) => one.soil === 'isle')!.points[0][0], to: BROOK.to - RISES.find((one) => one.soil === 'isle')!.points[0][0] } : null
  for (let from = 0; from < heights.length;) {
    const high = heights[from]
    const river = brook !== null && from >= brook.from && from < brook.to
    const beach = soil === 'isle' && (from < 16 || from >= heights.length - 14)
    let to = from + 1
    while (to < heights.length && heights[to] === high && !(brook && (to === brook.from || to === brook.to)) && !(soil === 'isle' && (to === 16 || to === heights.length - 14))) to++
    const w = to - from
    const y = tall - high
    if (wet && from >= wet.from && from < wet.to) { from = to; continue }
    if (high > 0) {
      out.push([from, y, w, high, body])
      if (river) out.push([from, y + 1, w, high - 1, RIVER], [from, y, w, 1, PLANK.top], [from, y + 1, w, 1, PLANK.edge], [from + 1, y - 2, 1, 2, PLANK.edge], [to - 2, y - 2, 1, 2, PLANK.edge])
      else {
        const [cap, lip] = beach ? [SAND.top, SAND.edge] : [top, edge]
        out.push([from, y, w, Math.min(2, high), cap])
        if (high > 2) out.push([from, y + 2, w, 1, lip])
        // 坎的立面暗一条，看得出一级一级
        if (heights[to] !== undefined && heights[to] < high - 1) out.push([to - 1, y + 1, 1, high - heights[to] - 1, soil === 'block' || soil === 'terrace' ? deep : lip])
        if (from > 0 && heights[from - 1] < high - 1) out.push([from, y + 1, 1, high - heights[from - 1] - 1, lip])
        if (soil === 'dock') for (let x = from + 3; x < to; x += 9) out.push([x, y + 2, 2, high - 2, deep])
        if (soil === 'mine') { out.push([from, y, w, 1, '#8d95a8']); for (let x = from + ((5 - (from % 5)) % 5); x < to; x += 5) out.push([x, y + 1, 2, 1, '#8a5a34']) }
        if (soil === 'asphalt' && w > 6) out.push([from + 2, y, w - 4, 1, '#ffc22e'])
      }
    }
    if (!river) {
      for (let x = from; x < to; x++) {
        for (let down = 4; down < high; down++) {
          const n = noise(x * 7 + down * 131, soil.length)
          if (soil === 'block') continue
          if (n > (soil === 'rock' ? 0.955 : 0.972)) specks.push([x, y + down, Math.min(soil === 'rock' ? 4 : 3, to - x), soil === 'rock' ? 2 : 1, deep])
          else if (soil === 'rock' && n < 0.012) specks.push([x, y + down, Math.min(3, to - x), 1, '#8a9a5e'])
        }
      }
    }
    from = to
  }
  if (soil === 'block') {
    // 方块：八格一块，四格一层，隔一块深一点
    heights.forEach((high, x) => { for (let layer = 0; layer * 4 < high - 3; layer++) if ((Math.floor(x / 8) + layer) % 2 === 0) specks.push([x, tall - layer * 4 - 4, 1, Math.min(4, high - 3 - layer * 4), deep]) })
  }
  return { w: heights.length, h: tall, rects: [...out, ...specks] }
}
