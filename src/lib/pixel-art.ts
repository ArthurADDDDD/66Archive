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
/** 导师：花白头发、圆眼镜、深色外套配领带 */
const TUTOR_HEAD = ['...HHHHHH...', '..HHHHHHHH..', '..HHSSSSHH..', '..HSSSSSSH..']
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
/** 《寻找霹雳侠》里的壮壮：黑帽子一圈黄边、插根白羽毛，戴着护目镜等人弹皮筋 */
const PLUME_HEAD = ['.WWKKKKKK...', '..WHHHHHH...', '.KKKKKKKKKK.', '..KSSSSSSK..']
const GOGGLES = {
  front: ['..GGGGGGGG..', '..GLEGGELG..', '..SSSSSSSS..'],
  right: ['..GGGGGGGG..', '..GGLEGELG..', '..SSSSSSSS..'],
  left: ['..GGGGGGGG..', '..GLEGELGG..', '..SSSSSSSS..'],
} as const
/** D 是胸口的图案：平时和衣服同色 */
const MAN_BODY = ['...SSSSSS...', '..RRRDDRRR..', '.RRRRDDRRRR.', '.SRRRRRRRRS.', '...RRRRRR...']
const MAN_JUMP_BODY = ['...SSSSSS...', 'S.RRRDDRRR.S', '.RRRRDDRRRR.', '..RRRRRRRR..', '...RRRRRR...']

