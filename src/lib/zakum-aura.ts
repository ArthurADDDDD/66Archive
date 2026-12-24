import type { Rect, WalkArt } from './walk-art'

/**
 * 戴上扎昆头盔以后身后的那几个圈。照着国服客户端里这顶头盔自带的佩戴特效画（1002357，九帧、一帧 0.1 秒）：
 * 一个蓝色的大圆环，头上、左边、右边各一个紫色的圆印；圆环里的光一直在转，三个圆印一起慢慢暗下去再亮起来。
 */
const [RING, PALE, RAY] = ['#8fe6ff', '#4c9fd6', '#d5def7']
/** 大圆环的半径：大人的、朵朵的 */
const SIZES = { big: 12, small: 8.5 } as const
export type AuraSize = keyof typeof SIZES

const TURNS = 3
/** 圆环转到第几步。底下开着口，和游戏里一样 */
function ring(size: AuraSize, turn: number): WalkArt {
  const r = SIZES[size]
  const half = Math.ceil(r) + 3
  const rects: Rect[] = []
  for (let y = -half; y < half; y++) for (let x = -half; x < half; x++) {
    const [dx, dy] = [x + 0.5, y + 0.5]
    const [far, angle] = [Math.hypot(dx, dy), (Math.atan2(dy, dx) * 180) / Math.PI]
    if (angle > 38 && angle < 142) continue
    const step = (((angle + 360 + turn * 8) % 24) + 24) % 24
    if (far > r - 0.6 && far <= r + 0.45) rects.push([x + half, y + half, 1, 1, RING])
    else if (far > r - 2.6 && far <= r - 1.5 && step < 13) rects.push([x + half, y + half, 1, 1, PALE])
    else if (far > r + 1.2 && far <= r + 2.7 && step < 5) rects.push([x + half, y + half, 1, 1, RAY])
  }
  return { w: half * 2, h: half * 2, rects }
}
export const RINGS: Readonly<Record<AuraSize, readonly WalkArt[]>> = { big: Array.from({ length: TURNS }, (_, i) => ring('big', i)), small: Array.from({ length: TURNS }, (_, i) => ring('small', i)) }

/** 圆印：一圈紫，里头写着看不懂的字 */
const seal = (glyph: readonly string[]): WalkArt => {
  const rows = ['..ppppp..', '.pPPPPPp.', 'pP.....Pp', 'pP.....Pp', 'pP.....Pp', 'pP.....Pp', 'pP.....Pp', '.pPPPPPp.', '..ppppp..']
  const color: Record<string, string> = { p: '#8a5cf0', P: '#e6dcff' }
  return { w: 9, h: 9, rects: [[2, 1, 5, 7, '#4b3a9c'], [1, 2, 7, 5, '#4b3a9c'], ...rows.flatMap((row, y) => [...row].flatMap((key, x) => (color[key] ? [[x, y, 1, 1, color[key]] as Rect] : []))), ...glyph.flatMap((row, y) => [...row].flatMap((key, x) => (key === '#' ? [[x + 2, y + 2, 1, 1, '#d9ccff'] as Rect] : [])))] }
}
/** 头上、左边、右边 */
export const SEALS: readonly WalkArt[] = [seal(['##.##', '.#..#', '##.##', '#..#.', '##.#.']), seal(['#####', '#...#', '#.#.#', '#...#', '#####']), seal(['#####', '.....', '#####', '.....', '#####'])]
/** 圆印一帧有多亮：照着那九帧 */
export const GLOW = [1, 0.85, 0.6, 0.35, 0.15, 0.1, 0.25, 0.5, 0.8] as const
/** 一圈多少秒 */
export const AURA_TIME = 0.9

/** 每一块的左上角，从小人（带描边）的左上角算 */
export function auraSpots(size: AuraSize): { ring: { x: number; y: number }; seals: readonly { x: number; y: number }[] } {
  const r = SIZES[size]
  const [cx, cy] = size === 'big' ? [7, 6] : [5, 3]
  const half = RINGS[size][0].w / 2
  return { ring: { x: cx - half, y: cy - half }, seals: [[0, -r - 1.5], [-r * 0.82, r * 0.52], [r * 0.82, r * 0.52]].map(([dx, dy]) => ({ x: Math.round(cx + dx - 4.5), y: Math.round(cy + dy - 4.5) })) }
}
export const auraSize = (who: string): AuraSize => (who === 'duoduo' ? 'small' : 'big')
