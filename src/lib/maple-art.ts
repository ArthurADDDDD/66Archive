import type { Rect, WalkArt } from './walk-art'

/**
 * 冒险岛最后那一段（2026.08～12）的画：各种职业的水友、五面家族旗、联盟拱门、天空之城和它的云、雪地里的松树、扎昆门口的碑。
 * 全是照着样子自己画的，不取游戏素材。五个家族、联盟的名字和先后是维护者给的（2026.12.25）；录像里 12-20 那场（BV1QxUxzcEiy P1 4:26）
 * 她也喊过「石全石美」「壮言壮语」。别的玩家的名字不写。
 */

const OUTLINE = '#fff6e6'
const INK = '#241d33'
type Cells = readonly string[]
/** 字符画转矩形；`rim` 是外面描一圈奶白 */
function toArt(cells: Cells, colors: Readonly<Record<string, string>>, rim = false): WalkArt {
  const pad = rim ? 1 : 0
  const [w, h] = [Math.max(...cells.map((row) => row.length)), cells.length]
  const on = (x: number, y: number) => (cells[y]?.[x] ?? '.') !== '.'
  const rects: Rect[] = []
  const run = (y: number, colorAt: (x: number) => string | null) => {
    for (let x = -pad; x < w + pad;) {
      const color = colorAt(x)
      let to = x + 1
      while (to < w + pad && colorAt(to) === color) to += 1
      if (color) rects.push([x + pad, y + pad, to - x, 1, color])
      x = to
    }
  }
  if (rim) for (let y = -1; y <= h; y += 1) run(y, (x) => (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) ? OUTLINE : null))
  for (let y = 0; y < h; y += 1) run(y, (x) => colors[cells[y]?.[x] ?? '.'] ?? null)
  return { w: w + pad * 2, h: h + pad * 2, rects }
}

/** 冒险岛的小人头大身子小。`h` 头发，`c` 衣服，`p` 裤子，`w` 手上的家伙，`t` 帽子 */
const HEADS: Readonly<Record<string, Cells>> = {
  // 战士：带角的头盔
  warrior: ['..t......t..', '..tttttttt..', '.tttttttttt.', '.tTTTTTTTTt.'],
  // 法师：尖帽子
  mage: ['.....tt.....', '....tttt....', '...tttttt...', '.TTTTTTTTTT.'],
  // 弓箭手：插根羽毛
  archer: ['........y...', '...ttttyt...', '..tttttttt..', '.hhhhhhhhhh.'],
  // 飞侠：头巾
  thief: ['............', '...tttttt...', '..tttttttt..', '.tTTTTTTTTtt'],
  // 没戴帽子
  plain: ['............', '...hhhhhh...', '..hhhhhhhh..', '.hhhhhhhhhh.'],
}
const FACE: Cells = ['.hhshhshshh.', '.hssesseshh.', '.hssesseshh.', '..ssssssss..']
const BODY: readonly [Cells, Cells] = [
  ['...cccccc...', '..sccccccs..', '..sCccccCs..', '...pppppp...', '...pp..pp...', '...kk..kk...'],
  ['...cccccc...', '..sccccccs..', '..sCccccCs..', '...pppppp...', '..ppp..pp...', '..kk....kk..'],
]
export type Job = keyof typeof HEADS
export type Look = { job: Job; hair: string; hat: string; brim: string; coat: string; trim: string }
/** 站着、走着各一张，12 格宽 */
export const playerArt = (look: Look): readonly [WalkArt, WalkArt] => {
  const colors = { h: look.hair, t: look.hat, T: look.brim, c: look.coat, C: look.trim, p: '#3a4a86', k: INK, s: '#ffdcc4', e: INK, y: '#ffcf4d' }
  return [toArt([...HEADS[look.job], ...FACE, ...BODY[0]], colors, true), toArt([...HEADS[look.job], ...FACE, ...BODY[1]], colors, true)]
}
const HAIRS = ['#5a3a2e', '#e8c25a', '#c9d3ea', '#d9607f', '#4aa3c7', '#6ccf8a', '#241d33', '#b79bf0']
const HATS = [['#c94a4f', '#8a2f36'], ['#5d86ff', '#2f4fae'], ['#43a066', '#2a6b45'], ['#6a5a8a', '#3a2f55'], ['#d99f26', '#8a5f14'], ['#8d95a8', '#5a6278']] as const
const COATS = [['#c94a4f', '#fff6e6'], ['#3f8fc4', '#ffcf4d'], ['#43a066', '#fff6e6'], ['#6a5a8a', '#ff8fb0'], ['#fff6e6', '#c94a4f'], ['#d99f26', '#7a5230'], ['#ff8fb0', '#fff6e6']] as const
const JOBS: readonly Job[] = ['warrior', 'mage', 'archer', 'thief', 'plain']
/** 第几个水友长什么样：写死的，谁来看都一样 */
export const lookOf = (i: number): Look => {
  const [hat, brim] = HATS[(i * 5 + 2) % HATS.length]
  const [coat, trim] = COATS[(i * 3 + 1) % COATS.length]
  return { job: JOBS[(i * 2 + Math.floor(i / 5)) % JOBS.length], hair: HAIRS[(i * 3) % HAIRS.length], hat, brim, coat, trim }
}

