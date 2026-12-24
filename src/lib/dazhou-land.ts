import { digits, type Rect, type WalkArt } from './walk-art'

/**
 * 大周的远景：路后头一条长长的地平线，从 2015 年的空地走到 2017 年的城。
 * 样子照当年直播的画面来，出处写在每一段上头；颜色统一压暗一档，只有认地方靠的那几样留着本来的颜色。
 */
const W = 540
const H = 60
/** 草皮那一行；房子的脚踩在它上面 */
const FLOOR = 57
/** 2017 年那座城从第几格开始 */
export const TOWN_AT = 300

type Light = { x: number; y: number; w: number; h: number; color: string; flicker: boolean }
const lights: Light[] = []
const PANES = ['#ffd27a', '#ffb95c', '#ffe6a8'] as const
/** 亮着的窗：画里只留一格黑，灯另外给 */
const pane = (x: number, y: number, w = 2, h = 2): Rect => {
  lights.push({ x, y, w, h, color: PANES[(x * 3 + y) % 3], flicker: false })
  return [x, y, w, h, '#1a2038']
}
/** 火把：一根小木棍，火苗在上面 */
const torch = (x: number, y: number): Rect => {
  lights.push({ x, y, w: 1, h: 2, color: '#ffc65c', flicker: true })
  return [x, y + 2, 1, 2, '#7a5f58']
}
/** 火盆：底下一盆红的，上头几条黄的火舌 */
const brazier = (x: number, y: number): Rect[] => {
  lights.push({ x, y: y + 1, w: 5, h: 2, color: '#f0803c', flicker: true }, { x: x + 1, y, w: 1, h: 2, color: '#ffc65c', flicker: true }, { x: x + 3, y: y - 1, w: 1, h: 3, color: '#ffc65c', flicker: true })
  return [[x, y + 3, 5, 1, '#8a4e3c'], [x + 1, y + 4, 3, 2, '#5b3d44']]
}

/** 照着字符画填色：同一行里连着的一样的字并成一条 */
const sprite = (x: number, y: number, rows: readonly string[], colors: Readonly<Record<string, string>>): Rect[] =>
  rows.flatMap((row, dy) => [...row.matchAll(/([^.])\1*/g)].map((run): Rect => [x + (run.index ?? 0), y + dy, run[0].length, 1, colors[run[1]]]))

/** 方块树：一层一层的树冠 */
const tree = (cx: number, h: number, base = FLOOR): Rect[] => [
  [cx - 1, base - h, 2, h, '#4b4058'],
  [cx - 4, base - h - 1, 9, 4, '#285a5c'],
  [cx - 3, base - h - 3, 6, 2, '#33706a'],
  [cx - 4, base - h - 1, 5, 1, '#33706a'],
  [cx + 1, base - h + 2, 3, 1, '#1f4a52'],
]
/** 更远的一排矮树，一色的影子 */
const farTrees = (x: number, count: number): Rect[] => Array.from({ length: count }, (_, i): Rect[] => {
  const tall = 4 + ((i * 7 + x) % 4)
  return [[x + i * 6, FLOOR - tall, 5 + (i % 3), tall, '#1c4a5c'], [x + i * 6 + 1, FLOOR - tall - 1, 3, 1, '#1c4a5c']]
}).flat()

/** 一片水：远岸窄、近岸宽，几道亮纹错开 */
const water = (from: number, to: number): Rect[] => [
  ...Array.from({ length: 6 }, (_, i): Rect => [from + Math.max(0, 10 - i * 3), 54 + i, to - from - Math.max(0, 10 - i * 3) * 2, 1, i ? '#1f5488' : '#2f6fa8']),
  ...Array.from({ length: Math.floor((to - from) / 6) }, (_, i): Rect => [from + 9 + ((i * 13) % (to - from - 20)), 55 + ((i * 2) % 5), 2 + ((i * 5) % 4), 1, '#4585b8']),
]
const grass: readonly Rect[] = [
  [0, FLOOR, W, 1, '#3a7568'],
  [0, FLOOR + 1, W, 2, '#265260'],
  ...Array.from({ length: 60 }, (_, i): Rect => [i * 9 + ((i * 5) % 7), FLOOR - 1, 1 + (i % 2), 1, '#3a7568']),
]

/* ── 2015 年：平地上的建筑大赛 ───────────────────────── */

