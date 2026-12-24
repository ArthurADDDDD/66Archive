import { digits, type Rect, type WalkArt } from './walk-art'

/**
 * 大周的前景：路边能走到跟前、能跳上去的几样东西。样子照当年直播的画面来，出处写在每一段上头；
 * 远景见 dazhou-land.ts，这里比它亮一档、细一档。站得住人的面，顶上都有一道最亮的边。
 */
type Ledge = { id: string; from: number; to: number; top: number }
type Colors = Readonly<Record<string, string>>

const EDGE = { stone: '#e6ebfa', wood: '#ffd79a' } as const
const STONE = { base: '#7d86ab', dark: '#656d92', seam: '#565d82', light: '#a3adcf' } as const
const WOOD = { base: '#8a5a3c', dark: '#5f3d33', deep: '#452d30', light: '#b97f49' } as const
const CRATE = { base: '#d9803f', dark: '#a8552f', light: '#f2a55c' } as const
const [NIGHT, EMBER, FLAME, SPARK] = ['#171b36', '#ff8a3d', '#ffc22e', '#fff0b0'] as const
const PANES = ['#ffd27a', '#ffb95c', '#ffe6a8'] as const

/** 盖住的格子去掉，一样颜色的拼成大块：一种颜色只剩一条路径 */
function art(w: number, h: number, rects: readonly Rect[], flicker?: WalkArt['flicker']): WalkArt {
  const cells = new Map<number, string>()
  for (const [x, y, rw, rh, color] of rects) for (let cy = y; cy < y + rh; cy++) for (let cx = x; cx < x + rw; cx++) cells.set(cy * w + cx, color)
  const byColor = new Map<string, Rect[]>()
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const color = cells.get(y * w + x)
    if (!color) continue
    let [rw, rh] = [1, 1]
    while (x + rw < w && cells.get(y * w + x + rw) === color) rw++
    while (y + rh < h && Array.from({ length: rw }, (_, i) => cells.get((y + rh) * w + x + i)).every((one) => one === color)) rh++
    for (let cy = y; cy < y + rh; cy++) for (let cx = x; cx < x + rw; cx++) cells.delete(cy * w + cx)
    byColor.set(color, [...(byColor.get(color) ?? []), [x, y, rw, rh, color]])
  }
  return { w, h, rects: [...byColor.values()].flat(), ...(flicker ? { flicker } : {}) }
}

/** 照着字符画填色：同一行里连着的一样的字并成一条 */
const sprite = (x: number, y: number, rows: readonly string[], colors: Colors): Rect[] =>
  rows.flatMap((row, dy) => [...row.matchAll(/([^.])\1*/g)].map((run): Rect => [x + (run.index ?? 0), y + dy, run[0].length, 1, colors[run[1]]]))
const mirror = (rows: readonly string[]) => rows.map((row) => [...row].reverse().join(''))
const pane = (x: number, y: number, w = 2, h = 3): Rect[] => [[x - 1, y - 1, w + 2, h + 2, WOOD.deep], [x, y, w, h, PANES[(x * 3 + y) % 3]]]

/** 石墙：一层层错缝的条石，零星几块深浅不同 */
function bricks(x: number, y: number, w: number, h: number): Rect[] {
  const out: Rect[] = [[x, y, w, h, STONE.base]]
  for (let row = 0; row * 4 < h; row++) {
    const tall = Math.min(4, h - row * 4)
    for (let bx = row % 2 ? -4 : 0, n = 0; bx < w; bx += 8, n++) {
      const [from, to] = [Math.max(0, bx), Math.min(w, bx + 8)]
      if ((row * 5 + n * 3) % 7 === 2) out.push([x + from, y + row * 4, to - from, tall, '#8891b6'])
      if ((row * 5 + n * 3) % 7 === 5) out.push([x + from, y + row * 4, to - from, tall, '#727b9f'])
      if (bx > 0) out.push([x + bx, y + row * 4, 1, tall, STONE.seam])
    }
    if (tall === 4) out.push([x, y + row * 4 + 3, w, 1, STONE.seam])
  }
  return out
}

/** 会动的火苗：两组轮流，后一组是前一组照镜子 */
type Fire = readonly [Rect[], Rect[]]
const FIRE = { o: EMBER, y: FLAME, w: SPARK }
const BLAZE = ['..o.....', '..oo..o.', '.oyo..o.', '.oyyo.oo', 'ooyyooyo', 'oyywyyyo', 'oywwwyyo', 'oywwwwyo']
const TONGUE = ['..o..', '.oo..', '.oyo.', 'oyyo.', 'oywyo', 'oywyo']
const WICK = ['o.', 'oy', 'yo', 'wy']
/** `y` 是火底下那一行 */
const fire = (x: number, y: number, rows: readonly string[]): Fire => [sprite(x, y - rows.length, rows, FIRE), sprite(x, y - rows.length, mirror(rows), FIRE)]
const together = (...fires: readonly Fire[]): Fire => [fires.flatMap(([a]) => a), fires.flatMap(([, b]) => b)]
/** 插着的火把，火另外给 */
const torch = (x: number, y: number): Rect[] => [[x, y, 2, 5, WOOD.light], [x + 1, y, 1, 5, WOOD.dark]]

