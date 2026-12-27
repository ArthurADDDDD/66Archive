import type { SlimeColor } from './walk-slimes'

/**
 * 最后一幕天上那个名字：史莱姆王一只一只往天上弹小史莱姆，把名字垒起来，再从左到右翻开，每只都变成一小片照片。
 *
 * 快慢：人是刚从隧道里出来的，先空一秒多看看人；然后一只、两只，越来越密；差最后一只的时候卡一下，补上了才翻照片。
 * 第一版开头空了六秒、一共二十来秒，维护者自己走一遍都没等到它出来（2026.12.25），所以现在十二秒左右就拼完。点一下天上的空处可以直接拼完。
 *
 * 字是一块一块砌的：挨着的同一个字母是一块，一只史莱姆正好站满一块；翻照片时每个字符再切小（见 `cutFor`），全部照片一次铺满。笔画都是三格粗，四个字一样高。
 * 这里只算时间和路线，不碰画布，构建脚本和测试也用它。
 */
const SIX = [
  '.aabbbcc.',
  'aaabbbccc',
  'aaabbbccc',
  'bbb...aaa',
  'bbb...aaa',
  'bbb......',
  'aaabbbcc.',
  'aaabbbccc',
  'aaabbbccc',
  'ccc...aaa',
  'ccc...aaa',
  'ccc...aaa',
  'aaabbbccc',
  'aaabbbccc',
  '.aabbbcc.',
]
const NV = [
  '.....aaa.......',
  '.....aaa.......',
  '.....aaa.......',
  'aaabbbcccaaabbb',
  'aaabbbcccaaabbb',
  'aaabbbcccaaabbb',
  '...aaa....ccc..',
  '...aaa....ccc..',
  '...aaa....ccc..',
  '...bbb...aaa...',
  '...bbbcccaaa...',
  '...bbbcccaa....',
  '..aaa.cccbbb...',
  'dddaa....bbbccc',
  'ddda.....bbbccc',
]
const LIU = [
  'aaa......aaa.....',
  'aaab.....aaa.....',
  '.bbb.aaabbbcccaaa',
  '.bbb.aaabbbcccaaa',
  '......ccc..ddd...',
  'aaa..cccc..dddd..',
  'aaab.aaabbbaaabbb',
  '.bbb.aaabbbaaabbb',
  '.bbb.............',
  '.....aaa.bbb.aaa.',
  '.aaa.aaa.bbb.aaa.',
  '.aaa.aaa.bbb.aaa.',
  '.aaa.bbb.aaa.bbb.',
  'bbb.bbbb.aaa.bbbb',
  'bbb.bbb..aaa.bbbb',
]
/** 并排放，`gap` 是每两个字中间空几格 */
const lay = (letters: readonly (readonly string[])[], gap: readonly number[]) => letters[0].map((_, y) => letters.map((letter, i) => (i > 0 ? '.'.repeat(gap[i - 1]) : '') + letter[y]).join(''))
export const NAME = {
  wide: lay([NV, LIU, SIX, SIX], [2, 2, 1]),
  /** 手机竖着：只有「66」 */
  tall: lay([SIX, SIX], [1]),
} as const
export type NameShape = keyof typeof NAME
/** 一个字一种颜色，偶尔混进来一只别的 */
const LETTERS: Readonly<Record<NameShape, readonly { until: number; color: SlimeColor }[]>> = {
  wide: [{ until: 16, color: 'coral' }, { until: 35, color: 'lemon' }, { until: 46, color: 'green' }, { until: 99, color: 'lilac' }],
  tall: [{ until: 9, color: 'lemon' }, { until: 99, color: 'coral' }],
}

/** 一块：外框，和里头真的有字的那几格 */
export type Brick = { col: number; row: number; w: number; h: number; cells: readonly (readonly [col: number, row: number])[] }
/** 拆成一块一块，从左往右翻的先后排好；照片也按这个先后排：最左边 2010 年，最右边是现在 */
export function bricksOf(shape: NameShape): readonly Brick[] {
  const lines = NAME[shape]
  const taken = new Set<string>()
  const bricks: Brick[] = []
  lines.forEach((line, y) => [...line].forEach((letter, x) => {
    if (letter === '.' || taken.has(`${x},${y}`)) return
    const cells: [number, number][] = []
    const ahead: [number, number][] = [[x, y]]
    while (ahead.length > 0) {
      const [cx, cy] = ahead.pop() ?? [0, 0]
      if (taken.has(`${cx},${cy}`) || lines[cy]?.[cx] !== letter) continue
      taken.add(`${cx},${cy}`)
      cells.push([cx, cy])
      ahead.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1])
    }
    cells.sort((a, b) => a[0] - b[0] || a[1] - b[1])
    const [col, top] = [Math.min(...cells.map((one) => one[0])), Math.min(...cells.map((one) => one[1]))]
    bricks.push({ col, row: top, w: Math.max(...cells.map((one) => one[0])) - col + 1, h: Math.max(...cells.map((one) => one[1])) - top + 1, cells })
  }))
  return bricks.sort((a, b) => flipKey(a) - flipKey(b))
}