/** 雪人装：铁桶扣在头上，红鼻子，红手套，扛把扫帚。第二张是蹦起来、手举高。照维护者给的合影截图：打完扎昆大家都换上了这一身 */
const SNOWMAN: readonly [Cells, Cells] = [
  ['....bbbbb.....', '....bbbbb.....', '...BBBBBBB..n.', '..wwwwwwww..n.', '.wwhhhhhhww.n.', '.wwsessesww.n.', '.wwsessesww.n.', '.wwssrrssww.n.', '..wwwwwwww.rn.', '.rwwwkwwwwwr..', 'rrwwwwwwwww.n.', '..wwwkwwwww.n.', '..wwwwwwwww.o.', '...wwwwwww.ooo'],
  ['....bbbbb...n.', '....bbbbb...n.', '...BBBBBBB..n.', '.rwwwwwwww.rn.', 'rwwhhhhhhwwrn.', '.wwsessesww.n.', '.wwsessesww.n.', '.wwssrrssww.o.', '..wwwwwwww.ooo', '..wwwkwwwww...', '..wwwwwwwww...', '..wwwkwwwww...', '..wwwwwwwww...', '...wwwwwww....'],
]
export const snowmanArt = (hair: string): readonly [WalkArt, WalkArt] => {
  const colors = { b: '#8d95a8', B: '#5a6278', w: '#ffffff', h: hair, s: '#ffdcc4', e: INK, r: '#e0483e', k: INK, n: '#8a5a34', o: '#d99f26' }
  return [toArt(SNOWMAN[0], colors), toArt(SNOWMAN[1], colors)]
}

/** 五个家族：旗子一面一种颜色。名字维护者给的，录像里 12-20 那场也喊过其中两个 */
export const CLANS = [
  { id: 'shiquan', text: 'home-walk-clan-1', color: '#c94a4f', dark: '#8a2f36' },
  { id: 'hequ', text: 'home-walk-clan-2', color: '#d99f26', dark: '#8a5f14' },
  { id: 'shihua', text: 'home-walk-clan-3', color: '#43a066', dark: '#2a6b45' },
  { id: 'zhuangyan', text: 'home-walk-clan-4', color: '#3f8fc4', dark: '#22587f' },
  { id: 'duocai', text: 'home-walk-clan-5', color: '#d9607f', dark: '#8f3550' },
] as const

