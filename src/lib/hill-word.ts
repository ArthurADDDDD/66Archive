import type { SlimeColor } from './walk-slimes'

/**
 * 最后一幕天上那个名字：史莱姆王一只一只往天上弹小史莱姆，把名字垒起来，再从左到右翻开，每只都变成四张照片。
 *
 * 为什么这么慢：人是刚从隧道里出来的，这一幕要看的东西多。头几秒天上空着，先看人、看城里亮灯；
 * 然后才一只、两只，越来越密；差最后一只的时候卡一下，补上了才翻照片。点一下天上的空处可以直接拼完。
 *
 * 字形就是网站标题那套像素字，一格一只史莱姆。这里只算时间和路线，不碰画布，构建脚本和测试也用它。
 */
export const NAME = {
  wide: [
    '....#.......#.....#................',
    '....#........#.########..###...###.',
    '....#............#......#...#.#...#',
    '###########.#...#....#..#.....#....',
    '...#....#....#.######.#.#.....#....',
    '...#....#...............####..####.',
    '..#....#........#.#.#...#...#.#...#',
    '...##..#.....#..#.#.#...#...#.#...#',
    '.....##......#..#.#.#.#.#...#.#...#',
    '...##..##...#...#.#.#.#..###...###.',
    '###......##.#..#..#.###............',
  ],
  /** 手机竖着：只有「66」 */
  tall: [
    '.###...###.',
    '#...#.#...#',
    '#.....#....',
    '#.....#....',
    '####..####.',
    '#...#.#...#',
    '#...#.#...#',
    '#...#.#...#',
    '.###...###.',
  ],
} as const
export type NameShape = keyof typeof NAME

/** 一格横竖各几张照片 */
export const SIDE = 2

export type Block = {
  col: number
  row: number
  color: SlimeColor
  /** 第几只跳上去的 */
  turn: number
  /** 从史莱姆王头上弹出去、落到位的时刻（秒） */
  leaves: number
  lands: number
  /** 翻成照片的时刻 */
  flips: number
  /** 站在那儿一颠一颠的，错开多少 */
  phase: number
}
export type NamePlan = {
  blocks: readonly Block[]
  cols: number
  rows: number
  /** 最后那一只：第一次跳上去、掉回来、被重新弹出去的时刻 */
  oops: { leaves: number; drops: number; again: number }
  /** 全体蹦一下 */
  cheer: number
  /** 全翻完、可以停下来了 */
  end: number
}

/** 秒：天上先空着多久（刷新回来的已经看过了，短一点）；弹完要多久；飞一趟多久 */
const [QUIET, AGAIN] = [6.2, 1.2]
const SPAN = { wide: 8.6, tall: 7.4 } as const
const FLIGHT = 1.15
/** 开头一只一只的，越往后越密 */
const RUSH = 0.52
/** 从左翻到右要多久 */
const SWEEP = 1.7
/** 一个字一种颜色，偶尔混进来一只别的 */
const LETTERS: Readonly<Record<NameShape, readonly { until: number; color: SlimeColor }[]>> = {
  wide: [{ until: 11, color: 'coral' }, { until: 23, color: 'lemon' }, { until: 29, color: 'green' }, { until: 99, color: 'lilac' }],
  tall: [{ until: 5, color: 'lemon' }, { until: 99, color: 'coral' }],
}
const STRAY: readonly SlimeColor[] = ['green', 'lilac', 'coral', 'lemon', 'silver']

/** 每一格一个固定的「随机数」 */
const chance = (col: number, row: number, seed: number) => {
  const value = Math.sin(col * 12.9898 + row * 78.233 + seed * 37.719) * 43758.5453
  return value - Math.floor(value)
}

/** 从左往右翻，同一列上面的先翻一点点。照片也按这个先后排：最左边 2010 年，最右边是现在 */
export const flipKey = (col: number, row: number) => col + row * 0.12

export function planName(shape: NameShape, seen = false): NamePlan {
  const lines = NAME[shape]
  const spots = lines.flatMap((line, row) => [...line].flatMap((dot, col) => (dot === '#' ? [{ col, row }] : [])))
  // 最后一格留在右上角：缺一个角，一眼看得见
  const gap = spots.reduce((best, one) => (one.row < best.row || (one.row === best.row && one.col > best.col) ? one : best))
  const far = spots.filter((one) => one !== gap)
  // 从底下往上垒，不那么整齐
  const order = [...far.sort((a, b) => b.row - a.row + (chance(b.col, b.row, 1) - chance(a.col, a.row, 1)) * 2.6), gap]
  const start = seen ? AGAIN : QUIET
  const span = SPAN[shape]
  const leaves = order.slice(0, -1).map((_, i) => start + span * (i / Math.max(1, order.length - 2)) ** RUSH)
  const oops = { leaves: start + span + 0.35, drops: start + span + 1.75, again: start + span + 2.7 }
  const last = oops.again + 0.7
  const cheer = last + 0.2
  const turned = cheer + 1
  const [cols, rows] = [lines[0].length, lines.length]
  const widest = flipKey(cols - 1, rows - 1)
  const blocks = order.map(({ col, row }, turn): Block => {
    const letter = LETTERS[shape].find((one) => col < one.until) ?? LETTERS[shape][0]
    const final = turn === order.length - 1
    return {
      col, row, turn,
      color: !final && chance(col, row, 2) > 0.88 ? STRAY[Math.floor(chance(col, row, 3) * STRAY.length)] : letter.color,
      leaves: final ? oops.again : leaves[turn],
      lands: final ? last : leaves[turn] + FLIGHT + chance(col, row, 4) * 0.15,
      flips: turned + (flipKey(col, row) / widest) * SWEEP,
      phase: chance(col, row, 5),
    }
  })
  return { blocks, cols, rows, oops, cheer, end: turned + SWEEP + 0.5 }
}

/**
 * 第 i 格装着哪些照片：全部素材按日期排好（`chrono` 里是图集序号），平均分给 `cells` 格，每格是一小段日子。
 * 图集序号小的先翻到（见 mosaic-build：每段最鲜亮的排在最前）。素材比格子还少时，几格共用一张。
 */
export function share(chrono: readonly number[], cells: number, i: number): readonly number[] {
  const from = Math.floor((i * chrono.length) / cells)
  return chrono.slice(from, Math.max(from + 1, Math.floor(((i + 1) * chrono.length) / cells))).sort((a, b) => a - b)
}
/** 拼好以后，隔多久从左到右换一批（秒） */
export const TURN_EVERY = 10

/**
 * 从 `from` 跳到 `to` 的路上，飞了 `k`（0～1）时在哪。先冲过头一点，再落下来站住。
 * `over`：比落点高出多少。
 */
export function leapAt(from: readonly [number, number], to: readonly [number, number], k: number, over: number): readonly [x: number, y: number, rising: boolean] {
  const rise = Math.max(1, from[1] - to[1] + over)
  const top = Math.sqrt(rise) / (Math.sqrt(rise) + Math.sqrt(over))
  const x = from[0] + (to[0] - from[0]) * k
  if (k < top) return [x, from[1] - rise * (1 - (1 - k / top) ** 2), k < top * 0.7]
  return [x, from[1] - rise + over * ((k - top) / (1 - top)) ** 2, false]
}
