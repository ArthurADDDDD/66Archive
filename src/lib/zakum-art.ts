import type { Rect, WalkArt } from './walk-art'

/**
 * 时光机前头那场架：最近直播里他们三个刚一起打过扎昆，这里照着打扎昆的规矩来——先炸掉手，再打身子，身子有三管血。
 * 扎昆是《冒险岛》里的首领，这一只是自己一格一格画的像素同人：一根石头图腾，上下两张脸，红眼睛，头上几根尖角。
 */
type Grid = readonly string[]
const C: Record<string, string> = {
  // 石头：亮、中、暗、缝
  L: '#c9a57c', M: '#96704f', D: '#664a3f', X: '#46323a', K: '#1d1420',
  // 青苔、松针
  G: '#6fbf86', g: '#3f8a63',
  // 眼睛和手心里的火
  T: '#ff5a3c', t: '#b8322c', W: '#fff6e6',
  // 红绸、金
  R: '#d9403c', r: '#a12d3a', Y: '#ffc22e', y: '#c98d1e', O: '#ff8a3d',
  // 木头、铁
  B: '#c98d55', b: '#7a5230', S: '#dfe6f2', s: '#9aa6cc', n: '#4a5a96',
}

/** 一格一格的字画成矩形，横着相同的并在一起 */
function draw(rows: Grid, x = 0, y = 0, colors: Readonly<Record<string, string>> = C): Rect[] {
  const out: Rect[] = []
  rows.forEach((row, dy) => {
    for (let from = 0; from < row.length;) {
      let to = from + 1
      while (row[to] === row[from]) to++
      const color = colors[row[from]] ?? C[row[from]]
      if (color) out.push([x + from, y + dy, to - from, 1, color])
      from = to
    }
  })
  return out
}
const move = (rects: readonly Rect[], x: number, y: number): Rect[] => rects.map(([rx, ry, w, h, color]) => [rx + x, ry + y, w, h, color])
const art = (rows: Grid, colors?: Readonly<Record<string, string>>): WalkArt => ({ w: Math.max(...rows.map((row) => row.length)), h: rows.length, rects: draw(rows, 0, 0, colors) })
/** 一块石头：上沿亮，右边和底下暗 */
const stone = (x: number, y: number, w: number, h: number): Rect[] => [[x, y, w, h, C.M], [x + w - 1, y, 1, h, C.D], [x, y + h - 1, w, 1, C.D], [x, y, w - 1, 1, C.L]]

/** 挨打那一下：石头全白，暗面淡黄，黑的地方透出橙色 */
const flashed = (color: string) => (color === C.K || color === C.X ? C.O : color === C.D ? '#ffe3a3' : C.W)
export const flash = ({ w, h, rects, flicker }: WalkArt): WalkArt => ({ w, h, rects: [...rects, ...(flicker?.[0] ?? [])].map(([x, y, rw, rh, color]) => [x, y, rw, rh, flashed(color)]) })

// ── 身子 ──────────────────────────────────────────────────

const BODY_W = 44
const BODY_H = 54