/** 一面竖着的长旗，22×44：`up` 0 卷着、1 升到一半、2 升到顶 */
const flag = (color: string, dark: string, up: 0 | 1 | 2): WalkArt => {
  const top = [30, 14, 3][up]
  const long = [5, 18, 29][up]
  return {
    w: 22, h: 44,
    rects: [
      [2, 1, 2, 43, '#8a5a34'], [2, 1, 1, 43, '#a9713f'], [1, 0, 4, 2, '#ffcf4d'], [0, 42, 6, 2, '#5a6278'],
      [4, top, 13, 1, '#a9713f'],
      [5, top + 1, 11, long, color], [5, top + 1, 1, long, dark], [15, top + 1, 1, long, dark],
      ...(up === 0 ? [[5, top + 3, 11, 1, dark] as Rect] : [[5, top + long + 1, 4, 2, color], [12, top + long + 1, 4, 2, color], [5, top + long + 3, 2, 1, color], [14, top + long + 3, 2, 1, color]] as Rect[]),
    ],
  }
}
export const clanFlags = (i: number): readonly WalkArt[] => { const { color, dark } = CLANS[i]; return [flag(color, dark, 0), flag(color, dark, 1), flag(color, dark, 2)] }

/** 联盟的拱门，64×46：五面小旗挂在梁上，合起来就亮 */
const arch = (lit: boolean): WalkArt => ({
  w: 64, h: 46,
  rects: [
    [2, 12, 7, 34, '#7a5230'], [2, 12, 2, 34, '#a9713f'], [55, 12, 7, 34, '#7a5230'], [55, 12, 2, 34, '#a9713f'], [0, 44, 11, 2, '#5a6278'], [53, 44, 11, 2, '#5a6278'],
    [0, 0, 64, 14, lit ? '#8a5f14' : '#3a2f55'], [1, 1, 62, 12, lit ? '#ffcf4d' : '#5a4f78'], [3, 3, 58, 8, lit ? '#3a2412' : '#2a2344'],
    ...CLANS.flatMap(({ color, dark }, i): Rect[] => [[12 + i * 8, 14, 7, 6, lit ? color : dark], [12 + i * 8, 20, 2, 2, lit ? color : dark], [17 + i * 8, 20, 2, 2, lit ? color : dark], [12 + i * 8, 14, 7, 1, '#fff6e6']]),
    [4, 8, 3, 3, lit ? '#fff6e6' : '#5a4f78'], [57, 8, 3, 3, lit ? '#fff6e6' : '#5a4f78'],
  ],
})
export const ALLIANCE: readonly WalkArt[] = [arch(false), arch(true)]

/** 建家族那天的告示板：一张羊皮纸，画着五格旗子。这一站的主角 */
export const CLAN_BOARD: WalkArt = {
  w: 28, h: 26,
  rects: [
    [3, 6, 2, 20, '#7a5230'], [23, 6, 2, 20, '#7a5230'], [0, 2, 28, 17, '#a9713f'], [0, 2, 28, 1, '#c98d55'], [0, 18, 28, 1, '#7a5230'], [2, 4, 24, 13, '#f4ead6'],
    ...CLANS.flatMap(({ color }, i): Rect[] => [[4 + i * 4, 6, 3, 5, color], [4 + i * 4, 11, 1, 1, color], [6 + i * 4, 11, 1, 1, color]]), [5, 14, 18, 1, '#c9b99a'],
  ],
}