/** 2015.07.28 第一届：木条围起来的白石英场地，黄数字，黑耳朵的皮卡丘立在边上（画廊 g55-t2015_221） */
const pad = (x: number, w: number): Rect[] => [
  [x, FLOOR - 3, w, 3, '#8a6a68'], [x + 1, FLOOR - 3, w - 2, 2, '#aab2cc'],
  ...Array.from({ length: Math.floor(w / 5) }, (_, i): Rect => [x + 3 + i * 5, FLOOR - 2, 2, 1, '#8f98b8']),
  ...[x, x + w - 1].map((post): Rect => [post, FLOOR - 5, 1, 5, '#8a6a68']),
]
const PIKACHU = ['K.......K', 'KY.....YK', 'YY.....YY', '.YYYYYYY.', '.YKYYYKY.', '.YYYKYYY.', '.RYYYYYR.', '.YYYYYYY.', '..YYYYY..', '..YY.YY..']

/** 2015.09.04 第四届（A站 ac2163929）：高高的深灰隔墙，一格一格的场地，每格门口一个黄数字 */
const PARTITION = (x: number): Rect[] => [[x, 40, 3, 17, '#3f4865'], [x + 3, 42, 2, 15, '#2c3450'], [x, 40, 3, 1, '#5c6788']]
const SMALL_COLORS = { G: '#4f8f62', g: '#35694e', K: '#141a2e', W: '#c3cbe0', T: '#4f9aa8', R: '#c0504c', B: '#6b4c4a', S: '#c9a58c', Y: '#d9b23f', O: '#c98d4a' }
/** 场地里的作品：披青披风的绿头怪、绿军装的小人、红帽子的熊猫 */
const WORKS = [
  ['.GGG..', 'GWGGG.', 'GGGGg.', '.RWRW.', '.gGTT.', '.gGTTT', '.gGTTT', '.K.K.T'],
  ['.gggg.', 'gggggg', 'KSSSSK', 'KKSKSK', 'KSSSSK', '.gGGg.', 'S.GG.S', '.K..K.'],
  ['..RRR.', 'KKRRKK', '.WWWW.', '.KWKW.', '.WWWW.', 'KKWWKK', '.WWWW.', '.KK.KK'],
] as const
const stalls: readonly Rect[] = [
  [58, FLOOR - 2, 48, 2, '#aab2cc'], [58, FLOOR - 1, 48, 1, '#8c8474'],
  ...[0, 1, 2].flatMap((i): Rect[] => [
    // 后面一排更远的隔墙
    [66 + i * 15, 46, 2, 9, '#2c4060'], [71 + i * 15, 46, 2, 9, '#2c4060'],
    ...sprite(67 + i * 15, FLOOR - 10, WORKS[i], SMALL_COLORS),
    ...digits(['5', '6', '7'][i], 63 + i * 15, FLOOR - 6, '#dcb444'),
  ]),
  ...[58, 73, 88, 103].flatMap(PARTITION),
]

/** 同一天录像 4 分钟处：海边一只绿白格子的苦力怕，比谁都高 */
const CREEPER = [
  'GWgGWGgWGG', 'WGGWGGWGgW', 'GKKKGGKKKG', 'gKKKWGKKKW', 'GWGGKKGWGG', 'WGgKKKKGgG', 'GGWKKKKWGG', 'WgGKGGKGWg', 'GWGgWGgGGW',
  '..gWGGWG..', '..GGWgGW..', '..WGgGWG..', '..GWGGgG..', '..gGWGGW..', '..WGGWgG..', '..GgWGGW..', '..GGgWGG..',
  '.GWGg.GWgG', '.gGWG.WGGW', '.GKGK.GKGK',
]
const PANDA = ['KK...KK', 'KWWWWWK', '.WKWKW.', '.WWKWW.', '.KKKKK.', 'KKWWWKK', 'KKWWWKK', '.KWWWK.', '.KK.KK.']
const HEN = ['..RR..', '.WWW..', '.WKWOO', '.WWWR.', 'WWWWW.', 'WWWWW.', '.WWW..', '.O.O..']

const year2015: readonly Rect[] = [
  ...farTrees(0, 3), ...farTrees(108, 6),
  ...tree(5, 9),
  ...pad(13, 22), ...sprite(16, FLOOR - 13, PIKACHU, { K: '#171a30', Y: '#d9b23f', R: '#c0504c' }), ...digits('1', 28, FLOOR - 8, '#dcb444'),
  ...pad(38, 15), ...digits('2', 44, FLOOR - 8, '#dcb444'),
  ...stalls,
  ...sprite(112, FLOOR - 20, CREEPER, { G: '#5f9a6a', g: '#37704e', W: '#b4c6c4', K: '#141a2e' }),
  ...sprite(126, FLOOR - 9, PANDA, SMALL_COLORS), ...sprite(135, FLOOR - 8, HEN, SMALL_COLORS),
]

/* ── 2016 年：湖边的白桦木大房子（2016.06.29，BV1Ys411v77B） ── */