/* ── 大周主城（2017.08.08 带大家走一圈，BV1gx411n7Rf P2） ── */

const TOWN_W = 132
const TOWN_H = 56
const up = (height: number) => TOWN_H - height

/**
 * 一层层往上：石台、木箱、城墙、门楼、大殿的屋脊、塔顶，每层高 7 格，轻点一下就够得着。
 * 后两个是木塔上挑出来的台子，从右边来也上得去。
 */
export const TOWN_LEDGES: readonly Ledge[] = [
  { id: 'curb', from: 0, to: 27, top: 3 },
  { id: 'crates', from: 7, to: 21, top: 10 },
  { id: 'wall', from: 0, to: 28, top: 17 },
  { id: 'gate', from: 28, to: 72, top: 24 },
  // 城门上那块匾的顶
  { id: 'board', from: 32, to: 68, top: 42 },
  { id: 'hall', from: 80, to: 104, top: 31 },
  { id: 'tower', from: 112, to: 131, top: 38 },
  { id: 'deck-low', from: 105, to: 118, top: 9 },
  { id: 'deck-high', from: 120, to: 132, top: 23 },
]
/** 匾的黑底，字由网页写 */
export const TOWN_BOARD = { x: 32, y: 14, w: 36, h: 16 } as const
/** 塔顶那根空旗杆的杆头 */
export const TOWN_FLAG = { x: 115, y: 0 } as const

/** 橙色的木箱：四边包着条，中间斜着钉一根 */
const crate = (x: number, y: number, w: number, h: number): Rect[] => [
  [x, y, w, h, CRATE.dark], [x, y, w, 1, CRATE.light], [x + 1, y + 1, w - 2, h - 2, CRATE.base],
  ...Array.from({ length: h - 2 }, (_, i): Rect => [x + 1 + Math.round((i * (w - 4)) / (h - 3)), y + h - 2 - i, 2, 1, CRATE.dark]), [x + 1, y + 1, 1, h - 2, CRATE.light],
]

function townWall(): Rect[] {
  const walk = up(17)
  return [
    // 垛口在她身后
    ...[0, 8, 16, 24].flatMap((x): Rect[] => [[x, walk - 5, 5, 5, STONE.dark], [x, walk - 5, 5, 1, STONE.light], [x + 4, walk - 4, 1, 4, STONE.seam]]),
    [0, walk - 2, 28, 2, STONE.dark],
    ...bricks(0, walk, 28, 17), [0, walk + 1, 28, 1, STONE.light], [0, walk, 28, 1, EDGE.stone], [0, walk + 2, 28, 1, STONE.seam],
    ...pane(23, walk + 5, 2, 4), ...torch(4, walk + 6),
    // 墙根的藤
    ...[[0, 6], [1, 4], [2, 2], [27, 5], [26, 3]].map(([x, tall]): Rect => [x, up(3) - tall, 1, tall, x % 2 ? '#5fae7d' : '#3f8a63']),
    [0, up(3), 28, 3, STONE.dark], [0, up(3), 28, 1, EDGE.stone], ...[6, 14, 22].map((x): Rect => [x, up(2), 1, 2, STONE.seam]),
    ...crate(7, up(10), 7, 7), ...crate(14, up(10), 7, 7), [7, up(10), 14, 1, EDGE.wood],
  ]
}

/** 匾顶左边的长剑：银刃、金护手 */
const SWORD = ['..........KK', '.........KSK', '........KSsK', '.......KSsK.', '......KSsK..', '.KK..KSsK...', 'KYYKKSsK....', '.KYYSsK.....', '..KYYK......', '.KRKYYK.....', 'KRK.KYYK....', 'KK...KK.....']
/** 匾顶右边那块圆乎乎的东西，边上一个亮点：18:30 凑近了看也认不出是什么 */
const LUMP = ['...KKKKKK..', '.KKhhhhbbK.', 'KhhbbbbbbbK', 'KhbbbbbbbbK', 'KbybbbbbbbK', 'KbbbbbbbbK.', '.KbbbbbbK..', '..KKKKKK...']
const TOPPERS = { K: '#3a3350', S: '#e6ebfa', s: '#9aa6cc', Y: '#e0a83c', R: '#c0504c', b: '#8a5f4c', h: '#a8785c', y: '#ffd27a' }

/** 立在石台上的大火盆：木条围成笼子，火从里头冒出来 */
const cage = (x: number): Rect[] => [
  [x + 1, up(3), 8, 3, STONE.dark], [x, up(4), 10, 1, STONE.light], [x, up(9), 10, 5, WOOD.deep], [x, up(5), 10, 1, CRATE.base],
  ...[0, 3, 6, 9].map((dx): Rect => [x + dx, up(10), 1, 6, CRATE.dark]), [x, up(8), 10, 1, CRATE.base],
]