const LEGS = {
  stand: ['...NN..NN...', '...WW..WW...', '...WW..WW...'],
  step1: ['...NN..NN...', '..WW....NN..', '........WW..'],
  step2: ['...NN..NN...', '..NN....WW..', '..WW........'],
  jump: ['..NNN..NNN..', '..WW....WW..', '............'],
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

/** 小涡和小崽：站住时坐着，走起来四条腿倒换。T 是毛色，D 是虎斑，L 是浅色的下巴、肚子和爪子 */
const KITTEN = {
  sit: ['....T....T....', '....TTDDTT....', '....TTDDTT....', '....TETTET....', '....TLPPLT....', '.....TLLT...D.', '....TDLLDT..T.', '...TTTLLTTT.D.', '...TDTLLTDT.T.', '...TLLTTLLTTT.'],
  walk: ['..........T..T', 'D.........TTTT', 'T........TTDDT', 'D........TETTE', '.TTDTTDTTTTLPL', '..TDTTDTTDTLL.', '..TDTTDTTDTT..', '..TTLLLLLTTT..'],
  back: ['T..T..........', 'TTTT.........D', 'TDDTT........T', 'ETTET........D', 'LPLTTTTDTTDTT.', '.LLTDTTDTTDT..', '..TTDTTDTTDT..', '..TTTLLLLLTT..'],
  legs: [['..TT.T..TT.T..', '..LL.L..LL.L..'], ['.TT..T.TT..T..', '.LL..L.LL..L..'], ['..TT.T..TT.T..', '...LLL...LLL..']],
} as const
const kitten = (colors: Record<string, string>): Sprite => {
  const walk = (side: 'walk' | 'back', step: number) => [...KITTEN[side], ...KITTEN.legs[step]]
  return {
    frames: {
      stand: KITTEN.sit,
      right0: walk('walk', 0), right1: walk('walk', 1), right2: walk('walk', 2),
      left0: walk('back', 0), left1: walk('back', 1), left2: walk('back', 2),
      jump: walk('walk', 1),
    },
    colors: { P: '#ff9fb4', ...colors },
  }
}

/** 四周各留一格描边后的画布大小 */
export const SPRITE_W = 14
export const SPRITE_H = 17
/** 走路四拍：迈左脚（1）→ 并步（0）→ 迈右脚（2）→ 并步（0） */
export type SpriteFrame = 'stand' | 'blink' | 'right0' | 'right1' | 'right2' | 'left0' | 'left1' | 'left2' | 'jump' | 'point'
export type SkinName = 'skinCat' | 'skinPrincess' | 'skinBrown' | 'skinWhite' | 'skinPink' | 'skinGold'
export type SpriteName = 'nvliu' | 'paopao' | 'duoduo' | 'zhuang' | 'zhuangGrey' | 'musketeer' | 'doctor' | 'tutor' | 'xiaowo' | 'xiaozai' | SkinName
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

/**
 * 2023 年秋天她挂过的几个皮套，照画廊里的截图重新画成小人，按出场的日子排：
 * 9.15 白猫，9.16 借来的猪猪公主，9.23 唱歌那晚的棕发、白发、粉发，9.24 起的金发猫耳。
 */
export const SKINS: readonly SkinName[] = ['skinCat', 'skinPrincess', 'skinBrown', 'skinWhite', 'skinPink', 'skinGold']
const girl = (head: readonly string[], body: readonly string[], jumpBody: readonly string[]): Sprite['frames'] => {
  const face = (side: keyof typeof FACE) => FACE[side].map((row) => row.replaceAll('K', 'H'))
  const legs = (['stand', 'step1', 'step2', 'jump'] as const).map((name) => LEGS[name])
  const [stand, step1, step2, jump] = legs
  return {
    stand: [...head, ...face('front'), ...body, ...stand],
    blink: [...head, ...face('blink'), ...body, ...stand],
    right0: [...head, ...face('right'), ...body, ...stand],
    right1: [...head, ...face('right'), ...body, ...step1],
    right2: [...head, ...face('right'), ...body, ...step2],
    left0: [...head, ...face('left'), ...body, ...stand],
    left1: [...head, ...face('left'), ...body, ...step1],
    left2: [...head, ...face('left'), ...body, ...step2],
    jump: [...head, ...face('front'), ...jumpBody, ...jump],
  }
}
/** 白外套、黑背心、斜挎包，两条低马尾扎着橙色蝴蝶结 */
const TAILS = ['HOHHSGGSHHOH', 'HHJJBBBBJJHH', '.JJJBBYBJJJ.', '.OJJBYYBJJO.', '...BBBBBB...']
const TAILS_JUMP = ['HOHHSGGSHHOH', 'OJJJBBBBJJJO', '.HJJBBYBJJH.', '..JJBYYBJJ..', '...BBBBBB...']
const SHORT = ['.HHHSGGSHHH.', '..JJBBBBJJ..', '.JJJBBYBJJJ.', '.OJJBYYBJJO.', '...BBBBBB...']
const SHORT_JUMP = ['.HHHSGGSHHH.', 'OJJJBBBBJJJO', '..JJBBYBJJ..', '..JJBYYBJJ..', '...BBBBBB...']
const CASUAL = { S: '#ffdcc4', E: '#4a3527', J: '#eef0fa', B: '#2c2833', G: '#e0b23c', Y: '#ffc22e', O: '#d9602f', N: '#4a4460', W: '#fff6e6', M: '#8a5a3a', L: '#ffcf4a', P: '#ff9fb4' }
const cat = (eyes: string, legs: readonly string[], paws = '..CCCCCCCC..'): readonly string[] => [
  '.CC......CC.', '.CPC....CPC.', '.CCCCCCCCCC.', '.CCCCCCCCCC.', '.CCCCCCCCCC.', eyes, '.DCCCPPCCCD.', '..CCCCCCCC..', '...DDDDDD..D', paws, '..CCCCCCCC.D', '..CCCCCCCCDD', ...legs,
]
const PAWS = {
  stand: ['..CCCCCCCC..', '..CCD..DCC..', '..CC....CC..'],
  step1: ['..CCCCCCCC..', '.CCD....CC..', '........CC..'],
  step2: ['..CCCCCCCC..', '..CC....DCC.', '..CC........'],
} as const

const SPRITES: Record<SpriteName, Sprite> = {
  skinCat: {
    frames: {
      stand: cat('.CCECCCCECC.', PAWS.stand),
      blink: cat('.CCDCCCCDCC.', PAWS.stand),
      right0: cat('.CCCECCCCEC.', PAWS.stand),
      right1: cat('.CCCECCCCEC.', PAWS.step1),
      right2: cat('.CCCECCCCEC.', PAWS.step2),
      left0: cat('.CECCCCECCC.', PAWS.stand),
      left1: cat('.CECCCCECCC.', PAWS.step1),
      left2: cat('.CECCCCECCC.', PAWS.step2),
      jump: cat('.CCECCCCECC.', ['..CCCCCCCC..', '.CC......CC.', '............'], 'CCCCCCCCCCCC'),
    },
    colors: { C: '#e6ebfa', D: '#9aa6cc', E: '#2f5d50', P: '#ff9fb4' },
  },
  skinPrincess: {
    frames: girl(['.H........H.', '.HPHHHHHHPH.', '.HVVVVVVVVH.', '.HVLVHHVLVH.'], ['VHJJSSSSJJHV', 'HHJVWWWWVJHH', '.JJVWPPWVJJ.', '.JJVBBBBVJJ.', '...BBBBBB...'], ['VHJJSSSSJJHV', 'JJJVWWWWVJJJ', '.HJVWPPWVJH.', '..JVBBBBVJ..', '...BBBBBB...']),
    colors: { ...CASUAL, H: '#94687a', E: '#b8326f', J: '#3a3350', V: '#8f5cf0', L: '#ff8fd0' },
  },
  skinBrown: { frames: girl(['....HH......', '..HHHHHHHH..', '.HHHHHHHHHH.', '.HLLHHHHHHH.'], TAILS, TAILS_JUMP), colors: { ...CASUAL, H: '#6b4a34' } },
  skinWhite: { frames: girl(['...HH..MMM..', '..HHHHHMSM..', '.HHHHHHHHMH.', '.HLLHHHHHHH.'], SHORT, SHORT_JUMP), colors: { ...CASUAL, H: '#cfcbe0' } },
  skinPink: { frames: girl(['..LLLL.MMM..', '.LHHHHHMSML.', '.HHHHHHHHMH.', '.HLLHHHHHHH.'], TAILS, TAILS_JUMP), colors: { ...CASUAL, H: '#f08d98' } },
  // 猫耳、冲天小揪，水手领，尾巴翘在身后
  skinGold: {
    frames: girl(['.H...HH...H.', '.HPHHHHHHPH.', '.HHHHHHHHHH.', '.HLLHHHHHHH.'], ['.HHHSGGSHHH.', '..JLLOOLLJ.H', '.JJJLOOLJJJH', '.SJJJJJJJJSH', '...JJJJJJHH.'], ['.HHHSGGSHHH.', 'SJJLLOOLLJJS', '..JJLOOLJJ.H', '..JJJJJJJJ.H', '...JJJJJJHH.']),
    colors: { ...CASUAL, H: '#d6b573' },
  },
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
  musketeer: { frames: man(PLUME_HEAD, GOGGLES), colors: { ...SKIN, H: '#ffc22e', G: '#8fb4ff', L: '#dff3ff', R: '#2f6fd0', D: '#ffc22e', N: '#5b4aa0' } },
  doctor: { frames: man(DOCTOR_HEAD), colors: { ...SKIN, R: '#dce8f6', D: '#4fa3d8', M: '#9fb4cf', N: '#4a5a96' } },
  tutor: { frames: man(TUTOR_HEAD, { front: ['..LLLSSLLL..', '..LELSSLEL..', '..LLLSSLLL..'], right: ['..SLLLSLLL..', '..SLELSLEL..', '..SLLLSLLL..'], left: ['..LLLSLLLS..', '..LELSLELS..', '..LLLSLLLS..'] }), colors: { ...SKIN, H: '#b9bfd0', L: '#dff3ff', R: '#5a4a6e', D: '#c23a3a', N: '#3b3550' } },
  xiaowo: kitten({ T: '#a3978a', D: '#5b4f46', L: '#eadfce', E: '#3d5a34' }),
  xiaozai: kitten({ T: '#fffaf0', D: '#e9dccb', L: '#fffdf8', E: '#4f86c6' }),
  duoduo: {
    frames: {
      stand: [...TOT.front, '..S..S..', '..W..W..'],
      right0: [...TOT.right, '..S..S..', '..W..W..'],
      right1: [...TOT.right, '..S..S..', '.W....W.'],
      right2: [...TOT.right, '..S..S..', '...WW...'],
      left0: [...TOT.left, '..S..S..', '..W..W..'],
      // 伸手一指
      point: [...TOT.right.slice(0, 5), '..RRRRSS', '.RRRRR..', '..S..S..', '..W..W..'],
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
  // 没单独画闭眼的，就把眼睛那几格换成脸色（小猫是花纹的颜色）
  const rows = sprite.frames[frame] ?? (frame === 'blink' ? sprite.frames.stand.map((row) => row.replaceAll('E', sprite.colors.S ? 'S' : 'D')) : sprite.frames.stand)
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