const [BIRCH, SEAM, LIP, COBBLE] = ['#b0a28e', '#988b85', '#d0c1a4', '#59607c']
/** 正脸是一整面山墙，窗子拼成十字，三支火把排成一排（P3 59:46）；屋顶一级一级朝湖那边落下去（P3 27:21） */
function birchHouse(left: number): Rect[] {
  const out: Rect[] = []
  const face = left + 22
  // 屋顶的长坡
  for (let i = 0; i < 14; i++) {
    const y = 36 + i
    out.push([left + 13 - i, y, face - left + i, 1, i % 2 ? '#7d7278' : '#918480'], [left + 13 - i, y, 2, 1, LIP])
  }
  // 屋檐底下的门廊：圆石柱子立在石英墩上
  out.push([left + 2, 50, 21, 7, '#5e566e'])
  for (const x of [2, 9, 16]) out.push([left + x, 50, 2, 5, COBBLE], [left + x - 1, 55, 4, 2, '#aab2cc'])
  out.push(pane(left + 5, 51, 3, 3), pane(left + 12, 51, 3, 3))
  // 山墙
  for (let i = 0; i < 12; i++) out.push([face + 11 - i, 35 + i, 2 + i * 2, 1, i % 3 === 2 ? SEAM : BIRCH], [face + 11 - i, 35 + i, 1, 1, LIP], [face + 12 + i, 35 + i, 1, 1, LIP])
  for (let y = 47; y < FLOOR; y++) out.push([face, y, 24, 1, y % 3 === 1 ? SEAM : BIRCH])
  out.push([face - 1, 47, 1, 1, LIP], [face + 24, 47, 1, 1, LIP], [face + 23, 47, 1, 10, SEAM])
  out.push(pane(face + 11, 39, 2, 1), pane(face + 9, 40, 2, 2), pane(face + 13, 40, 2, 2), pane(face + 11, 42, 2, 1))
  for (const x of [7, 11, 15]) out.push(torch(face + x, 45))
  out.push([face + 10, 51, 4, 6, '#5a4858'], [face + 13, 54, 1, 1, LIP], pane(face + 3, 51, 4, 3), pane(face + 17, 51, 4, 3))
  return out
}
/** 白桦木栅栏 */
const fence = (x: number, count: number): Rect[] => [
  [x, FLOOR - 4, count * 5 + 1, 1, BIRCH], [x, FLOOR - 2, count * 5 + 1, 1, SEAM],
  ...Array.from({ length: count + 1 }, (_, i): Rect => [x + i * 5, FLOOR - 5, 1, 5, LIP]),
]
const HOUND = ['.......W.W', 'W......WWW', '.W.....WKWK', '.WWWWWWRWW', '..WWWWWRW.', '..WwwwwW..', '..W.w.W.w.', '..W.w.W.w.']
const SHEEP = ['.PPPPP..', 'PPPPPPSS', 'PPPPPPKS', 'pPPPPPSS', '.ppppp..', '.S.S.S..']
const year2016: readonly Rect[] = [
  ...farTrees(142, 9), ...farTrees(268, 5),
  ...water(148, 196),
  // 岸边的芦苇
  ...[150, 153, 189, 192].map((x, i): Rect => [x, FLOOR - 4 - (i % 2), 1, 4 + (i % 2), '#4c8a62']),
  ...birchHouse(196),
  // 房子边上种的甘蔗
  ...[0, 1, 2, 3, 4].map((i): Rect => [245 + i * 2, FLOOR - 7 - (i % 2) * 2, 1, 7 + (i % 2) * 2, i % 2 ? '#6fa85e' : '#558c58']),
  // 栅栏里那只染成粉的羊
  ...sprite(262, FLOOR - 7, SHEEP, { P: '#c98aa8', p: '#a56f90', S: '#c9a58c', K: '#141a2e' }),
  ...fence(258, 3), torch(258, FLOOR - 9), torch(273, FLOOR - 9),
  ...sprite(276, FLOOR - 8, HOUND, { W: '#c9cfe2', w: '#9aa3bf', K: '#141a2e', R: '#c0504c' }),
  ...tree(293, 10), torch(288, FLOOR - 4),
]

/* ── 2017 年：城（2017.08.08 带大家走一圈，BV1gx411n7Rf P2） ── */

const [OAK, OAK_DARK, OAK_LIGHT] = ['#6b5262', '#46374a', '#8f6f68']
const [ORANGE, ORANGE_DARK, ORANGE_LIGHT] = ['#b0623c', '#7d4840', '#d98a4c']