/** 只画左半边，右半边照着翻过去。E 是上面那张脸的眼睛，F 是下面那张的，V 是嘴里 */
const HALF: Grid = [
  '....................LM',
  '....................LM',
  '...........L.......LMM',
  '...........LM......LMM',
  '....L......LMM....LMMM',
  '....LM.....LMMM..LMMMM',
  '....LMM....LMMMMLMMMMM',
  '.....LMM..LMMMMMMMMMMM',
  '.....LMMMLMMMMMMMMMRRR',
  '......LMMMMMMMMMMMRRYY',
  '......LMMMMMMMMMMMMRRY',
  '.....LLLLLLLLLLMMMMMRR',
  '.....LMMMMMMMMMLLMMMMM',
  '.....DKKKKMMMMMMMLLMMM',
  '.....DKEEKKKMMMMMMMMMM',
  '.....DKEEEEKKKMMMMMMMM',
  '.....DKKEEEEEEKMMMMMMM',
  '.....DMKKEEEEEKMMMMLMM',
  '.....DMMKKKKKKMMMMLLMM',
  '.....LMMMMMMMMMMMLMMMM',
  '.....LMMMMMMMMMMDKKMMM',
  '......LMMMMMMMMMMMMMMM',
  '......LMKKKKKKKKKKKKKK',
  '......LKKWWKWWKWWKWWKW',
  '......DKKWWKWWKWWKWWKW',
  '......DKKVVVVVVVVVVVVV',
  '......DMKKWKWWKWWKWWKW',
  '.......DMMMMMMMMMMMMMM',
  '........DDDDDDDDDDDDDD',
  '...LLLLLLLLLLLLLLLLLLL',
  '...LMMMMMMMMMMMMMMMMMM',
  '...DDDDDDDDDDDDDDDDDDD',
  '.....LMMKKKKMMMMMMMMMM',
  '.....LMKKFFKKKMMMMMMMM',
  '.....LMMKKFFFKMMMLLMMM',
  '.....DMMMKKKKMMMMLMMMM',
  '.....DMMMMMMMMMMDKMMMM',
  '.....DMMMKKKKKKKKKKKKK',
  '.....DMMKKWKKWWKKWWKKW',
  '.....DMMMKKKKKKKKKKKKK',
  '......DMMMMMMMMMMMMMMM',
  '......DDDDDDDDDDDDDDDD',
  '....LLLLLLLLLLLLLLLLLL',
  '....LMMMMMMMMMMMMMMMMM',
  '....DMMYYMMYYMMYYMMYYM',
  '....DDDDDDDDDDDDDDDDDD',
  '......LMMMDMMMMMDMMMMM',
  '......LMMMDMMMMMDMMMMM',
  '.....LMMMMDMMMMMDMMMMM',
  '.....LMMMDMMMMMMDMMMMM',
  '....LMMMMDMMMMMDMMMMMM',
  '...LMMMMDMMMMMMDMMMMMM',
  '..LMMMMDMMMMMMDMMMMMMM',
  '.DDDDDDDDDDDDDDDDDDDDD',
]
/** 光从左上来：翻过去以后最外面那一格是暗面 */
const TOTEM: Grid = HALF.map((row) => row + [...row].reverse().join('').replace(/L(?=\.*$)/, 'D'))
/** 三种脾气：眼睛、下面那张脸的眼睛、嘴里；每种两帧 */
const FIRES = [
  [{ E: C.T, F: C.X, V: C.K }, { E: C.t, F: C.X, V: C.K }],
  [{ E: C.T, F: C.Y, V: C.t }, { E: C.O, F: C.O, V: C.t }],
  [{ E: C.Y, F: C.Y, V: C.O }, { E: C.W, F: C.W, V: C.Y }],
] as const
/** 肩膀上的断口：手掉了就露出来 */
const socket = (x: number, y: number): Rect[] => [[x, y, 5, 5, C.X], [x + 1, y + 1, 3, 3, C.K]]
const SOCKETS = [[2, 20], [37, 20], [1, 30], [38, 30], [2, 41], [37, 41]] as const

/** 裂缝：一小段一小段的折线 */
const CRACKS: readonly Rect[] = [[29, 7, 1, 3, C.K], [28, 10, 1, 2, C.K], [30, 12, 1, 1, C.K], [13, 19, 1, 3, C.K], [12, 21, 1, 1, C.K], [33, 29, 1, 3, C.K], [32, 32, 1, 3, C.K], [31, 35, 1, 2, C.K], [14, 42, 1, 3, C.K], [15, 45, 1, 4, C.K], [16, 49, 1, 3, C.K]]
const MORE: readonly Rect[] = [[16, 6, 1, 3, C.K], [15, 9, 1, 2, C.K], [16, 11, 2, 1, C.K], [17, 12, 1, 2, C.K], [22, 11, 1, 3, C.K], [23, 14, 1, 4, C.K], [22, 18, 1, 3, C.K], [6, 29, 1, 3, C.K], [7, 32, 1, 4, C.K], [27, 29, 1, 3, C.K], [28, 40, 1, 5, C.K], [29, 45, 1, 5, C.K], [30, 50, 1, 3, C.K], [20, 29, 1, 3, C.K], [21, 32, 1, 3, C.K]]

/** 摊成一格一格，好敲掉一块、好歪过来；再按颜色并回矩形 */
type Cell = readonly [x: number, y: number, color: string]
function cells(rects: readonly Rect[]): Cell[] {
  const map = new Map<number, Cell>()
  for (const [x, y, w, h, color] of rects) for (let cy = y; cy < y + h; cy++) for (let cx = x; cx < x + w; cx++) map.set(cy * 100 + cx, [cx, cy, color])
  return [...map.values()]
}
function pack(all: readonly Cell[]): Rect[] {
  const out: [number, number, number, number, string][] = []
  for (const [x, y, color] of [...all].sort((a, b) => (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : a[1] - b[1] || a[0] - b[0]))) {
    const last = out[out.length - 1]
    if (last && last[4] === color && last[1] === y && last[0] + last[2] === x) last[2]++
    else out.push([x, y, 1, 1, color])
  }
  return out
}
const chip = (rects: readonly Rect[], gone: (x: number, y: number) => boolean) => pack(cells(rects).filter(([x, y]) => !gone(x, y)))