function townGate(): Rect[] {
  const [roof, left, middle] = [up(24), 28, 50]
  const [ROCK, ROCK_DARK, ROCK_LIGHT] = ['#3b4168', '#2d3256', '#505784']
  const board = TOWN_BOARD
  return [
    // 山石上凿出来的门
    [left, roof, 44, 24, ROCK],
    ...[[33, 36, 4], [37, 47, 4], [62, 37, 4], [59, 48, 4]].flatMap(([x, y, w]): Rect[] => [[x, y, w, 2, ROCK_LIGHT], [x + 1, y + 2, w, 1, ROCK_DARK]]),
    [middle - 9, up(21), 18, 21, ROCK_DARK], [middle - 7, up(20), 14, 11, NIGHT], [middle - 8, up(21), 16, 1, ROCK_LIGHT], [middle - 8, up(20), 1, 11, ROCK_LIGHT], [middle + 7, up(20), 1, 11, ROCK_LIGHT],
    // 门里远远的火星
    ...[[-5, 12], [-2, 11], [1, 13], [4, 11], [-1, 15]].map(([dx, h]): Rect => [middle + dx, up(h), 1, 1, EMBER]),
    // 石阶，越往下越宽
    ...[0, 1, 2, 3, 4].flatMap((i): Rect[] => [[middle - 8 - i, up(9) + i * 2, 16 + i * 2, 1, STONE.light], ...(i < 4 ? [[middle - 8 - i, up(8) + i * 2, 16 + i * 2, 1, STONE.dark] as Rect] : [])]),
    // 两边的石柱，柱身嵌着一条蓝
    ...[left, left + 39].flatMap((x): Rect[] => [...bricks(x, roof, 5, 24), [x, roof, 1, 24, STONE.light], [x + 4, roof, 1, 24, STONE.seam], [x + 2, up(20), 1, 12, '#4a6fd0']]),
    // 门两侧的火把
    ...[middle - 11, middle + 9].flatMap((x) => torch(x, up(15))),
    ...cage(left), ...cage(left + 34),
    // 门楼的台面
    [left, roof, 44, 3, WOOD.dark], [left, roof + 1, 44, 1, WOOD.light], [left, roof, 44, 1, EDGE.wood], ...[4, 12, 20, 28, 36].map((dx): Rect => [left + dx, roof + 2, 4, 2, WOOD.deep]),
    // 黑底金框的大匾，四角往里收一格
    [board.x - 1, board.y - 2, board.w + 2, board.h + 4, '#0f1122'], [board.x - 2, board.y - 1, board.w + 4, board.h + 2, '#0f1122'],
    [board.x, board.y - 1, board.w, 1, '#f0c184'], [board.x, board.y + board.h, board.w, 1, '#b5824e'], [board.x - 1, board.y, 1, board.h, '#d9a566'], [board.x + board.w, board.y, 1, board.h, '#b5824e'],
    ...[board.x, board.x + board.w - 1].flatMap((x) => [board.y, board.y + board.h - 1].map((y): Rect => [x, y, 1, 1, '#d9a566'])),
    ...sprite(35, 0, SWORD, TOPPERS), ...sprite(54, 4, LUMP, TOPPERS),
  ]
}

/** 大殿的侧面：一整片拱起来的深色顶，肋条从屋脊往两边散开，像一副鱼骨；两头的尖角翘上天（19:28、26:01） */
const PROW = ['LK........', '.LK...K...', '.LKK.KK...', '..LKKK....', '..LKKK....', '...LKKK...', '...LKKKK..', '....LKKKK.', '.....LKKKK', '......LKKK']
function townHall(): Rect[] {
  const [ridge, eave, middle] = [up(31), up(9), 92]
  const [TILE, TILE_DARK, RIB, RIB_LIGHT, BEAM] = ['#454b73', '#363b60', '#8d86a0', '#b9b2c4', '#8a7490']
  const out: Rect[] = [[75, eave, 34, 9, NIGHT]]
  /** 肩膀圆，越往下越直 */
  const reach = (y: number) => Math.round(12 + 7 * Math.sqrt(1 - (1 - (y - ridge) / (eave - ridge)) ** 2))
  for (let y = ridge; y <= eave; y++) {
    const side = reach(y)
    out.push([middle - side, y, side * 2, 1, (y - ridge) % 5 === 4 ? TILE_DARK : TILE])
    for (let i = -4; i <= 4; i++) {
      const x = middle + Math.round((i / 4.7) * side) - (i > 0 ? 1 : 0)
      out.push([x, y, 1, 1, i ? RIB : RIB_LIGHT], [x + 1, y, 1, 1, TILE_DARK])
    }
    out.push([middle - side, y, 2, 1, BEAM], [middle + side - 2, y, 2, 1, BEAM], [middle - side, y, 1, 1, RIB_LIGHT])
  }
  out.push(...sprite(middle - 18, ridge - 9, PROW, { K: BEAM, L: RIB_LIGHT }), ...sprite(middle + 8, ridge - 9, mirror(PROW), { K: BEAM, L: '#6d5b78' }))
  out.push([80, ridge, 24, 1, EDGE.wood], [80, ridge + 1, 24, 1, WOOD.light])
  out.push([72, eave, 40, 2, BEAM], [72, eave, 40, 1, RIB])
  for (let i = 0; i < 7; i++) out.push([74 + i * 6, eave + 2, 2, 7, WOOD.base], [75 + i * 6, eave + 2, 1, 7, WOOD.dark])
  for (const x of [77, 83, 101]) out.push([x, eave + 4, 2, 3, PANES[x % 3]])
  out.push([88, eave + 3, 4, 6, WOOD.dark], [94, eave + 3, 4, 6, WOOD.dark], [91, eave + 6, 1, 1, FLAME], [94, eave + 6, 1, 1, FLAME])
  return out
}