/** 天空之城：能踩的云，和远处一座高塔 */
const cloud = (w: number): WalkArt => ({ w, h: 9, rects: [[4, 0, w - 12, 3, '#fff6e6'], [2, 2, w - 4, 4, '#fff6e6'], [0, 4, w, 3, '#fff6e6'], [2, 7, w - 6, 1, '#c9d3ea'], [5, 8, w - 14, 1, '#c9d3ea']] })
export const CLOUDS = [cloud(26), cloud(30), cloud(24)] as const
export const ORBIS: WalkArt = {
  w: 34, h: 54,
  rects: [
    [13, 0, 8, 3, '#ffcf4d'], [11, 3, 12, 6, '#6cc7e8'], [9, 9, 16, 3, '#fff6e6'], [10, 12, 14, 32, '#c9d3ea'], [10, 12, 3, 32, '#e6ebf6'], [21, 12, 3, 32, '#8d95a8'],
    ...[16, 27].flatMap((y): Rect[] => [[15, y, 4, 6, '#3f6f9e'], [15, y, 4, 1, '#8fe3ff'], [9, y + 8, 16, 2, '#fff6e6']]),
    [6, 41, 22, 4, '#fff6e6'], [2, 44, 30, 5, '#fff6e6'], [0, 47, 34, 5, '#fff6e6'], [3, 52, 28, 2, '#c9d3ea'],
  ],
}
/** 雪地里的松树 */
export const PINE: WalkArt = {
  w: 26, h: 40,
  rects: [[11, 32, 4, 8, '#5a3a2e'], [9, 2, 8, 6, '#2f6b5a'], [6, 7, 14, 7, '#2f6b5a'], [3, 13, 20, 8, '#2a5f50'], [1, 20, 24, 8, '#2a5f50'], [0, 27, 26, 6, '#245346'], [10, 0, 6, 4, '#ffffff'], [7, 7, 7, 2, '#ffffff'], [15, 9, 4, 1, '#ffffff'], [4, 13, 8, 2, '#ffffff'], [15, 15, 7, 2, '#ffffff'], [2, 20, 9, 2, '#ffffff'], [14, 22, 9, 2, '#ffffff'], [1, 27, 11, 2, '#ffffff'], [16, 28, 8, 2, '#ffffff']],
}
/** 扎昆门口那块碑：红眼睛的石头脸。最后一站的主角 */
export const ZAKUM_GATE: WalkArt = {
  w: 34, h: 34,
  rects: [
    [2, 6, 30, 28, '#5a4a4a'], [5, 2, 24, 6, '#5a4a4a'], [9, 0, 16, 3, '#5a4a4a'], [2, 6, 4, 28, '#75615c'], [5, 2, 4, 5, '#75615c'], [28, 8, 4, 26, '#3d3034'],
    [7, 10, 7, 5, '#241d33'], [20, 10, 7, 5, '#241d33'], [9, 11, 4, 3, '#ff5a3c'], [21, 11, 4, 3, '#ff5a3c'], [10, 12, 2, 1, '#ffcf4d'], [22, 12, 2, 1, '#ffcf4d'],
    [15, 15, 4, 4, '#3d3034'], [7, 21, 20, 13, '#241d33'], [8, 21, 3, 3, '#fff6e6'], [13, 21, 3, 3, '#fff6e6'], [18, 21, 3, 3, '#fff6e6'], [23, 21, 3, 3, '#fff6e6'], [9, 28, 16, 6, '#7a2f22'], [12, 30, 10, 4, '#c9502f'],
  ],
}
/** 路边一根木桩，上面钉块牌子 */
export const POST: WalkArt = { w: 18, h: 14, rects: [[8, 0, 3, 14, '#7a5230'], [8, 0, 1, 14, '#a9713f'], [6, 12, 7, 2, '#5a4a4a']] }