const glow = (stage: number, frame: 0 | 1) => draw(TOTEM.map((row) => row.replace(/[^EFV]/g, '.')), 0, 0, FIRES[stage][frame])
const face = (stage: number): WalkArt['flicker'] => [glow(stage, 0), glow(stage, 1)]
const holes: readonly Rect[] = SOCKETS.flatMap(([x, y]) => socket(x, y))
const TRUNK = draw(TOTEM.map((row) => row.replace(/[EFV]/g, 'K')))
const awake: WalkArt = { w: BODY_W, h: BODY_H, rects: [...holes, ...TRUNK], flicker: face(0) }
/** 右边两根角断了 */
const corner = (x: number, y: number) => y < 9 && x > 28 + ((y * 5) % 3)
/** 头顶塌了半边，右脸、腰、脚都缺了口 */
const ruin = (x: number, y: number) =>
  (y < 6 && x > 14) || (y < 12 && x > 20 + ((y * 7) % 4)) || (y > 18 && y < 28 && x > 35 - (y % 3)) || (y > 28 && y < 32 && x > 37 + (y % 2)) || (y > 41 && y < 46 && x > 36 - (y % 2)) || (y > 48 && x < 7 + (y % 2))
const broken = chip([...holes, ...TRUNK], ruin)
const solid = new Set(cells(broken).map(([x, y]) => y * 100 + x))
const kept = (rects: readonly Rect[]) => chip(rects, (x, y) => !solid.has(y * 100 + x))
const heat = (color: string) => kept([...CRACKS, ...MORE].map(([x, y, w, h]): Rect => [x, y, w, h, color]))
/** 头顶破了，火从里头窜出来 */
const BLAZE: readonly Grid[] = [
  ['.....R......', '.....RR.....', '..R..ROR....', '..RR.ROOR..R', '.RORROOOR.RR', '.ROOROYORRRO', 'RROYOOYYOROR', 'ROOYYYYYOOOR', 'ROYYWYYYYYOR', '.OYWWWYWYYO.', '.OYWWWWWWYO.'],
  ['.......R....', '..R...RR....', '.RR...ROR...', '.ROR.RROR...', '.ROR.ROOR.R.', 'RROORROYORRR', 'ROOYOOYYOROR', 'ROYYYOYYYOOR', 'ROYYYYYWYYOR', '.OYWYWWWYYO.', '.OYWWWWWWYO.'],
]

/** 倒下了：上面那张脸歪着扣在碎石堆上，眼睛闭成两道缝 */
const fallen = pack(cells(draw(TOTEM.slice(4, 28).map((row, y) => row.replace(/[EFV]/g, 'K').replace(/K/g, (cell) => (y > 8 && y < 15 && y !== 12 ? 'M' : cell)))))
  .filter(([x, y]) => !(y < 6 && x > 26) && Math.abs(x - 30 - ((y * 5) % 3)) > 0)
  .map(([x, y, color]): Cell => [x, y + 26 + Math.round((x - 16) * 0.24), color])
  .filter(([, y]) => y < 54))
const heap: readonly Rect[] = [
  ...stone(1, 47, 8, 7), ...stone(35, 45, 8, 9), ...stone(30, 41, 6, 6),
  ...fallen,
  ...stone(3, 51, 9, 3), ...stone(10, 50, 6, 4), ...stone(22, 51, 8, 3), ...stone(33, 50, 6, 4), ...stone(16, 52, 7, 2),
]

/** 主体的四个样子，脚底对齐：刚醒、恼了、快塌了、倒下 */
export const ZAKUM_BODY: readonly WalkArt[] = [
  awake,
  { w: BODY_W, h: BODY_H, rects: chip([...holes, ...TRUNK, ...CRACKS], corner), flicker: face(1) },
  {
    w: BODY_W, h: BODY_H,
    rects: broken,
    flicker: [[...heat(C.O), ...draw(BLAZE[0], 22, 1), ...kept(glow(2, 0))], [...heat(C.T), ...draw(BLAZE[1], 22, 1), ...kept(glow(2, 1))]],
  },
  { w: BODY_W, h: BODY_H, rects: heap },
]
/** 后两个阶段缺了角，挨打时用 `flash(ZAKUM_BODY[阶段])`，轮廓才对得上 */
export const ZAKUM_HURT: WalkArt = flash(awake)