export type Block = Brick & {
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
const [QUIET, AGAIN] = [1.4, 0.8]
const SPAN = { wide: 5.6, tall: 4.6 } as const
const FLIGHT = 1
/** 开头一只一只的，越往后越密 */
const RUSH = 0.52
/** 从左翻到右要多久 */
const SWEEP = 1.3
const STRAY: readonly SlimeColor[] = ['green', 'lilac', 'coral', 'lemon', 'silver']

/** 每一格一个固定的「随机数」 */
const chance = (col: number, row: number, seed: number) => {
  const value = Math.sin(col * 12.9898 + row * 78.233 + seed * 37.719) * 43758.5453
  return value - Math.floor(value)
}

/** 从左往右翻，同一列上面的先翻一点点 */
export const flipKey = ({ col, row }: Pick<Brick, 'col' | 'row'>) => col + row * 0.12

export function planName(shape: NameShape, seen = false): NamePlan {
  const lines = NAME[shape]
  const spots = bricksOf(shape)
  // 最后一格留在右上角：缺一个角，一眼看得见
  const gap = spots.reduce((best, one) => (one.row < best.row || (one.row === best.row && one.col > best.col) ? one : best))
  const foot = (one: Brick) => one.row + one.h
  // 从底下往上垒，不那么整齐
  const order = [...spots.filter((one) => one !== gap).sort((a, b) => foot(b) - foot(a) + (chance(b.col, b.row, 1) - chance(a.col, a.row, 1)) * 5), gap]
  const start = seen ? AGAIN : QUIET
  const span = SPAN[shape]
  const leaves = order.slice(0, -1).map((_, i) => start + span * (i / Math.max(1, order.length - 2)) ** RUSH)
  const oops = { leaves: start + span + 0.2, drops: start + span + 1.25, again: start + span + 1.8 }
  const last = oops.again + 0.6
  const cheer = last + 0.15
  const turned = cheer + 0.75
  const [cols, rows] = [lines[0].length, lines.length]
  const widest = flipKey({ col: cols - 1, row: rows - 1 })
  const blocks = order.map((one, turn): Block => {
    const { col, row } = one
    const letter = LETTERS[shape].find(({ until }) => col < until) ?? LETTERS[shape][0]
    const final = turn === order.length - 1
    return {
      ...one, turn,
      color: !final && chance(col, row, 2) > 0.88 ? STRAY[Math.floor(chance(col, row, 3) * STRAY.length)] : letter.color,
      leaves: final ? oops.again : leaves[turn],
      lands: final ? last : leaves[turn] + FLIGHT + chance(col, row, 4) * 0.15,
      flips: turned + (flipKey(one) / widest) * SWEEP,
      phase: chance(col, row, 5),
    }
  })
  return { blocks, cols, rows, oops, cheer, end: turned + SWEEP + 0.5 }
}

/**
 * 照片比字上的格子多得多：每一格再切小，切到全部照片一次铺得下。
 * 一格切成几份按三分之一往上试（8/3、3、10/3……）：笔画都是三格粗，切完每一笔还是一样粗，多出来的格子也不多。
 */
export function cutFor(shape: NameShape, photos: number): number {
  let thirds = 3
  while (tilesOf(shape, thirds / 3).length < photos) thirds += 1
  return thirds / 3
}
/** 字上第 n 条格线，切小以后落在第几条小格线上 */
export const edgeAt = (n: number, cut: number) => Math.round(n * cut)
/** 切小以后的每一小格，和它属于第几块。先后跟着翻开的先后走，照片按日期往里放 */
export function tilesOf(shape: NameShape, cut: number): readonly (readonly [col: number, row: number, brick: number])[] {
  return bricksOf(shape).flatMap((one, brick) => one.cells.flatMap(([col, row]) => {
    const tiles: [number, number, number][] = []
    for (let x = edgeAt(col, cut); x < edgeAt(col + 1, cut); x++) for (let y = edgeAt(row, cut); y < edgeAt(row + 1, cut); y++) tiles.push([x, y, brick])
    return tiles
  }).sort((a, b) => a[0] - b[0] || a[1] - b[1]))
}
/** 第 i 小格放第几张（照片按日期排好）：一张不少；格子多出来几个，就有几张挨着放两回 */
export const photoAt = (i: number, tiles: number, photos: number) => Math.floor((i * photos) / tiles)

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