/** 拧着往上长的木塔：一截一截错着摞上去，两边挑出台子，扎出一排排尖刺（26:49） */
function townTower(): Rect[] {
  const out: Rect[] = []
  const SWAY = [0, 1, 2, 1, 0, -1, 0]
  /** 从上往下第几截，各高 5 格 */
  SWAY.forEach((dx, i) => {
    const [x, y, w] = [118 + dx - (i > 5 ? 1 : 0), up(35) + i * 5, i > 5 ? 10 : 8]
    out.push([x, y, w, 5, WOOD.base], [x, y, 2, 5, WOOD.light], [x + w - 2, y, 2, 5, WOOD.dark], [x, y + 4, w, 1, WOOD.dark], [x + 3, y + 1, 1, 3, WOOD.dark], [x - 1, y, w + 2, 1, WOOD.deep])
  })
  const spike = (x: number, y: number, long: number): Rect[] => [[x, y, long, 1, WOOD.light], [x + (x < 118 ? 2 : 0), y + 1, long - 2, 1, WOOD.deep]]
  out.push(...spike(127, up(33), 4), ...spike(128, up(30), 4), ...spike(127, up(27), 3), ...spike(114, up(30), 4), ...spike(113, up(20), 5), ...spike(112, up(17), 6), ...spike(114, up(14), 4))
  const deck = (from: number, to: number, height: number): Rect[] => [
    [from, up(height), to - from, 3, WOOD.dark], [from, up(height) + 1, to - from, 1, WOOD.light], [from, up(height), to - from, 1, EDGE.wood],
    ...Array.from({ length: Math.floor((to - from) / 4) }, (_, i): Rect => [from + 2 + i * 4, up(height) + 2, 2, 1, WOOD.deep]),
  ]
  // 塔冠：往里收着的托木、两根高高的木桩、一根空旗杆
  out.push([114, up(35), 15, 1, WOOD.base], [116, up(34), 12, 1, WOOD.dark], ...deck(112, 131, 38))
  for (const x of [120, 128]) out.push([x, up(50), 2, 12, WOOD.base], [x, up(50), 1, 12, WOOD.light], [x, up(52), 1, 2, WOOD.light])
  out.push([119, up(47), 12, 1, WOOD.dark], [122, up(40), 6, 1, STONE.light], [123, up(39), 4, 1, STONE.dark])
  out.push([115, 0, 1, 18, '#dca56a'], [115, 0, 1, 1, SPARK], [114, up(40), 3, 2, WOOD.dark])
  // 两边挑出来的台子
  out.push(...deck(105, 118, 9), [106, up(6), 2, 6, WOOD.dark], [106, up(6), 1, 6, WOOD.base], [114, up(6), 2, 6, WOOD.dark], ...deck(120, 132, 23), [124, up(20), 5, 1, WOOD.dark], [124, up(19), 3, 1, WOOD.deep])
  out.push(...pane(122, up(30), 2, 2), ...pane(121, up(12), 2, 2), ...torch(129, up(16)))
  return out
}

export const TOWN: WalkArt = art(TOWN_W, TOWN_H, [...townHall(), ...townTower(), ...townWall(), ...townGate()], together(
  fire(4, up(11), WICK), fire(29, up(8), BLAZE), fire(63, up(8), BLAZE), fire(39, up(15), WICK), fire(59, up(15), WICK), fire(123, up(40), TONGUE), fire(129, up(16), WICK),
))

/* ── 湖上的木跳台：大家排着队走到板子头上往下跳（20:50、26:01） ── */

const [DIVE_W, DIVE_H] = [66, 40]
const above = (height: number) => DIVE_H - height
/** 板子头。走着掉下去还要往前飘十五格，再长就落到池子外面了 */
const BOARD_END = 42
export const DIVING_LEDGES: readonly Ledge[] = [
  { id: 'dive-mid', from: 1, to: 28, top: 13 },
  { id: 'dive-board', from: 1, to: BOARD_END, top: 26 },
]
export const DIVING_POOL = { from: 32, to: 65 } as const