// ── 六只手 ────────────────────────────────────────────────

const HANDS = {
  /** 张开，掌心朝外 */
  open: ['...LL.LL....', '...MM.MM.LL.', 'LL.MM.MM.MM.', 'MM.MM.MM.MM.', 'MM.MM.MM.MM.', 'MMMMMMMMMMM.', '.MMMMTTMMMMD', '..MMMTTMMMD.', '..DMMMMMMD..', '...DDDDDD...'],
  /** 往前一指 */
  point: ['......LLLLL.', 'LLLLLLMMMMMM', 'MMMMMMMTTMMM', 'DDDDDMMTTMMM', '....MMMMMMMM', '....DMDMDMDD', '.....DDDDDD.'],
  /** 往下抓 */
  claw: ['..LLLLLLL..', '.MMMMMMMMM.', 'MMMMTTMMMMM', 'MMMMTTMMMMD', 'MM.MMM.MM.D', 'MM.MM.MM.MD', 'DD.MM.MM.MD', '...DD.DD.D.'],
  /** 平摊着，托一团火 */
  bowl: ['LL.......LL', 'MML.....LMM', 'MMMMMMMMMMD', '.MMMMTTMMD.', '..DMMTTMD..', '...DDDDD...'],
  /** 竖两根指头 */
  two: ['..LL...LL..', '..MM...MM..', '..MMM.MMM..', '...MM.MM...', '...MMMMM...', '.LLMMMMMLL.', 'MMMMMMMMMMD', 'MMDMTTMDMMD', '.MMMTTMMMD.', '..DDDDDDD..'],
  /** 攥紧的拳头 */
  fist: ['.LLLLLLLL..', 'MMDMMDMMDMM', 'MMDMMDMMDMM', 'MMDMMDMMDMD', 'DMMMTTMMMMD', '.MMMTTMMDD.', '..DDDDDDD..'],
} satisfies Record<string, Grid>

type Arm = { art: WalkArt; hurt: WalkArt; x: number; y: number; hit: { x: number; y: number } }
/** `links` 从肩膀数起，一块一块石头连到手腕；坐标都从身子左上角算，最后裁成一张 */
function arm(links: readonly (readonly [number, number, number, number])[], hand: keyof typeof HANDS, hx: number, hy: number, cuff: Rect, fire?: readonly [readonly Rect[], readonly Rect[]]): Arm {
  const rects: Rect[] = [...links.flatMap(([x, y, w, h]) => stone(x, y, w, h)), ...draw(HANDS[hand], hx, hy), cuff]
  const all = [...rects, ...(fire?.flat() ?? [])]
  const [x, y] = [Math.min(...all.map((r) => r[0])), Math.min(...all.map((r) => r[1]))]
  const shape: WalkArt = {
    w: Math.max(...all.map((r) => r[0] + r[2])) - x,
    h: Math.max(...all.map((r) => r[1] + r[3])) - y,
    rects: move(rects, -x, -y),
    ...(fire ? { flicker: [move(fire[0], -x, -y), move(fire[1], -x, -y)] as const } : {}),
  }
  const row = HANDS[hand].findIndex((line) => line.includes('TT'))
  return { art: shape, hurt: flash(shape), x, y, hit: { x: hx + HANDS[hand][row].indexOf('TT') + 1, y: hy + row + 1 } }
}

/** 左三只、右三只，从上到下；画在身子前面，盖住肩膀上的断口 */
export const ZAKUM_ARMS: readonly Arm[] = [
  arm([[1, 19, 7, 7], [-5, 18, 6, 6], [-10, 14, 6, 6]], 'open', -15, 3, [-10, 13, 6, 1, C.Y]),
  arm([[0, 29, 7, 7], [-6, 30, 6, 5]], 'point', -19, 28, [-8, 29, 2, 7, C.Y]),
  arm([[2, 40, 7, 7], [-4, 39, 6, 6], [-10, 39, 6, 5]], 'claw', -15, 44, [-10, 43, 6, 1, C.Y]),
  arm([[36, 19, 7, 7], [43, 19, 6, 6], [49, 16, 6, 6]], 'bowl', 47, 9, [49, 15, 6, 1, C.Y], [
    [[51, 3, 2, 1, C.R], [50, 4, 4, 2, C.T], [49, 6, 6, 4, C.O], [51, 7, 2, 3, C.Y]],
    [[52, 2, 1, 2, C.R], [50, 4, 4, 2, C.O], [49, 6, 6, 4, C.T], [51, 6, 2, 4, C.Y]],
  ]),
  arm([[37, 29, 7, 7], [44, 30, 7, 6], [51, 28, 6, 6]], 'two', 50, 18, [51, 27, 6, 1, C.Y]),
  arm([[35, 40, 7, 7], [42, 41, 6, 6], [48, 42, 4, 5]], 'fist', 53, 41, [51, 41, 2, 7, C.Y]),
]