/** 湖上的跳台：橙木箱顶在圆木柱上，长长一条黄木板伸到水面上头，大家排着队往下跳（26:01） */
function divingBoard(x: number): Rect[] {
  const out: Rect[] = []
  // 架子：几根立柱，中间打叉
  for (const leg of [3, 15]) out.push([x + leg, 33, 2, 25, OAK], [x + leg + 1, 33, 1, 25, OAK_DARK])
  for (let i = 0; i < 10; i++) out.push([x + 5 + i, 36 + i, 1, 1, OAK_DARK], [x + 14 - i, 36 + i, 1, 1, OAK_DARK], [x + 5 + i, 46 + i, 1, 1, OAK_DARK], [x + 14 - i, 46 + i, 1, 1, OAK_DARK])
  // 台面、栏杆
  out.push([x, 31, 21, 2, OAK_DARK], [x, 31, 21, 1, OAK], [x + 1, 27, 19, 1, OAK_DARK], [x + 1, 29, 19, 1, OAK_DARK])
  for (let i = 0; i < 5; i++) out.push([x + 1 + i * 4, 26, 1, 5, OAK])
  for (const post of [2, 14]) {
    out.push([x + post, 21, 4, 10, ORANGE_DARK], [x + post + 1, 21, 1, 10, '#9a5c48'], [x + post - 1, 15, 6, 6, ORANGE], [x + post - 1, 15, 6, 1, ORANGE_LIGHT], [x + post - 1, 15, 1, 6, ORANGE_LIGHT])
    out.push(...[[1, 1], [4, 1], [1, 4], [4, 4]].map(([dx, dy]): Rect => [x + post - 1 + dx, 15 + dy, 1, 1, ORANGE_DARK]))
  }
  out.push([x - 22, 30, 25, 1, '#e0c878'], [x - 22, 31, 25, 1, '#a68f58'])
  for (let i = 0; i < 6; i++) out.push([x - 19 + i * 4, 30, 1, 1, '#c4aa62'])
  out.push(torch(x + 9, 24))
  // 站在板子头上那位：绿帽子、蓝大衣
  return [...out, ...sprite(x - 21, 24, ['GGG', 'SSS', 'BBB', 'BBB', 'B.B', 'R.R'], { G: '#5a9a52', S: '#c9a58c', B: '#3c58a8', R: '#b0544c' })]
}

/** 尖顶的木石小屋：屋顶又高又陡，石头包边，旁边搭一间矮的（31:13） */
function cottage(x: number): Rect[] {
  const out: Rect[] = [[x - 7, 49, 9, 8, OAK_DARK], [x - 8, 47, 10, 2, '#4d5472'], [x - 7, 46, 9, 1, '#4d5472'], pane(x - 5, 51, 2, 2), [x, 48, 13, 9, OAK], [x, 55, 13, 2, '#4d5472']]
  for (let i = 0; i < 14; i++) {
    const half = Math.floor(i / 2) + 1
    out.push([x + 7 - half, 35 + i, half * 2 - 1, 1, i % 4 === 3 ? OAK_DARK : OAK], [x + 6 - half, 35 + i, 1, 1, '#8088a6'], [x + 6 + half, 35 + i, 1, 1, '#5d6586'])
  }
  out.push([x + 6, 33, 1, 2, '#8088a6'], [x + 1, 48, 11, 1, OAK_LIGHT], [x + 2, 49, 1, 6, OAK_DARK], [x + 10, 49, 1, 6, OAK_DARK], [x + 5, 51, 3, 6, '#2f2a40'], [x + 4, 50, 5, 1, '#8088a6'])
  out.push(pane(x + 5, 43, 3, 3), pane(x + 3, 52, 1, 2), pane(x + 9, 52, 1, 2))
  return out
}
const wheat = (from: number, to: number): Rect[] => Array.from({ length: to - from }, (_, i): Rect => [from + i, FLOOR - 2 - ((i * 7) % 3), 1, 2 + ((i * 7) % 3), ['#a88c52', '#8a7650', '#c0a25c'][(i * 5) % 3]])