function diving(): Rect[] {
  const out: Rect[] = []
  // 远岸窄、近岸宽的一池水，左右两丛芦苇
  for (let i = 0; i < 5; i++) out.push([35 - i, above(5) + i, 28 + i * 2, 1, ['#6fb8e6', '#3f86c6', '#3277b6', '#2c6aa6', '#2c6aa6'][i]])
  out.push([35, above(6), 28, 1, '#4c8a62'], ...[[31, 7], [33, 5], [62, 6], [64, 8], [65, 5]].map(([x, tall]): Rect => [x, above(tall), 1, tall, x % 2 ? '#5fae7d' : '#3f8a63']), [64, above(9), 1, 2, '#a9713f'])
  // 四条腿、中间打叉
  for (let i = 0; i < 11; i++) for (const [from, base] of [[7, 13], [7, 0]]) out.push([from + i + Math.floor(i / 4), above(base + 1) - i, 2, 1, WOOD.deep], [from + 13 - i - Math.floor(i / 4), above(base + 1) - i, 2, 1, WOOD.dark])
  for (const x of [4, 21]) out.push([x, above(25), 3, 25, WOOD.base], [x, above(25), 1, 25, WOOD.light], [x + 2, above(25), 1, 25, WOOD.dark], [x - 1, above(1), 5, 1, STONE.light])
  // 梯子
  out.push([12, above(25), 1, 25, WOOD.light], [17, above(25), 1, 25, WOOD.light], ...Array.from({ length: 12 }, (_, i): Rect => [13, above(2 + i * 2), 4, 1, WOOD.light]))
  // 栏杆在她身后，柱子顶着橙色木箱
  out.push([1, above(31), 26, 1, WOOD.base], [1, above(29), 26, 1, WOOD.dark], ...[1, 10, 14, 18, 26].map((x): Rect => [x, above(32), 1, 6, WOOD.base]))
  for (const x of [3, 20]) out.push([x, above(33), 5, 7, CRATE.dark], [x + 1, above(33), 2, 7, CRATE.base], ...crate(x - 2, 0, 9, 7), ...[[0, 0], [8, 0], [0, 6], [8, 6]].map(([dx, dy]): Rect => [x - 2 + dx, dy, 1, 1, WOOD.dark]))
  // 中段的台子
  out.push([1, above(13), 27, 3, WOOD.dark], [1, above(12), 27, 1, WOOD.light], [1, above(13), 27, 1, EDGE.wood], ...[6, 13, 20].map((x): Rect => [x, above(11), 3, 1, WOOD.deep]))
  // 撑着板子的斜木
  for (let i = 0; i < 8; i++) out.push([24 + i * 2, above(16) - i, 3, 1, WOOD.dark])
  // 上头的台面，和伸到水面上的黄木板
  out.push([1, above(25), 27, 2, WOOD.dark], [17, above(25), BOARD_END - 17, 1, '#f0cf6a'], [17, above(24), BOARD_END - 17, 1, '#b8923e'], [1, above(26), BOARD_END - 1, 1, EDGE.wood], [17, above(26), BOARD_END - 17, 1, '#fff0b0'], ...Array.from({ length: 4 }, (_, i): Rect => [21 + i * 5, above(25), 1, 1, '#c9a24e']))
  return out
}
/** 水面的亮纹，两组错开；板子头底下荡着一圈水花 */
const ripple = (shift: number): Rect[] => [[38, 1, 5], [47, 2, 3], [35, 3, 4], [58, 1, 3], [42, 3, 6]].map(([x, y, w]): Rect => [x + shift * 2, above(5) + y, w, 1, '#a6dcf5'])
const splash = (wide: number): Rect[] => [[59 - wide, above(3), wide * 2, 1, '#e6f6ff'], [59 - wide + 1, above(3), wide * 2 - 2, 1, '#3277b6']]
export const DIVING: WalkArt = art(DIVE_W, DIVE_H, diving(), [[...ripple(0), ...splash(2)], [...ripple(1), ...splash(4)]])

/* ── 2015.07.28 第一届建筑大赛的场地：木条围边的白石英，黄数字（画廊 g55-t2015_221） ── */