/** 手被炸掉时飞出来的碎石 */
export const RUBBLE: readonly WalkArt[] = [
  art(['.LLM..', 'LMMMM.', 'MMMMMD', '.MMDD.', '..DD..']),
  art(['LLM.', 'MMMD', 'DMDD', '.DD.']),
  art(['.LL', 'MMD', 'DD.']),
  art(['LLLM.', 'MMMMD', '.DDD.']),
]

/** 脚下的石台：两级台阶，刻着一排火纹 */
export const ALTAR: WalkArt = {
  w: 70, h: 6,
  rects: [
    [5, 0, 60, 3, '#6a6488'], [5, 0, 60, 1, '#9a90b4'], [5, 2, 60, 1, '#4a4568'],
    [0, 3, 70, 3, '#5b567a'], [0, 3, 70, 1, '#857ca2'], [0, 5, 70, 1, '#3d3959'],
    ...Array.from({ length: 11 }, (_, i): Rect => [4 + i * 6, 4, 2, 1, i % 2 ? C.t : '#3d3959']),
      ],
}

// ── 爆出来的头盔 ──────────────────────────────────────────

/**
 * 扎昆头盔（1002357），照着游戏里戴在头上的样子画：石头眉骨扣在额头上，中间一枚金纹，两只圆石眼，一排石牙底下露出戴的人的脸，
 * 脑后立着一圈金环，两边是石手，手腕套着金箍。掉在地上的是装备图标的样子：嘴里黑洞洞的，合着下巴。
 * 戴上以后身后那几个圈见 zakum-aura。
 */
const carved = (rows: readonly string[]): WalkArt => ({ w: rows[0].length, h: rows.length, rects: rows.flatMap((row, y) => [...row].flatMap((key, x) => (key === '.' ? [] : [[x, y, 1, 1, STONE[key]] as Rect]))) })
const STONE: Record<string, string> = { g: '#ffe04a', G: '#f59c14', r: '#b8480c', W: '#dcc7a4', M: '#b48e6c', D: '#76502f', e: '#a98c80', E: '#2a1d1a', K: '#17110f' }
export const HELMET: WalkArt = carved([
  '.......gggggg.......',
  '.....gggGGGGgg......',
  '....ggGrrrrrGGg.....',
  '....gGKWWWWWDrGg....',
  '..K.KKWWWWMMMDKG.KK.',
  '.KWKKWWWMggMMMMDKWMK',
  'KWMKWWWMgGGgMMMMDKMK',
  'KWKKWWMMMggMMMMMDWMK',
  '.KWKWeeWMMMMWeeDDKMK',
  '.KGKeEEeMMMMeEEeDGK.',
  '..KKDeeDMMMMDeeDDGK.',
  '...KKKWKWKKWKWKKKK..',
  '...KWK........KMK...',
  '...KWK........KMK...',
  '....KWK......KMK....',
  '.....KK......KK.....',
])
export const HELMET_SMALL: WalkArt = carved([
  '....gggggg....',
  '...gGrrrrGg...',
  '.KKWWWMMMDKK..',
  'KWKWWgGMMMDKMK',
  'KWKWWGgMMMDKMK',
  '.KKeEWMMeEDKK.',
  '..KKWKWWKWKGK.',
  '..KW......MK..',
  '...K......K...',
])
/** 掉在地上、没人戴的时候 */
const empty = (art: WalkArt, hole: readonly [x: number, y: number, w: number, h: number], jaw: readonly Rect[]): WalkArt => ({ ...art, rects: [[hole[0], hole[1], hole[2], hole[3], '#3b2415'], [hole[0], hole[1] + hole[3] - 2, hole[2], 2, '#5b3a20'], ...art.rects, ...jaw] })
export const HELMET_DROP = empty(HELMET, [6, 11, 8, 4], [[5, 14, 4, 2, STONE.K], [11, 14, 4, 2, STONE.K], [6, 14, 2, 1, STONE.W], [12, 14, 2, 1, STONE.M]])
export const HELMET_SMALL_DROP = empty(HELMET_SMALL, [4, 6, 6, 3], [[4, 8, 2, 1, STONE.W], [8, 8, 2, 1, STONE.M]])
/** 扣上去时，帽子左上角相对小人（带描边的那张）左上角的位置 */
export const HELMET_FIT: Record<'nvliu' | 'paopao' | 'zhuang' | 'duoduo', { x: number; y: number }> = {
  nvliu: { x: -3, y: -6 },
  paopao: { x: -3, y: -6 },
  zhuang: { x: -3, y: -6 },
  duoduo: { x: -2, y: -4 },
}
// ── 武器 ──────────────────────────────────────────────────