/** 一层层摞起来的橙色树屋：上头几层歪着往外挑（19:28） */
const TREEHOUSE: readonly (readonly [slab: number, y: number, w: number, room: number, wide: number, tall: number])[] = [[0, 44, 17, 3, 12, 11], [7, 37, 12, 8, 9, 5], [0, 31, 13, 3, 9, 4], [4, 25, 14, 6, 9, 4], [1, 19, 10, 4, 6, 4]]
const treehouse = (x: number): Rect[] => TREEHOUSE.flatMap(([slab, y, w, room, wide, tall], i): Rect[] => [
  [x + room, y + 2, wide, tall, i ? '#8c5044' : '#5d4656'], [x + room, y + 2, 1, tall, ORANGE_DARK], [x + room + wide - 1, y + 2, 1, tall, ORANGE_DARK],
  [x + slab, y, w, 2, ORANGE], [x + slab, y, w, 1, ORANGE_LIGHT], [x + slab, y + 2, w, 1, ORANGE_DARK],
  pane(x + room + 2, y + 3, 2, 2), ...(i % 2 ? [pane(x + room + 5, y + 3, 2, 2)] : []), ...(i ? [] : [pane(x + room + 7, y + 6, 2, 2), [x + room + 3, y + 8, 3, 5, '#2f2a40'] as Rect]),
])

/** 拧着往上长的木塔：这边挑出一层台子，那边扎出一排尖刺，顶上两根高高的木桩夹着一团火（26:49） */
function twistedTower(x: number): Rect[] {
  const out: Rect[] = []
  for (let y = 18; y < FLOOR; y++) {
    const sway = Math.round(Math.sin((y - 20) / 9) * 1.4)
    const w = y > 49 ? 9 : 7
    out.push([x + 6 + sway, y, w, 1, '#54415a'], [x + 6 + sway, y, 1, 1, OAK_DARK], [x + 5 + sway + w, y, 1, 1, OAK_DARK], [x + 7 + sway + (Math.floor((y + 1) / 3) % 4), y, 2, 1, OAK_LIGHT])
  }
  const deck = (dx: number, y: number, w: number): Rect[] => [[x + dx, y, w, 2, OAK_DARK], [x + dx, y, w, 1, OAK_LIGHT], [x + dx, y - 3, w, 1, OAK], ...Array.from({ length: Math.ceil(w / 3) }, (_, i): Rect => [x + dx + i * 3, y - 3, 1, 3, OAK])]
  out.push(...deck(0, 40, 8), [x + 2, 42, 5, 1, OAK_DARK], [x + 4, 43, 3, 1, OAK_DARK], ...deck(11, 49, 8), [x + 13, 51, 3, 1, OAK_DARK])
  // 右边一排往外扎的木头，左边也支出来两根
  for (const [y, w] of [[25, 3], [28, 4], [31, 3], [34, 4], [37, 2]]) out.push([x + 13, y, w, 1, OAK_LIGHT], [x + 13, y + 1, w - 1, 1, OAK_DARK])
  out.push([x + 3, 28, 4, 1, OAK_LIGHT], [x + 4, 29, 3, 1, OAK_DARK])
  // 塔冠：两层错开的台子
  out.push([x + 3, 17, 12, 4, OAK_DARK], [x + 1, 16, 15, 1, OAK_LIGHT], [x + 12, 21, 5, 2, OAK_DARK], [x + 12, 20, 5, 1, OAK_LIGHT], [x + 1, 14, 1, 2, OAK], [x + 15, 14, 1, 2, OAK], [x + 5, 10, 1, 6, OAK_LIGHT], [x + 11, 10, 1, 6, OAK_LIGHT], [x + 5, 12, 7, 1, OAK_DARK], [x + 7, 15, 3, 1, '#7a5f58'])
  lights.push({ x: x + 7, y: 13, w: 3, h: 2, color: '#f0803c', flicker: true }, { x: x + 8, y: 11, w: 1, h: 3, color: '#ffc65c', flicker: true })
  out.push(pane(x + 9, 45, 2, 2), torch(x, 35), torch(x + 18, 44))
  return out
}

/** 匾上的字，两行：大周 / 认准 chi66。原来那块匾上面一行还有两个字，不写（维护者 2026.12.24） */
const INK: Readonly<Record<string, readonly string[]>> = {
  大: ['..#..', '..#..', '#####', '..#..', '..#..', '.#.#.', '#...#'],
  周: ['#######', '#..#..#', '#.###.#', '#..#..#', '#.###.#', '#.#.#.#', '#.###.#'],
  认: ['#..#..', '...#..', '##.#..', '.#.#..', '.###..', '.#.#.#'],
  准: ['...#.#.', '#.#####', '...#.#.', '.#.####', '#..#.#.', '#..####'],
  c: ['..', '..', '..', '##', '#.', '##'],
  h: ['#..', '#..', '##.', '#.#', '#.#', '#.#'],
  i: ['#', '.', '#', '#', '#', '#'],
  6: ['...', '.##', '#..', '###', '#.#', '###'],
}
const ink = (text: string, x: number, y: number, color: string): Rect[] => {
  let at = x
  return [...text].flatMap((char) => {
    const out = sprite(at, y, INK[char], { '#': color })
    at += INK[char][0].length + 1
    return out
  })
}

