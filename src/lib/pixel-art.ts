/**
 * 站内的像素画：图标与首页的小人。都写成字符画，一个字符一格，改起来看得见。
 *
 * 图标 12×12，和标题的像素字同一套格子——按 12 的倍数显示时，图标的一格正好等于字的一格。
 *   #  主色（currentColor）   o  灯色   -  主色的浅一档   .  空
 */
export const PIXEL_ICONS = {
  home: [
    '.....##.....',
    '....####....',
    '...######...',
    '..########..',
    '.##########.',
    '############',
    '.##########.',
    '.##oo##oo##.',
    '.##oo##oo##.',
    '.##########.',
    '.####oo####.',
    '.####oo####.',
  ],
  chronicle: [
    '..#.........',
    '..#oooo.....',
    '..#ooooooo..',
    '..#oooooooo.',
    '..#ooooooo..',
    '..#oooo.....',
    '..#.........',
    '..#.........',
    '..#.........',
    '..#.........',
    '.###........',
    '#####.......',
  ],
  archive: [
    '............',
    '############',
    '#..........#',
    '#.########.#',
    '#.#oo##oo#.#',
    '#.#oo##oo#.#',
    '#.########.#',
    '#..........#',
    '#.--------.#',
    '#.--------.#',
    '############',
    '............',
  ],
  games: [
    '............',
    '............',
    '..########..',
    '.##########.',
    '###.####o###',
    '##...##o#o##',
    '###.####o###',
    '############',
    '####....####',
    '###......###',
    '.#........#.',
    '............',
  ],
  series: [
    '.##########.',
    '.#........#.',
    '.#.o.####.#.',
    '.#........#.',
    '.#.o.####.#.',
    '.#........#.',
    '.#.o.####.#.',
    '.#........#.',
    '.#.o.##...#.',
    '.#........#.',
    '.##########.',
    '............',
  ],
  stats: [
    '............',
    '.........oo.',
    '.........oo.',
    '.........oo.',
    '.....##..oo.',
    '.....##..oo.',
    '.....##..oo.',
    '.##..##..oo.',
    '.##..##..oo.',
    '.##..##..oo.',
    '............',
    '############',
  ],
  gallery: [
    '############',
    '#..........#',
    '#.oo.......#',
    '#.oo....#..#',
    '#......###.#',
    '#..#..####.#',
    '#.########.#',
    '#.########.#',
    '#..........#',
    '############',
    '............',
    '............',
  ],
  contact: [
    '............',
    '############',
    '##........##',
    '#.##....##.#',
    '#...####...#',
    '#....oo....#',
    '#..........#',
    '#..........#',
    '#..........#',
    '############',
    '............',
    '............',
  ],
  star: [
    '.....oo.....',
    '.....oo.....',
    '....oooo....',
    '....oooo....',
    'oooooooooooo',
    '.oooooooooo.',
    '..oooooooo..',
    '..oooooooo..',
    '..oooooooo..',
    '.oooo..oooo.',
    '.oo......oo.',
    '............',
  ],
} as const satisfies Record<string, readonly string[]>

export type PixelIconName = keyof typeof PIXEL_ICONS

/**
 * 路上的人。每人一套行走帧，外面再由程序描一圈浅边，夜里的黑头发才看得见。
 * 她穿最常出镜的那件黄白条；炮炮是 2P，按老游戏的规矩穿绿。朵朵头上别一朵花。
 */
const HEAD = [
  '...KKKKKK...',
  '..KKKKKKKK..',
  '.KKKKKKKKKK.',
  '.KKKSKKSKKK.',
]
const FACE = {
  front: ['.KKSSSSSSKK.', '.KKSESSESKK.', '.KKSSSSSSKK.'],
  blink: ['.KKSSSSSSKK.', '.KKSSSSSSKK.', '.KKSSSSSSKK.'],
  right: ['.KKSSSSSSKK.', '.KKSSSESEKK.', '.KKSSSSSSKK.'],
  left: ['.KKSSSSSSKK.', '.KKESESSSKK.', '.KKSSSSSSKK.'],
} as const
const BODY = ['.KKKSSSSKKK.', '.KKRRRRRRKK.', '.KTTTTTTTTK.', '..SRRRRRRS..', '...TTTTTT...']
const JUMP_BODY = ['.KKKSSSSKKK.', 'SRRRRRRRRRRS', '.KTTTTTTTTK.', '..RRRRRRRR..', '...TTTTTT...']