const BOW_ROWS: Grid = ['YYB...', 's.BB..', 's..BB.', 's...B.', 's...bB', 's....B', 's....R', 's....R', 's....B', 's...bB', 's...B.', 's..BB.', 's.BB..', 'YYB...']
const CLAW_ROWS: Grid = ['RR.SS', 'RYRnS', 'RYRSS', 'RR.nS']
const STAR_ROWS: readonly Grid[] = [['..S..', '..s..', 'SsYsS', '..s..', '..S..'], ['S...S', '.s.s.', '..Y..', '.s.s.', 'S...S']]
export const BOW: WalkArt = art(BOW_ROWS)
/** 拳套：红皮子、铜扣，指节上伸出两片刀 */
export const CLAW: WalkArt = art(CLAW_ROWS)
export const ARROW: WalkArt = art(['RR.....S.', 'WWBBBBBSS', 'RR.....S.'])
/** 飞镖：两张轮着放就转起来 */
export const STAR: readonly WalkArt[] = STAR_ROWS.map((rows) => art(rows))

/** 路边的木架：两根柱子，两道横梁，几个挂钩 */
const FRAME: readonly Rect[] = [
  [2, 0, 2, 18, C.B], [3, 0, 1, 18, C.b], [30, 0, 2, 18, C.B], [31, 0, 1, 18, C.b],
  [0, 2, 34, 2, C.B], [0, 3, 34, 1, C.b], [4, 13, 26, 1, C.B], [4, 14, 26, 1, C.b],
  [0, 17, 6, 1, C.b], [28, 17, 6, 1, C.b],
  ...[8, 15, 23].map((x): Rect => [x, 3, 1, 2, C.Y]),
]
export const RACK_EMPTY: WalkArt = { w: 34, h: 18, rects: FRAME }
export const RACK: WalkArt = {
  w: 34, h: 18,
  rects: [
    ...FRAME, ...draw(BOW_ROWS, 6, 3), ...draw(CLAW_ROWS, 14, 5), ...draw(CLAW_ROWS, 21, 5),
    // 搁在下横梁上的一叠飞镖
    ...[12, 18, 24].flatMap((x) => draw(STAR_ROWS[0], x, 9)),
  ],
}

// ── 远征队 ────────────────────────────────────────────────

/**
 * 一群小不点，只有主角一半高，全朝右。每张 16×12，脚踩最底下一行，人站在第 2～8 格。
 * 字母：H 头发或帽子，h 帽子上的花样，A 衣服，a 衣服的暗面，P 裤脚，F 脸
 */
type Look = { H: string; h: string; A: string; a: string; P: string; F?: string }
const [FACE, INK] = ['#ffdcc4', '#241d33']
const CREW_W = 16
const HAIR: Grid = ['..HHHH.', '.HHHHHH', '.HHFFFF', '.HFFEFE', '..FFFF.']
const TORSO: Grid = ['.AAAAA.', '.aAAAAF', '.aAAAA.', '..P..P.']
const REACH: Grid = ['.AAAAAF', '.aAAAA.', '.aAAAA.', '.P...P.']
const crew = (look: Look, hat: readonly Rect[], stand: readonly Rect[], act: readonly Rect[], head: Grid = HAIR): readonly WalkArt[] =>
  [stand, act].map((gear, i) => ({
    w: CREW_W, h: 12,
    rects: [...draw([...head, ...(i ? REACH : TORSO)], 2 + i, 3, { F: FACE, E: INK, ...look }), ...move(hat, i, 0), ...gear],
  }))