/** 立在场地边上的皮卡丘像素画，第一届女流杯，水友小猪搭的；和远处那片、最后一幕城里的是同一只 */
const PIKA = ['K.......K', 'KY.....YK', 'YY.....YY', '.YYYYYYY.', '.YKYYYKY.', '.YYYKYYY.', '.RYYYYYR.', '.YYYYYYY.', '..YYYYY..', '..YY.YY..']
/** 两种深浅错开，看得出是一块块拼的 */
const WOOL: Readonly<Record<string, readonly [string, string]>> = { K: ['#241d33', '#2b2540'], Y: ['#ffcf3f', '#f2bd2b'], R: ['#e5605a', '#d9534d'] }
const mosaic = (x: number, y: number, rows: readonly string[]): Rect[] => rows.flatMap((row, dy) => [...row].flatMap((cell, dx): Rect[] => (WOOL[cell] ? [[x + dx * 2, y + dy * 2, 2, 2, WOOL[cell][(dx + dy) % 2]]] : [])))
const twice = (rects: readonly Rect[], x: number, y: number): Rect[] => rects.map(([dx, dy, w, h, color]) => [x + dx * 2, y + dy * 2, w * 2, h * 2, color])
export const PLOT: WalkArt = art(44, 34, [
  // 木隔墙，朝外那面立着黄数字（别用灰石头，会像块碑）
  [31, 1, 12, 29, '#9a6a3f'], [31, 1, 12, 1, '#dcaa70'], [31, 1, 2, 29, '#b9814c'], [41, 2, 2, 28, '#6f4a2c'],
  ...[[34, 5, 4], [36, 23, 4], [33, 26, 3], [38, 3, 3], [33, 19, 2]].map(([x, y, w]): Rect => [x, y, w, 1, '#80552f']),
  ...twice(digits('1', 0, 0, '#ffcf3f'), 34, 9),
  // 地上的影子、场地
  [0, 30, 44, 4, '#a9713f'], [1, 30, 42, 3, '#d3d9ec'], [0, 30, 44, 1, '#eef1fb'], ...[7, 14, 21, 28, 35].map((x): Rect => [x, 31, 1, 2, '#aab3d0']), [6, 30, 24, 1, '#aab3d0'],
  ...[0, 43].map((x): Rect => [x, 26, 1, 8, '#a9713f']),
  ...mosaic(7, 10, PIKA),
])

/* ── 悬着的矿石：一整块嵌着蓝绿晶簇的圆石头，顶几下就碎 ── */

const ROCK = [
  '....KKKKKK....', '..KKLLLLLMKK..', '.KLLLMMTMMMMK.', '.KLMMMTWTMMDK.', 'KLLMMMTTtMMMDK', 'KLMTMMMtMMMMDK', 'KLTWTMMMMMTMDK',
  'KMTTtMMMMTWTDK', 'KMMtMMTMMTTtDK', 'KMMMMTWTMMtMDK', '.KMMMTTtMMMDK.', '.KDMMMtMMMDDK.', '..KKDDDDDDKK..', '....KKKKKK....',
]
/** 第一下的裂缝、第二下再添的；`x` 是裂缝，`_` 是掉了的地方 */
const CRACKS = [
  ['', '', '....x.........', '....xx........', '.....x........', '....xx........', '....x...x.....', '........xx....', '.......xx.....', '.......x......'],
  ['....____......', '...._xx_......', '....xx....x...', '....xx...xx...', '.....x...x....', '....xxxxxx...x', '....x...x...xx', '..xx....xx.x__', '.xx....xx.xx__', 'xx.....x......', '..x...xx......', '..xx..x.......', '...x__xx......', '....__........'],
] as const
const etch = (rows: readonly string[], marks: readonly string[]) => rows.map((row, y) => [...row].map((cell, x) => ({ x: 'x', _: '.' })[marks[y]?.[x] ?? ''] ?? cell).join(''))
/** 落下来的几粒 */
const GEM = ['.T.', 'TWt', '.t.']
const ORE_COLORS = { K: '#2f3558', L: '#a3adcf', M: '#7d86ab', D: '#5d6590', T: '#6fe0dc', t: '#35a3b8', W: '#e6fffb', x: '#1b2142' }
export const ORE: readonly WalkArt[] = [
  ...[ROCK, etch(ROCK, CRACKS[0]), etch(ROCK, CRACKS[1])].map((rows) => art(14, 14, sprite(0, 0, rows, ORE_COLORS))),
  art(14, 14, [...[[1, 4], [6, 1], [10, 6], [5, 8]].flatMap(([x, y]) => sprite(x, y, GEM, ORE_COLORS)), ...[[3, 1, 2], [11, 3, 1], [2, 10, 2], [10, 11, 2], [8, 5, 1]].map(([x, y, w]): Rect => [x, y, w, 1, '#7d86ab'])]),
]

/* ── 2016 年重新开荒的家当：木工台、砖窑、火把、箱子（2016.06.29，BV1Ys411v77B） ── */