/** 炮炮：蓬松的刘海 */
const PAO_HEAD = ['..KKKKKKK...', '.KKKKKKKKKK.', '.KKKKKKKKKK.', '.KKKSKKSKKK.']
/** 大夫：头上戴着额镜 */
const DOCTOR_HEAD = ['...KKKKKK...', '..KKKKKKKK..', '..KKKMMKKK..', '..KSSMMSSK..']
/** 壮壮：剃得很短的平头 */
const ZHUANG_HEAD = ['...KKKKKK...', '..KKKKKKKK..', '..KKKKKKKK..', '..KSSSSSSK..']
const MAN_FACE = {
  front: ['..SSSSSSSS..', '..SESSSSES..', '..SSSSSSSS..'],
  right: ['..SSSSSSSS..', '..SSSESSES..', '..SSSSSSSS..'],
  left: ['..SSSSSSSS..', '..SESSESSS..', '..SSSSSSSS..'],
} as const
/** 炮炮：头顶蓬蓬的，碎刘海盖住额头，鬓角一直到耳朵 */
const PAO_FACE = {
  front: ['.KSSSSKSSSK.', '.SSESSSSESS.', '..SSSSSSSS..'],
  right: ['.KKSSSSKSSK.', '.KSSSESSES..', '..SSSSSSSS..'],
  left: ['.KSSKSSSSKK.', '..SESSESSSK.', '..SSSSSSSS..'],
} as const
/** D 是胸口的图案：平时和衣服同色 */
const MAN_BODY = ['...SSSSSS...', '..RRRDDRRR..', '.RRRRDDRRRR.', '.SRRRRRRRRS.', '...RRRRRR...']
const MAN_JUMP_BODY = ['...SSSSSS...', 'S.RRRDDRRR.S', '.RRRRDDRRRR.', '..RRRRRRRR..', '...RRRRRR...']

/** 两家的老人：G 是花白的头发，P 是笑起来的脸蛋；老太太穿长裙 */
const ELDER = {
  waigong: ['...GGGGGG...', '..GGGGGGGG..', '..GSSSSSSG..', '..GGGSSGGG..', '..SESSSSES..', '..SSSSSSSS..', '..SSSSSSSS..', ...MAN_BODY],
  yeye: ['............', '...SSSSSS...', '..SSSSSSSS..', '..GSSSSSSG..', '..GSSSSSSG..', '..SESSSSES..', '..SSGGGGSS..', ...MAN_BODY],
  waipo: ['...GGGGGG...', '..GGGGGGGG..', '.GGGGGGGGGG.', '.GGGSSSSGGG.', '.GSSSSSSSSG.', '.GSESSSSESG.', '..SPSSSSPS..', '...SSSSSS...', '..RRRRRRRR..', '.RRDRRRRDRR.', '.SRRRDDRRRS.', '..RRRRRRRR..'],
  nainai: ['....GGGG....', '....GGGG....', '..GGGGGGGG..', '..GGGSSGGG..', '..GSSSSSSG..', '..SESSSSES..', '..SPSSSSPS..', '...SSSSSS...', '..RRRDDRRR..', '.RRRRRRRRRR.', '.SRRDRRDRRS.', '..RRRRRRRR..'],
} as const

const LEGS = {
  stand: ['...NN..NN...', '...WW..WW...', '...WW..WW...'],
  step1: ['...NN..NN...', '..WW....NN..', '........WW..'],
  step2: ['...NN..NN...', '..NN....WW..', '..WW........'],
  jump: ['..NNN..NNN..', '..WW....WW..', '............'],
  skirt: ['..NNNNNNNN..', '..NNNNNNNN..', '...WW..WW...'],
} as const
/** 短裤、光着小腿、拖鞋（F） */
const SHORTS = {
  stand: ['..NNN..NNN..', '...SS..SS...', '..FFF..FFF..'],
  step1: ['..NNN..NNN..', '..SS....SS..', '..FF....FFF.'],
  step2: ['..NNN..NNN..', '..SS....SS..', '.FFF....FF..'],
  jump: ['..NNN..NNN..', '..SS....SS..', '..FF....FF..'],
} as const