/** 短刀握在后手，前手一把钱撒出去 */
const thief = (scarf: string, tail: string, cloth: string): readonly WalkArt[] => crew(
  { H: scarf, h: tail, A: cloth, a: INK, P: '#8a6a4a' },
  [[3, 5, 6, 1, tail], [1, 5, 2, 1, scarf], [0, 6, 2, 1, scarf]],
  [[9, 7, 1, 2, C.S], [10, 6, 1, 2, C.S], [8, 9, 1, 1, C.Y]],
  [[1, 9, 2, 1, C.S], [0, 10, 2, 1, C.S], [11, 6, 2, 2, C.Y], [13, 3, 2, 2, C.Y], [14, 8, 2, 2, C.Y], [12, 9, 1, 1, C.O], [11, 4, 1, 1, C.O]],
)
export const PARTY: readonly { id: string; art: readonly WalkArt[] }[] = [
  // 龙骑士：深紫的甲，盔上两只角，一杆长枪
  { id: 'dk', art: crew({ H: '#6b5aa8', h: C.Y, A: '#54479a', a: '#3a3170', P: '#8f7ad6' }, [[2, 1, 1, 3, C.W], [8, 1, 1, 3, C.W], [4, 3, 3, 1, '#8f7ad6']], [[10, 2, 1, 10, C.B], [10, 0, 1, 2, C.S], [9, 2, 3, 1, C.R]], [[4, 8, 9, 1, C.B], [13, 7, 1, 3, C.R], [14, 8, 2, 1, C.S]]) },
  // 牧师：米白的袍子，金边高帽，出招时把杖举起来
  { id: 'priest', art: crew({ H: '#f3ead8', h: C.Y, A: '#f3ead8', a: '#cdbfa6', P: '#cdbfa6' }, [[4, 1, 4, 2, '#f3ead8'], [5, 0, 2, 1, '#f3ead8'], [5, 1, 2, 1, C.Y], [3, 4, 6, 1, C.Y]], [[10, 4, 1, 8, C.B], [9, 2, 3, 2, C.G], [10, 1, 1, 1, C.G]], [[11, 3, 1, 6, C.B], [9, 1, 5, 2, C.G], [11, 0, 1, 4, '#d6ffe0'], [8, 0, 1, 1, C.G], [14, 3, 1, 1, C.G]]) },
  { id: 'cb1', art: thief('#d9403c', '#a12d3a', '#4a4460') },
  { id: 'cb2', art: thief('#2fa39a', '#1f6f6b', '#6b4a58') },
  { id: 'cb3', art: thief('#e08a3a', '#a9602a', '#3f5a78') },
  // 战士：金头发、银甲、一把比人还高的剑
  { id: 'hero', art: crew({ H: '#e8c14f', h: C.W, A: '#c3cbe6', a: '#8f9bc8', P: '#3f6fc4' }, [[2, 8, 2, 3, '#3f6fc4']], [[9, 1, 2, 7, C.S], [10, 1, 1, 7, C.s], [8, 8, 4, 1, C.Y], [9, 9, 1, 2, C.b]], [[10, 7, 1, 3, C.Y], [11, 7, 5, 2, C.S], [11, 8, 4, 1, C.s], [12, 4, 2, 1, C.W], [14, 5, 1, 1, C.W]]) },
  // 法师：蓝尖帽
  { id: 'mage', art: crew({ H: '#a5683a', h: C.T, A: '#3f7fd6', a: '#2c5aa6', P: '#2c5aa6' }, [[1, 4, 9, 1, '#2c5aa6'], [3, 2, 5, 2, '#3f7fd6'], [3, 1, 3, 1, '#3f7fd6'], [2, 0, 2, 1, '#3f7fd6'], [3, 3, 5, 1, C.Y]], [[10, 5, 1, 7, C.b], [10, 4, 1, 1, C.O]], [[10, 7, 2, 1, C.b], [12, 5, 3, 4, C.O], [13, 4, 1, 6, C.O], [11, 6, 5, 2, C.O], [13, 6, 1, 2, '#ffe3a3']]) },
  // 弓手：绿兜帽，插一根羽毛
  { id: 'bow', art: crew({ H: '#4f9a56', h: C.W, A: '#6fbf86', a: '#3a7544', P: '#7a5230' }, [[3, 1, 1, 2, C.W], [2, 0, 1, 2, C.W]], [[10, 5, 1, 1, C.B], [11, 6, 1, 4, C.B], [10, 10, 1, 1, C.B], [9, 5, 1, 6, C.S]], [[10, 4, 1, 1, C.B], [11, 5, 1, 5, C.B], [10, 10, 1, 1, C.B], [9, 7, 5, 1, C.W], [14, 7, 1, 1, C.S], [9, 6, 1, 1, C.S], [9, 8, 1, 1, C.S]]) },
  // 标飞：灰蓝的面罩，只露眼睛
  { id: 'sin', art: crew({ H: '#7f8fb8', h: C.R, A: '#5a6a96', a: '#3b4668', P: '#aab6d8' }, [[4, 7, 4, 1, '#7f8fb8'], [2, 8, 5, 1, C.R], [1, 9, 1, 2, C.R]], [[9, 8, 2, 2, C.Y], [11, 8, 1, 1, C.S]], [[10, 7, 1, 2, C.Y], [12, 5, 3, 1, C.S], [13, 4, 1, 3, C.S], [13, 9, 3, 1, C.S], [14, 8, 1, 3, C.S]]) },
  // 海盗：橙红头发、宽边帽，一双大拳头
  { id: 'bucc', art: crew({ H: '#d9622f', h: C.W, A: '#fff6e6', a: '#c23a5a', P: '#7a5230' }, [[2, 3, 8, 1, '#6d4426'], [3, 1, 6, 2, '#8a5a33'], [5, 1, 2, 1, C.W], [2, 9, 6, 1, '#c23a5a']], [[8, 8, 3, 3, C.R], [8, 8, 3, 1, '#ff8a7a']], [[11, 7, 4, 4, C.R], [11, 7, 4, 1, '#ff8a7a'], [9, 8, 2, 2, C.W], [15, 5, 1, 1, C.W], [15, 11, 1, 1, C.W]]) },
]

