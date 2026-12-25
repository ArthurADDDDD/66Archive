import type { Rect, WalkArt } from './walk-art'
import { HELMET_DROP, HELMET_SMALL_DROP } from './zakum-art'
import type { Wearer } from './zakum-field'

/**
 * 最后一幕里打完扎昆留下来的东西：头盔都搁在架子上，旁边石座上摆着扎昆的头。
 * 点一下架子，大家把头盔戴上；再点一下放回去。点一下头，它眼睛亮一下。
 */
const [WOOD, LIGHT, DARK, KNOB] = ['#c98d55', '#e8b27a', '#7a5230', '#ffc22e']
/** 大头盔占 22 格，朵朵那顶小的占 16 格 */
const slotOf = (who: Wearer) => (who === 'duoduo' ? 16 : 22)
const TOP = 16

export function helmetRack(all: readonly Wearer[], empty: boolean): WalkArt {
  // 朵朵那顶小的排在最后
  const owners = [...all].sort((a, b) => Number(a === 'duoduo') - Number(b === 'duoduo'))
  const w = owners.reduce((sum, who) => sum + slotOf(who), 4)
  const rects: Rect[] = []
  let x = 2
  for (const who of owners) {
    const middle = x + slotOf(who) / 2
    // 架子上一根根撑帽子的短柱，空着的时候才看得见
    rects.push([middle - 1, 9, 2, TOP - 9, WOOD], [middle, 9, 1, TOP - 9, DARK], [middle - 2, 7, 4, 3, KNOB], [middle - 2, 9, 4, 1, '#b8742a'])
    if (!empty) {
      const art = who === 'duoduo' ? HELMET_SMALL_DROP : HELMET_DROP
      const [left, top] = [middle - art.w / 2, TOP - art.h]
      rects.push(...art.rects.map(([rx, ry, rw, rh, color]): Rect => [rx + left, ry + top, rw, rh, color]))
    }
    x += slotOf(who)
  }
  rects.push(
    [0, TOP, w, 3, WOOD], [0, TOP, w, 1, LIGHT], [0, TOP + 2, w, 1, DARK],
    ...[3, w - 6].flatMap((leg): Rect[] => [[leg, TOP + 3, 3, 6, WOOD], [leg + 2, TOP + 3, 1, 6, DARK]]),
    [6, TOP + 5, w - 12, 1, WOOD], [6, TOP + 6, w - 12, 1, DARK],
  )
  return { w, h: TOP + 9, rects }
}

const COLORS: Record<string, string> = { L: '#c9a577', M: '#9a7150', D: '#6b4a3f', K: '#24161f', R: '#d8382f', Y: '#ffc22e', W: '#fff6e6' }
/** 只画左半边，右半边翻过去；E 是眼窝里会亮的地方 */
const HALF = [
  '...........L',
  '......L...LM',
  '..L...LM.LMM',
  '..LM.LMMLMMM',
  '..LMMMMMMMRR',
  '..LMMMMMMRYY',
  '...LLLLLMMRR',
  '...MKKKKLMMM',
  '...MKEEEKKMM',
  '...MKKEEEKMM',
  '..KMMKKKKMLM',
  '..KMMMMMMMMK',
  '..KMKKKKKKKK',
  '...KKWWKWWKW',
  '...KKWWKWWKW',
  '...KKKKKKKKK',
  '...DKWWKWWKW',
  '...DMKKKKKKK',
  '....DMMMMMMM',
  '....DDDDDDDD',
]
const HEAD_W = 24
const dots = HALF.flatMap((row, y) => {
  const full = row + [...row].reverse().join('').replace(/L(?=\.*$)/, 'D')
  return [...full].flatMap((key, x) => (key === '.' ? [] : [{ key, x, y }]))
})
const PLINTH: readonly Rect[] = [[1, 20, 26, 2, '#6a6488'], [1, 20, 26, 1, '#9a90b4'], [0, 22, 28, 3, '#5b567a'], [0, 22, 28, 1, '#857ca2'], [0, 24, 28, 1, '#3d3959']]
export const ZAKUM_HEAD: WalkArt = {
  w: 28, h: 25,
  rects: [...PLINTH, ...dots.map(({ key, x, y }): Rect => [x + (28 - HEAD_W) / 2, y, 1, 1, key === 'E' ? '#3a1c22' : COLORS[key]])],
}
/** 眼睛亮起来的样子，盖在上面 */
export const ZAKUM_EYES: WalkArt = { w: 28, h: 25, rects: dots.filter(({ key }) => key === 'E').map(({ x, y }): Rect => [x + (28 - HEAD_W) / 2, y, 1, 1, y === 8 ? '#ffc22e' : '#ff6a2a']) }