/** 朵朵：小小一个，刚到大人的腰 */
const TOT = {
  front: ['..KKKFF.', '.KKKKFF.', '.KSSSSK.', '.SESSES.', '.SSSSSS.', '..RRRR..', '.RRRRRR.'],
  right: ['..KKKFF.', '.KKKKFF.', '.KSSSSK.', '.SSSESE.', '.SSSSSS.', '..RRRR..', '.RRRRRR.'],
  left: ['..KKKFF.', '.KKKKFF.', '.KSSSSK.', '.ESESSS.', '.SSSSSS.', '..RRRR..', '.RRRRRR.'],
} as const

/** 四周各留一格描边后的画布大小 */
export const SPRITE_W = 14
export const SPRITE_H = 17
/** 走路四拍：迈左脚（1）→ 并步（0）→ 迈右脚（2）→ 并步（0） */
export type SpriteFrame = 'stand' | 'blink' | 'right0' | 'right1' | 'right2' | 'left0' | 'left1' | 'left2' | 'jump'
export type SpriteName = 'nvliu' | 'paopao' | 'duoduo' | 'zhuang' | 'zhuangGrey' | 'doctor' | 'waigong' | 'waipo' | 'yeye' | 'nainai'
type Sprite = { frames: Partial<Record<SpriteFrame, readonly string[]>> & { stand: readonly string[] }; colors: Record<string, string> }

const SKIN = { K: '#241d33', S: '#ffdcc4', E: '#241d33', W: '#fff6e6' }

const man = (head: readonly string[], face: Readonly<Record<'front' | 'right' | 'left', readonly string[]>> = MAN_FACE, legs: Readonly<Record<'stand' | 'step1' | 'step2' | 'jump', readonly string[]>> = LEGS): Sprite['frames'] => ({
  stand: [...head, ...face.front, ...MAN_BODY, ...legs.stand],
  right0: [...head, ...face.right, ...MAN_BODY, ...legs.stand],
  right1: [...head, ...face.right, ...MAN_BODY, ...legs.step1],
  right2: [...head, ...face.right, ...MAN_BODY, ...legs.step2],
  left0: [...head, ...face.left, ...MAN_BODY, ...legs.stand],
  left1: [...head, ...face.left, ...MAN_BODY, ...legs.step1],
  left2: [...head, ...face.left, ...MAN_BODY, ...legs.step2],
  jump: [...head, ...face.front, ...MAN_JUMP_BODY, ...legs.jump],
})
/** 炮炮的上衣短一截，下面接短裤 */
const shortTop = (rows: readonly string[]) => rows.map((row, y) => (y === rows.length - 4 ? row.replaceAll('R', 'N') : row))
const paoFrames = (): Sprite['frames'] => {
  const all = man(PAO_HEAD, PAO_FACE, SHORTS)
  return { ...Object.fromEntries(Object.entries(all).map(([frame, rows]) => [frame, shortTop(rows)])), stand: shortTop(all.stand) }
}