// ── 钱、爆炸、药 ──────────────────────────────────────────

export const COINS: readonly WalkArt[] = [art(['.YY.', 'YWYy', 'YYyy', '.yy.']), art(['.YY.', '.WY.', '.Yy.', '.yy.']), art(['.Y..', '.Y..', '.y..', '.y..'])]
/** 一小袋钱：扎着红绳 */
export const BAG: WalkArt = art(['.B.B.', '.RRR.', 'BBBBb', 'BBYBb', '.bbb.'])

/** 金钱炸弹：亮起来、炸开、金币四散、剩一团烟 */
const SMOKE = { L: '#c9c4d6', M: '#9a94b0' }
export const BOOM: readonly WalkArt[] = [
  art(['..............', '..............', '......Y.......', '..Y...Y...Y...', '...Y.YYY.Y....', '....YWWWY.....', '...YWWWWWY....', '.YYYWWWWWYYY..', '...YWWWWWY....', '....YWWWY.....', '...Y.YYY.Y....', '..Y...Y...Y...', '......Y.......', '..............']),
  art(['......O.......', '.O...OOO...O..', '..OO.OYO.OO...', '..OYOYYYOYO...', '...OYYWYYO....', '.OOYYWWWYYOO..', 'OOYYWWWWWYYOO.', '.OOYYWWWYYOO..', '...OYYWYYO....', '..OYOYYYOYO...', '..OO.OYO.OO...', '.O...OOO...O..', '......O.......', '..............']),
  art(['.YY........YY.', 'YWYy..OO..YWYy', 'YYyy.O..O.YYyy', '.yy.........yy', '...O.....O....', '..O..rO...O...', 'YY...Or..r..YY', 'Wy..r..O....Wy', '..O...r...O...', '...O.....O....', '.YY...O....YY.', 'YWYy.O..O.YWYy', 'YYyy..OO..YYyy', '.yy........yy.']),
  art(['..............', '...LL.........', '..LLLL...LL...', '..LLLM..LLLL..', '...MM...LLLM..', '.........MM...', '.LL....L......', 'LLLL..LLL.....', 'LLLM..LLM..LL.', '.MM....M..LLLM', '....LL.....MM.', '...LLLL.......', '...MMMM.......', '..............'], SMOKE),
]

/** 群疗：绕一圈的小绿十字 */
export const HEAL: WalkArt = art(['....G..g.', '...GGG...', '.G..G..G.', 'GGG...GGG', '.G..G..G.', '...GGG...', '.g..G....'])
/** 掉在地上的药：红的、蓝的 */
export const POTION: readonly WalkArt[] = [['#e8505b', '#ff9aa0'], ['#3f8fe0', '#9fd0ff']].map(([full, shine]) => art(['.BB.', '.SS.', 'SqpS', 'pppp', '.pp.'], { p: full, q: shine }))