const FRAME = '#bd935c'
/** 大门：黑底金框的大匾架在山石上，顶上斜着一把剑、旁边一块圆乎乎的东西；底下台阶、石板路，两边火盆（18:12，画廊 g55-f20170808_live-02_02） */
function gate(x: number): Rect[] {
  const top = 17
  const out: Rect[] = [
    // 山石和台阶
    [x + 9, 35, 17, 9, '#2b2f4c'], [x + 5, 43, 25, 14, '#2b2f4c'], [x + 2, 48, 31, 9, '#2b2f4c'], [x + 9, 35, 2, 9, '#3c4162'], [x + 5, 43, 2, 5, '#3c4162'], [x + 2, 48, 3, 9, '#3c4162'],
    [x + 13, 38, 9, 8, '#171a30'],
    ...[0, 1, 2, 3, 4, 5].map((i): Rect => [x + 13 - Math.floor(i / 2), 45 + i * 2, 9 + Math.floor(i / 2) * 2, 1, '#4d5472']),
    // 石板路
    [x + 10, 55, 15, 2, '#6d7490'], [x + 8, 57, 19, 3, '#6d7490'], [x + 12, 56, 3, 1, '#565d7c'], [x + 19, 55, 3, 1, '#565d7c'], [x + 10, 58, 4, 1, '#565d7c'], [x + 17, 57, 4, 1, '#565d7c'], [x + 21, 59, 4, 1, '#565d7c'],
    // 匾，四个角往里收一格
    [x, top + 1, 37, 16, '#0d0f1e'], [x + 1, top, 35, 18, '#0d0f1e'],
    [x + 3, top + 1, 31, 1, FRAME], [x + 3, top + 16, 31, 1, FRAME], [x + 1, top + 3, 1, 12, FRAME], [x + 35, top + 3, 1, 12, FRAME], ...[2, 34].flatMap((dx): Rect[] => [[x + dx, top + 2, 1, 1, FRAME], [x + dx, top + 15, 1, 1, FRAME]]),
    ...ink('大', x + 10, top + 2, '#d6b184'), ...ink('周', x + 20, top + 2, '#d6b184'), ...ink('认准', x + 3, top + 10, '#d6b184'), ...ink('chi66', x + 18, top + 10, '#4aa8ac'),
    ...sprite(x + 4, 10, ['........KKK', '.K.....KTTK', '.KK...KTTK.', '..KK.KTTK..', '..KKKTTK...', '.OOKKKK....', 'OO...KK....'], { K: '#5d6590', T: '#7fc0c4', O: '#8a6a68' }),
    ...sprite(x + 22, 11, ['..kkkkk.', '.kOOOOOk', 'kOOOOOOk', 'kOoOOOk.', 'kOOOOk..', '.kkkk...'], { k: '#54415a', O: '#80605a', o: '#c79c62' }),
  ]
  return [...out, ...brazier(x + 3, 51), ...brazier(x + 27, 51), ...brazier(x + 8, 36), ...brazier(x + 22, 36)]
}

/** 大殿：一整片拱起来的顶，肋条从屋脊往下散开像鱼骨；屋脊中间塌、两头翘，尖角像船头（19:28、26:01） */
function hall(x: number, w: number): Rect[] {
  const half = w / 2
  const [ridge, eave, flat] = [34, 51, 0.6]
  const out: Rect[] = [[x + 3, eave, w - 6, FLOOR - eave, '#1d2036']]
  /** 这一行从正中往一边有多宽：肩膀圆，越往下越直 */
  const reach = (y: number) => half * (flat + (1 - flat) * Math.sqrt(1 - (1 - (y - ridge) / (eave - ridge)) ** 2))
  /** 屋脊中间比两头低 */
  const top = (dx: number) => ridge + Math.round(3 * (1 - Math.min(1, (dx / (half * flat)) ** 2)))
  for (let y = ridge; y <= eave; y++) {
    const side = Math.round(reach(y))
    const ribs = new Set(Array.from({ length: 15 }, (_, i) => Math.round(((i - 7) / 7) * (side - 1))))
    for (let dx = -side; dx < side; dx++) {
      if (y < top(dx)) continue
      const color = y === top(dx) ? '#a59689' : ribs.has(dx) ? '#8a7f82' : (y - ridge) % 5 === 4 ? '#55506a' : '#34344c'
      out.push([x + half + dx, y, 1, 1, color])
    }
  }
  // 两边的檐口是一整根弯木头，从尖角一路弯到地上
  const beam = '#756a80'
  for (let y = ridge; y <= eave + 1; y++) {
    const side = Math.round(reach(Math.min(y, eave)))
    out.push([x + half - side, y, 2, 1, beam], [x + half + side - 2, y, 2, 1, beam])
  }
  out.push([x - 1, eave + 1, w + 2, 1, '#5d556e'], [x - 1, eave, 2, 1, beam], [x + w - 1, eave, 2, 1, beam])
  const prow = ['K..KK...', 'KK.K....', '.KKK....', '..KKK...', '...KKK..', '....KKK.', '....KKKK', '.....KKK', '.....KKK']
  out.push(...sprite(x + 2, 26, prow, { K: beam }), ...sprite(x + w - 10, 26, prow.map((row) => [...row].reverse().join('')), { K: beam }))
  for (let i = 0; i < 8; i++) out.push([x + 3 + Math.round((i * (w - 8)) / 7), eave + 2, 2, 4, OAK])
  for (let i = 1; i < 7; i += 2) out.push(pane(x + 6 + Math.round((i * (w - 8)) / 7), eave + 3, 2, 2))
  return out
}