const SPRITES: Record<SpriteName, Sprite> = {
  nvliu: {
    frames: {
      stand: [...HEAD, ...FACE.front, ...BODY, ...LEGS.stand],
      blink: [...HEAD, ...FACE.blink, ...BODY, ...LEGS.stand],
      right0: [...HEAD, ...FACE.right, ...BODY, ...LEGS.stand],
      right1: [...HEAD, ...FACE.right, ...BODY, ...LEGS.step1],
      right2: [...HEAD, ...FACE.right, ...BODY, ...LEGS.step2],
      left0: [...HEAD, ...FACE.left, ...BODY, ...LEGS.stand],
      left1: [...HEAD, ...FACE.left, ...BODY, ...LEGS.step1],
      left2: [...HEAD, ...FACE.left, ...BODY, ...LEGS.step2],
      jump: [...HEAD, ...FACE.front, ...JUMP_BODY, ...LEGS.jump],
    },
    colors: { ...SKIN, R: '#ffc22e', T: '#fffdf5', N: '#3a4a86' },
  },
  paopao: { frames: paoFrames(), colors: { ...SKIN, R: '#d9403c', D: '#d9403c', N: '#3a4a86', F: '#4fb3c9' } },
  zhuang: { frames: man(ZHUANG_HEAD), colors: { ...SKIN, R: '#4fa3d8', D: '#4fa3d8', N: '#3a4a86' } },
  /** 早些年直播间里那件灰 T，胸口一个红褐色的图案 */
  zhuangGrey: { frames: man(ZHUANG_HEAD), colors: { ...SKIN, R: '#8d93a3', D: '#b5463c', N: '#3a4a86' } },
  doctor: { frames: man(DOCTOR_HEAD), colors: { ...SKIN, R: '#dce8f6', D: '#4fa3d8', M: '#9fb4cf', N: '#4a5a96' } },
  waigong: { frames: { stand: [...ELDER.waigong, ...LEGS.stand] }, colors: { ...SKIN, G: '#aeb6cc', R: '#7d6fb0', D: '#fff6e6', N: '#4a4460' } },
  waipo: { frames: { stand: [...ELDER.waipo, ...LEGS.skirt] }, colors: { ...SKIN, G: '#c3c9da', P: '#ff9fa8', R: '#c2566a', D: '#ffcb52', N: '#4a4460' } },
  yeye: { frames: { stand: [...ELDER.yeye, ...LEGS.stand] }, colors: { ...SKIN, G: '#aeb6cc', R: '#a9713f', D: '#dce8f6', N: '#3a4a86' } },
  nainai: { frames: { stand: [...ELDER.nainai, ...LEGS.skirt] }, colors: { ...SKIN, G: '#aeb6cc', P: '#ff9fa8', R: '#3f8f94', D: '#ffd9e0', N: '#4a4460' } },
  duoduo: {
    frames: {
      stand: [...TOT.front, '..S..S..', '..W..W..'],
      right0: [...TOT.right, '..S..S..', '..W..W..'],
      right1: [...TOT.right, '..S..S..', '.W....W.'],
      right2: [...TOT.right, '..S..S..', '...WW...'],
      left0: [...TOT.left, '..S..S..', '..W..W..'],
      left1: [...TOT.left, '..S..S..', '.W....W.'],
      left2: [...TOT.left, '..S..S..', '...WW...'],
    },
    colors: { ...SKIN, R: '#ff8fb0', F: '#ffcb52' },
  },
}

export function spriteSize(who: SpriteName): { w: number; h: number } {
  const rows = SPRITES[who].frames.stand
  return { w: rows[0].length + 2, h: rows.length + 2 }
}

/** 一帧里每一格的位置和颜色，已经带上外面那圈描边。 */
export function spriteCells(who: SpriteName, frame: SpriteFrame, outline: string): [x: number, y: number, color: string][] {
  const sprite = SPRITES[who]
  const rows = sprite.frames[frame] ?? sprite.frames.stand
  const palette = sprite.colors
  const width = rows[0].length
  const filled = (x: number, y: number) => (rows[y]?.[x] ?? '.') !== '.'
  const out: [number, number, string][] = []
  for (let y = -1; y <= rows.length; y++) {
    for (let x = -1; x <= width; x++) {
      if (filled(x, y)) out.push([x + 1, y + 1, palette[rows[y][x]] ?? outline])
      else if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) out.push([x + 1, y + 1, outline])
    }
  }
  return out
}

/** 把一帧画进小画布。 */
export function drawSprite(ctx: CanvasRenderingContext2D, who: SpriteName, frame: SpriteFrame, outline: string) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  for (const [x, y, color] of spriteCells(who, frame, outline)) {
    ctx.fillStyle = color
    ctx.fillRect(x, y, 1, 1)
  }
}