/** 合影的台子：两层木板，加上地上一排；`rows` 是每排几个人、脚离地几格、两边空几格。底下那排中间留给她一家人 */
export const STAGE = { w: 128, h: 62, rows: [{ n: 8, up: 40, inset: 16 }, { n: 9, up: 22, inset: 8 }, { n: 10, up: 0, inset: 2 }] } as const
export const TIERS: WalkArt = {
  w: STAGE.w, h: STAGE.h,
  rects: [
    ...[40, 22].flatMap((up, i): Rect[] => { const [y, inset] = [STAGE.h - up, i === 0 ? 14 : 6]; return [[inset, y, STAGE.w - inset * 2, 3, '#c98d55'], [inset, y, STAGE.w - inset * 2, 1, '#ecd0a4'], [inset, y + 3, STAGE.w - inset * 2, 1, '#7a5230']] }),
    ...[20, 62, 104].flatMap((x): Rect[] => [[x, STAGE.h - 40, 3, 40, '#8a5a34'], [x, STAGE.h - 40, 1, 40, '#a9713f']]),
    ...[[3, 22], [120, 40]].flatMap(([x, tall]): Rect[] => [[x, STAGE.h - tall - 4, 1, tall + 4, '#a9713f'], [x + 5, STAGE.h - tall - 4, 1, tall + 4, '#a9713f'], ...Array.from({ length: Math.floor(tall / 5) }, (_, i): Rect => [x, STAGE.h - 4 - i * 5, 6, 1, '#c98d55'])]),
  ],
}

/**
 * 合影后头的背景：联盟里的人全来了，都穿着雪人装，一排一排往后站，连台子上的 27 个，正好五百个（五个家族加起来五百来人，维护者说的）。
 * 越往后越小、越暗，五面家族旗插在人堆里。
 */
const TINY: Cells = ['..bbb..', '..bbb..', '.BBBBB.', '.whhhw.', 'wsesesw', 'wssrssw', '.wwwww.', 'wwwkwww', 'wwwwwww', '.wwwww.']
const dim = (hex: string, k: number) => `#${[1, 3, 5].map((i, n) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + [31, 52, 98][n] * k).toString(16).padStart(2, '0')).join('')}`
export const tinySnowman = (hair: string, far: number): WalkArt => {
  const colors = { b: '#8d95a8', B: '#5a6278', w: '#ffffff', h: hair, s: '#ffdcc4', e: INK, r: '#e0483e', k: INK }
  return toArt(TINY, Object.fromEntries(Object.entries(colors).map(([key, color]) => [key, dim(color, far)])))
}
export const hairOf = (i: number) => HAIRS[(i * 3 + Math.floor(i / 7)) % HAIRS.length]
/** 背景多大，每排几个人、比前一排高几格 */
export const CROWD = { w: 352, h: 66, rows: 9, step: 4.5, total: 473 } as const

/** 废矿区：撑着木架的矿洞口、矿车、矿灯 */
export const MINE_GATE: WalkArt = {
  w: 36, h: 34,
  rects: [[0, 6, 36, 28, '#3d3034'], [3, 2, 30, 6, '#3d3034'], [8, 0, 18, 3, '#3d3034'], [0, 6, 3, 28, '#544247'], [6, 10, 24, 24, '#17131f'], [4, 8, 4, 26, '#8a5a34'], [28, 8, 4, 26, '#8a5a34'], [4, 8, 1, 26, '#a9713f'], [28, 8, 1, 26, '#a9713f'], [2, 6, 32, 4, '#a9713f'], [2, 6, 32, 1, '#c98d55'], [9, 10, 3, 3, '#7a5230'], [24, 10, 3, 3, '#7a5230']],
}
export const CART: WalkArt = {
  w: 20, h: 15,
  rects: [[2, 4, 16, 7, '#5a6278'], [1, 4, 18, 2, '#8d95a8'], [3, 10, 14, 1, '#3a4060'], [4, 11, 4, 4, INK], [12, 11, 4, 4, INK], [5, 12, 2, 2, '#8d95a8'], [13, 12, 2, 2, '#8d95a8'], [4, 1, 4, 3, '#8fe3ff'], [5, 0, 2, 1, '#e6fbff'], [9, 2, 4, 2, '#b79bf0'], [13, 1, 3, 3, '#ffcf4d']],
}
export const MINE_LAMP: WalkArt = { w: 10, h: 26, rects: [[4, 2, 2, 24, '#7a5230'], [2, 0, 6, 2, '#5a6278'], [2, 2, 6, 6, '#ffcf4d'], [3, 3, 4, 4, '#fff6e6'], [2, 8, 6, 1, '#5a6278']] }