/* 山上的三座雕像（2017.08.04，BV1Ax411p7Mf P4）：排法照 58:00、59:20 两处回头看的那一眼 */

/** K神：顶着光环、白翅膀张开的天使 */
const ANGEL = [
  '......HHHHH......', 'W....H.....H....W', 'WW....HHHHH....WW', '.WWW...BBB...WWW.', 'WwWWW..BSB..WWWwW', '.WWwWW.SSS.WWwWW.', '..WWWWWWWWWWWWW..', '.WwWWwWWWWWwWWwW.', '..W.WW.WYW.WW.W..', '....W..WWW..W....',
  '......WWwWW......', '......WwWWW......', '.....WWWWwWW.....', '....ggggggggg....', '....ggggggggg....', '...ggggggggggg...',
]
/** 小白：大脑袋的卡通牛，红项圈挂个黄铃铛，壮壮盖的 */
const COW = [
  '....KKKKKKKKK....', '..KKWWWWWWWWWKK..', 'KKWWWWWWWWWWWWWKK', 'KWWWWWWWWWWWWWWWK', '.KKWWWWWWWWWWWKK.', '..KWWKKWWWKKWWK..', '..KWWKKWKWKKWWK..', '..KPPWWKKKWWPPK..', '...KWWWWWWWWWK...',
  '....KKKRRRKKK....', '...KWKWYYYWKWK...', '...KWWWYYYWWWK...', '....KWWWWWWWK....', '....KWWKKKWWK....', '....KKK...KKK....',
]
/** 她自己：最大的一座。丸子头、粉上衣、黑短裤、青色的鞋，手里竖着一把钻石剑 */
const HERSELF = [
  '...................r.',
  '.......kk.........TTt',
  '......kKKK........TTt',
  '.....kKKKK........TTt',
  '.....kKKK.........TTt',
  '...kkKKKKKK.......TTt',
  '...kKKKKKKKK......TTt',
  '...kKKKKKKKK......TTt',
  '...kKSSSSSSK......TTt',
  '...KSSKSSKSS......TTt',
  'BB.sSSKSSKSS......TTt',
  'SS.sSSSSSSSS......TTt',
  'SS..SSSwwSSS......TTt',
  'SS..sSSwwSS....WW.TTt.',
  'SSS..PSSSSP....WWWTTWW',
  '.SSSPPPPPPPPSSSWWOOWW',
  '..sSPPPPPPPPSSS.wOO',
  '....pPPPPPPP...WWOOW',
  '.....pPPPPP.....WWW',
  '.....pPPPPP',
  '....pPPPPPPP',
  '...pPPPPPPPPP',
  '...pppppppppp',
  '...KKKKKKKKKK',
  '...KKKKKKKKKK',
  '...KKKKKKKKKK',
  '....sSS..sSS',
  '....sSS..sSS',
  '...CCCC.CCCC',
  '...cCCC.cCCC',
]
const STATUES = {
  W: '#cbd2e6', w: '#98a2c2', H: '#e2cf98', B: '#8a5f4c', S: '#cdb48e', s: '#a08a78', Y: '#dcb444', g: '#6d7490', K: '#13142a', k: '#4a4f80',
  P: '#cf7da6', p: '#a05b86', R: '#b8484c', r: '#b8484c', T: '#68c6cc', t: '#3c90a2', O: '#7a5648', C: '#58b4bc', c: '#3c8894',
}

/** 悬崖顶上那座深蓝的尖塔城堡，离得最远，只剩一个影子 */
const CASTLE = '#214873'
const spire = (x: number, y: number, w: number, bottom: number): Rect[] => [
  ...Array.from({ length: w }, (_, i): Rect => [x + Math.floor(i / 2), y + w * 2 - i * 2 - 2, w - Math.floor(i / 2) * 2, 2, CASTLE]).filter(([, , wide]) => wide > 0),
  [x, y + w * 2, w, bottom - y - w * 2, CASTLE],
]