const KILN = ['..rRR.......', '..rRR.......', '..rRR.......', '..rRRRRR....', '.rRRRRRRRR..', '.RRmRRRmRRq.', 'rRRRRRRRRRq.', 'rRmKKKKKmRqq', 'RRKKKKKKKRRq', 'RmKKKKKKKmRq', 'RRKKKKKKKRqq', 'RRKKKKKKKRRq', 'LLLLLLLLLLLL', 'SSSSSSSSSSSS']
const CHEST = ['..bbbbbbbb..', '.bBBYBBYBBb.', 'bBBBYBBYBBBd', 'bBBBYBBYBBBd', 'dddddYYddddd', 'bBBBYYYYBBBd', 'bBBBYBBYBBBd', 'bBBBYBBYBBBd', 'dddddddddddd']
export const KIT: WalkArt = art(40, 16, [
  // 木工台：台上摆着锤子和一把尺
  [0, 7, 11, 2, WOOD.light], [0, 7, 11, 1, EDGE.wood], [1, 9, 2, 7, WOOD.base], [8, 9, 2, 7, WOOD.base], [2, 9, 1, 7, WOOD.dark], [9, 9, 1, 7, WOOD.dark], [3, 12, 5, 1, WOOD.dark], [4, 10, 3, 2, CRATE.base],
  [2, 3, 1, 4, '#a8552f'], [1, 2, 4, 2, '#c3cbe6'], [1, 3, 4, 1, '#9aa6cc'], [6, 6, 4, 1, '#f0cf6a'], [7, 6, 1, 1, '#b8923e'],
  ...sprite(12, 2, KILN, { R: '#b5695a', r: '#d08a72', m: '#8f4f4c', q: '#7a4348', K: NIGHT, L: STONE.light, S: STONE.dark }),
  // 插在地上的火把
  [25, 6, 2, 10, WOOD.light], [26, 6, 1, 10, WOOD.dark], [25, 6, 2, 2, '#e8d9b8'], [24, 15, 1, 1, '#5fae7d'], [27, 14, 1, 2, '#5fae7d'],
  ...sprite(28, 7, CHEST, { b: '#dca56a', B: '#b97f49', d: WOOD.dark, Y: '#ffcf5a' }),
], together(fire(25, 6, ['.o', 'oo', 'oy', 'yo', 'wy']), fire(15, 14, ['..o..', 'o.yo.', 'oyyoo', 'oywyo'])))

/* ── 2018.08.25 最后一场的合影：一条长凳上坐成一排（条目 2018-08-25-live-01，64:52；画廊 g55-f20180825_live-01_01） ── */

