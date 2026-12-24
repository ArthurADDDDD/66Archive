import type { Rect } from './walk-art'

/**
 * 时光隧道里的换装：她穿进各种游戏里的样子。点子来自水友画的一张鼠标垫，这里按自己的像素小人重新画。
 * 每身 18×20，脚底和平时的她对齐；拿在手里的东西可以伸到身子外面。
 */
export type Outfit = 'block' | 'armor' | 'axe' | 'farmer' | 'bean' | 'kungfu' | 'blade'
export const OUTFIT_W = 18
export const OUTFIT_H = 20

const INK = '#241d33'
const OUTLINE = '#fff6e6'
const BASE: Record<string, string> = { K: INK, S: '#ffdcc4', E: INK, W: OUTLINE, B: '#7a5230', b: '#a9713f', r: '#ff6b6b', R: '#c23a3a', y: '#ffc22e', Y: '#ffe3a3', g: '#a9b1c9', G: '#6f7799', c: '#8fe3ff', C: '#3f97e6', n: '#3a4a86', t: '#2f6f63', p: '#ff8fb0', o: '#e08a3a' }

/** 16×18 一格一格画，四周再描一圈边 */
const ROWS: Record<Outfit, readonly string[]> = {
  // 方块世界里的她：方脑袋，黄白条
  block: [
    '................',
    '...KKKKKKKKKK...',
    '...KKKKKKKKKK...',
    '...KKKKKKKKKK...',
    '...KKSSSSSSKK...',
    '...KWESSSSWEK...',
    '...KSSSppSSSK...',
    '...KSSSSSSSSK...',
    '...KSSSSSSSSK...',
    '.....yyyyyy.....',
    '..SSWWWWWWWWSS..',
    '..SSyyyyyyyySS..',
    '..SSWWWWWWWWSS..',
    '..SSyyyyyyyySS..',
    '.....YYYYYY.....',
    '.....YYYYYY.....',
    '.....nnnnnn.....',
    '.....nnnnnn.....',
  ],
  // 一身铠甲，扎着马尾，背着大剑、拿着圆盾
  armor: [
    'gg..............',
    'ggg.............',
    '.ggg.KKKKKK.....',
    '..gggKKKKKKKK...',
    '...gKKKKKKKKKK..',
    '....KKKSSSSKKKK.',
    '....KSESSESK.KK.',
    '....KSSSSSSK.KK.',
    '.....SSSSSS..K..',
    '...oooBBBBooo...',
    '..oogggoooooBo..',
    '..ogGGGgBooBoo..',
    '..SgGyGgoooo.S..',
    '...gGGGgBBBB....',
    '....gggoooooo...',
    '....BBBooBBB....',
    '.....GG..GG.....',
    '.....GG..GG.....',
  ],
  // 脸上一道红油彩，毛领子，一把发蓝光的斧子
  axe: [
    '.cC.............',
    'ccCC............',
    'cCCCbKKKKKK.....',
    'ccCCbKKKKKKKK...',
    '.cC.bKKKKKKKKK..',
    '....bKSSrSSKKKK.',
    '....bSESrESK.KK.',
    '....bSSSrSSK.KK.',
    '....b.SSSSS..K..',
    '..GGbGGGGGGGGG..',
    '.GGGbGGBBGGGGGG.',
    '..SSbBBGGBBBSS..',
    '....bBBBBBBB.S..',
    '....bryyyyyr....',
    '....RBRBRBRB....',
    '....RBRBRBRB....',
    '.....BB..BB.....',
    '.....BB..BB.....',
  ],
  // 草帽、背带裤、锄头
  farmer: [
    '.....YYYYYY.....',
    '....YYYYYYYY....',
    '....yyyyyyyy....',
    '..YYYYYYYYYYYY..',
    '....KKKKKKKK..gg',
    '....KSSSSSSK.bg.',
    '....KSESSESK.b..',
    '....KSSSSSSK.b..',
    '.....SSSSSS..b..',
    '....CWWWWWWC.b..',
    '...WCooooooCSS..',
    '...SCoYYYYoC.b..',
    '...S.oooooo..b..',
    '.....oooooo.b...',
    '.....oooooo.b...',
    '.....oo..oo.b...',
    '.....BB..BB.....',
    '.....BB..BB.....',
  ],
  // 圆滚滚的粉团子，留着她的刘海
  bean: [
    '................',
    '................',
    '......KKKKK.....',
    '....KKKKKKKKK...',
    '...KKKKKKKKKKK..',
    '...KKKpppKKKKp..',
    '..pKKpppppKKppp.',
    '..ppppEpppEpppp.',
    '.pppppEpppEpppp.',
    '.pppprppppprppp.',
    '.ppppppRRpppppp.',
    '.pppppppppppppp.',
    '..pppppppppppp..',
    '..pppppppppppp..',
    '...pppppppppp...',
    '....pppppppp....',
    '....RRR..RRR....',
    '....RRR..RRR....',
  ],
  // 丸子头，练功服，腰上一条红带子
  kungfu: [
    '..........KKK...',
    '.........KKKKK..',
    '....KKKKKKKKK...',
    '....KKKKKKKK....',
    '....KKKSSSKK....',
    '....KSSSSSSK....',
    '....KSESSESK....',
    '....KSSSSSSK....',
    '.S...SSSSSS.....',
    '.SS..tttttt.....',
    '..SSttttWttS....',
    '....tttWWttSS...',
    '....tttWWtt.SS..',
    '.....RRRRRR..S..',
    '.....ttRRtt.....',
    '....ttt.Rttt....',
    '....tt..R.tt....',
    '....KK....KK....',
  ],
  // 《永劫无间》里她用的妖刀姬：红鬼面、长黑发、白袖子、蓝裙子镶红边，一把比人还高的刀
  blade: [
    '....r......r..r.',
    '....rr.KK.rr.rr.',
    '....KKKKKKKK.ro.',
    '...KKKKKKKKKKor.',
    '...KKSSSSSSKKrr.',
    '...KKSESSESKKo..',
    '...KKSSSSSSKrr..',
    '...KK.SSSS.Kor..',
    '...KWWWWWWWWrW..',
    '..KKWWWRWWWWrWW.',
    '..KWWWRRRWWSbWW.',
    '..KWWSyyyyyyb...',
    '..K..nnnnnn.....',
    '..K.nnnnnnnn....',
    '..K.nnnnnnnn....',
    '....rrrrrrrr....',
    '....WSS..SSW....',
    '.....KK..KK.....',
  ],
}

export function outfitRects(name: Outfit): Rect[] {
  const rows = ROWS[name]
  const filled = (x: number, y: number) => (rows[y]?.[x] ?? '.') !== '.'
  const out: Rect[] = []
  for (let y = -1; y <= rows.length; y++) {
    for (let x = -1; x <= 16; x++) {
      if (filled(x, y)) out.push([x + 1, y + 1, 1, 1, BASE[rows[y][x]]])
      else if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) out.push([x + 1, y + 1, 1, 1, OUTLINE])
    }
  }
  return out
}