/** 崖面：一条条竖着的石头，夹着几道红土，顶上盖着草，藤蔓往下挂 */
const cliff = (from: number, tops: readonly number[]): Rect[] => tops.flatMap((y, i): Rect[] => [
  [from + i * 3, y, 3, FLOOR - y, ['#3a4668', '#333e5e', '#404a6e'][(i * 2) % 3]],
  ...(i % 3 === 1 ? [[from + i * 3 + 1, y + 5, 1, Math.min(10, FLOOR - y - 5), '#5a4858'] as Rect] : []),
  [from + i * 3, y, 3, 2, '#33706a'], [from + i * 3 + (i % 3), y + 2, 1, 1 + ((i * 5) % 4), '#33706a'],
])

function mountain(x: number): Rect[] {
  const plaza = 51
  return [
    ...[[13, 11], [9, 18], [18, 16], [5, 23], [22, 22]].flatMap(([dx, y]) => spire(x + dx, y, 3, 38)), [x + 5, 29, 20, 9, CASTLE],
    pane(x + 14, 22, 1, 1), pane(x + 10, 27, 1, 1), pane(x + 19, 26, 1, 1),
    ...cliff(x - 3, [49, 43, 37, 34, 33, 32, 32, 31, 32, 32, 33, 35, 36, 36, 38, 40, 40, 40, 40, 40, 40, 40, 44, 48, 52]),
    // 牛背后立着一个白的 6
    ...sprite(x + 30, 29, ['WWWWW', 'WWWWW', 'WW...', 'WWWWW', 'WW.WW', 'WW.WW', 'WWWWW'], { W: '#aab2cc' }),
    // 三座雕像脚下的白地
    [x + 43, 40, 20, 1, '#a9b1ca'], [x + 44, 41, 18, 1, '#7f88a8'],
    [x + 3, plaza, 41, 2, '#a9b1ca'], [x + 3, plaza + 2, 41, 4, '#4d5472'], ...Array.from({ length: 10 }, (_, i): Rect => [x + 5 + i * 4, plaza + 2, 1, 4, '#3a4260']),
    ...sprite(x + 6, plaza - 16, ANGEL, STATUES), ...sprite(x + 24, plaza - 15, COW, STATUES), ...sprite(x + 41, 10, HERSELF, STATUES),
    ...tree(x + 66, 5, 50),
    torch(x + 4, plaza + 1), torch(x + 23, plaza + 1), torch(x + 43, plaza + 1), torch(x + 60, 47),
  ]
}

const year2017: readonly Rect[] = [
  ...farTrees(300, 7), ...farTrees(360, 6),
  ...water(301, 343),
  ...treehouse(357), ...cottage(345),
  ...divingBoard(322),
  ...twistedTower(375),
  ...mountain(467),
  ...hall(430, 44), ...gate(395),
  ...wheat(359, 375), ...wheat(462, 472),
]

/** 盖住的都去掉，一样颜色的拼成大块：页面上每种颜色只剩一条路径 */
function pack(rects: readonly Rect[]): Rect[] {
  const cells: (string | undefined)[] = Array.from({ length: W * H })
  for (const [x, y, w, h, color] of rects) for (let cy = Math.max(0, y); cy < Math.min(H, y + h); cy++) cells.fill(color, cy * W + Math.max(0, x), cy * W + Math.max(0, Math.min(W, x + w)))
  const byColor = new Map<string, Rect[]>()
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const color = cells[y * W + x]
    if (!color) continue
    let [w, h] = [1, 1]
    while (x + w < W && cells[y * W + x + w] === color) w++
    while (y + h < H && cells.slice((y + h) * W + x, (y + h) * W + x + w).every((one) => one === color)) h++
    for (let cy = y; cy < y + h; cy++) cells.fill(undefined, cy * W + x, cy * W + x + w)
    const same = byColor.get(color)
    if (same) same.push([x, y, w, h, color])
    else byColor.set(color, [[x, y, w, h, color]])
  }
  return [...byColor.values()].flat()
}

export const LAND: WalkArt = { w: W, h: H, rects: pack([...grass, ...year2015, ...year2016, ...year2017]) }
/** 亮着的窗、火把、火盆，从左往右排好，一盏盏单独点 */
export const LAND_LIGHTS: readonly { x: number; y: number; w: number; h: number; color: string; flicker: boolean }[] = lights.sort((a, b) => a.x - b.x)