/** 衣服颜色照合影里各人的，脸是自己画的 */
type Sitter = { head: readonly string[]; hat?: readonly Rect[]; body: readonly string[]; sleeve: string; hand: string; pants: string; shoe: string }
const FACES: Colors = {
  W: '#eef0f8', w: '#c3cbe6', K: '#2b2638', E: '#2b2230', P: '#ff9ebb', S: '#ffdcc4', s: '#f0c0a4', G: '#a9b1c9', g: '#7f8599', R: '#e0483e', M: '#8a4a4a', N: '#3a4470', I: '#6a64bd', O: '#ff9d4d', Y: '#ffd24a', V: '#5fc37a', T: '#4fb3e0', D: '#4a4058',
}
const SITTERS: readonly Sitter[] = [
  // 一身白、粉肚皮，头上顶着根胡萝卜
  { head: ['WWWWWWWW', 'WPWWWWPW', 'WWWWWWWW', 'WEWWWWEW', 'WEWWWWEW', 'WWWPPWWW', 'WWWWWWWW', 'wWWWWWWw'], hat: [[1, -2, 5, 2, '#ff9d4d'], [0, -1, 1, 1, '#ff9d4d'], [6, -3, 1, 2, '#5fc37a'], [6, -2, 2, 1, '#5fc37a']], body: ['WPPPPW', 'WPPPPW', 'WPPPPW', 'WWPPWW', 'wWWWWw'], sleeve: '#eef0f8', hand: '#eef0f8', pants: '#e0e4f2', shoe: '#c3cbe6' },
  // 灰白条纹，头上一朵黄花
  { head: ['GWWGGWWG', 'GGWGGWGG', 'WWWWWWWW', 'WEEWWEEW', 'GWWWWWWG', 'WWWPPWWW', 'GWWWWWWG', 'WWWWWWWW'], hat: [[3, -3, 2, 3, '#ffd24a'], [2, -2, 4, 1, '#ffd24a'], [3, -2, 2, 1, '#ff9d4d']], body: ['WWWWWW', 'GGWWGG', 'WWWWWW', 'GGWWGG', 'WWWWWW'], sleeve: '#a9b1c9', hand: '#eef0f8', pants: '#c3c7d6', shoe: '#7f8599' },
  // 黑头发、黑外套上两道白、棕裤子
  { head: ['KKKKKKKK', 'KKKKKKKK', 'KKKKKWWK', 'KKKWWWWK', 'KWEWWEWK', 'KWWWWWWW', 'WWWPPWWW', 'WWWWWWWW'], body: ['KKKKKK', 'KKKKKK', 'WWWWWW', 'KKKKKK', 'WWWWWW'], sleeve: '#2b2638', hand: '#eef0f8', pants: '#7a4f45', shoe: '#4a3238' },
  // 从头到脚一道彩虹
  { head: ['RRRRRRRR', 'RRRRRRRR', 'RRSSSSRR', 'RSSSSSSR', 'OSESSESO', 'OSSSSSSO', 'OSSMMSSO', 'YSSSSSSY'], body: ['YYYYYY', 'YYYYYY', 'VVVVVV', 'VVVVVV', 'TTTTTT'], sleeve: '#ffd24a', hand: '#ffdcc4', pants: '#4fb3e0', shoe: '#4a6fd0' },
  // 黑短发，藏青外套敞着，里头白的
  { head: ['KKKKKKKK', 'KKKKKKKK', 'KKSKKSKK', 'KSSSSSSK', 'SSESSESS', 'SSSSSSSS', 'SSSssSSS', 'SSSSSSSS'], body: ['NNWWNN', 'NNWWNN', 'NNWWNN', 'NNWWNN', 'NNKKNN'], sleeve: '#3a4470', hand: '#ffdcc4', pants: '#4a5478', shoe: '#c3cbe6' },
  // 白头发，歪戴一顶紫红贝雷帽，靛蓝袍子、白袖子
  { head: ['WWWWWWWW', 'WWWWWWWW', 'WWSWWSWW', 'WSSSSSSW', 'WSVSSVSW', 'WPSSSSPW', 'WSSMMSSW', 'WSSSSSSW'], hat: [[0, -1, 7, 2, '#a34a6e'], [1, -2, 5, 1, '#c2668a'], [5, -3, 1, 1, '#a34a6e']], body: ['IIWWII', 'IIIIII', 'IIIIII', 'wwwwww', 'IIIIII'], sleeve: '#eef0f8', hand: '#ffdcc4', pants: '#5a55a8', shoe: '#8a4a4a' },
  // 灰兜帽，咧着嘴，深棕外套
  { head: ['gggggggg', 'gGGGGGGg', 'gGGGGGGg', 'gGEGGEGg', 'gGGGGGGg', 'gGEEEEGg', 'gGGEEGGg', 'gggggggg'], body: ['DDggDD', 'DDDDDD', 'DDYYDD', 'DDDDDD', 'DDDDDD'], sleeve: '#4a4058', hand: '#a9b1c9', pants: '#6b4a48', shoe: '#3a2f40' },
  // 白脸上一道红，黑头发黑夹克，灰裤子
  { head: ['KKKKKKKK', 'KKKKKKKK', 'KKWWKRKK', 'KWWWWRWK', 'KWEWWEWK', 'KWWWWRWK', 'WWWggRWW', 'WWWWWWWW'], body: ['KKWWKK', 'KKWWKK', 'KKKKKK', 'KRKKKK', 'KKKKKK'], sleeve: '#4a4a62', hand: '#eef0f8', pants: '#8f96b0', shoe: '#5d6590' },
]
/** 四周描一圈浅边，夜里的黑头发才看得见 */
const outlined = (rects: readonly Rect[]): Rect[] => [...rects.flatMap(([x, y, w, h]): Rect[] => [[x - 1, y, w + 2, h, '#fff6e6'], [x, y - 1, w, h + 2, '#fff6e6']]), ...rects]
const SEAT = 18
/** 坐着的小人：膝盖朝着前头，小腿悬着够不到地。`cheer` 把哪边的手举过头顶（1 左 2 右 3 两只） */
function sitter({ head, hat = [], body, sleeve, hand, pants, shoe }: Sitter, x: number, cheer: number): Rect[] {
  const y = SEAT - 12
  const arm = (side: 0 | 1): Rect[] => (cheer & (side + 1)
    ? [[x - 1 + side * 8, y - 2, 2, 11, sleeve], [x - 1 + side * 8, y - 4 - side, 2, 2 + side, hand]]
    : [[x + side * 7, y + 8, 1, 3, sleeve], [x + side * 7, y + 11, 1, 1, hand]])
  return [...outlined([
    ...arm(0), ...arm(1), ...sprite(x + 1, y + 8, body, FACES), ...sprite(x, y, head, FACES), ...hat.map(([dx, dy, w, h, color]): Rect => [x + dx, y + dy, w, h, color]),
  ]),
  // 两条腿中间留空，看得见后头的凳子
  [x - 1, SEAT, 1, 5, '#fff6e6'], [x + 8, SEAT, 1, 5, '#fff6e6'],
  ...[x, x + 5].flatMap((lx): Rect[] => [[lx, SEAT + 5, 3, 1, '#fff6e6'], [lx, SEAT, 3, 2, pants], [lx, SEAT + 2, 3, 1, '#2b2638'], [lx, SEAT + 3, 3, 2, shoe]])]
}
const BENCH: readonly Rect[] = [
  [0, SEAT, 90, 3, '#b97f49'], [0, SEAT, 90, 1, EDGE.wood], [0, SEAT + 2, 90, 1, '#7a5230'], ...[22, 45, 67].map((x): Rect => [x, SEAT + 1, 1, 1, '#7a5230']),
  ...[2, 44, 85].flatMap((x): Rect[] => [[x, SEAT + 3, 3, 5, '#8a5a3c'], [x + 2, SEAT + 3, 1, 5, '#5f3d33']]),
]
export const GROUP: readonly WalkArt[] = [[0, 0, 0, 0, 0, 0, 0, 0], [3, 2, 3, 3, 1, 3, 2, 3]].map((cheers) => art(90, 26, [...BENCH, ...SITTERS.flatMap((who, i) => sitter(who, 2 + i * 11, cheers[i]))]))
