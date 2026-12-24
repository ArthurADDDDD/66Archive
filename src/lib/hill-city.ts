import type { Rect, WalkArt } from './walk-art'

/**
 * 最后一幕山后头的大周：夜里远远一座城，万家灯火。不写名字，认得的人自己认。
 * 样子照当年的画面来：2017 年主城是木头房子、台阶一样一层层的屋顶，大门顶上一块黑底大匾（画廊 g55-f20170808_live-02_02）；
 * 2015 年第一届建筑大赛那只皮卡丘像素画（画廊 g55-t2015_221）；水友小白爱建塔，弹幕叫他「建塔狂魔」（BV1gx411n7Rf）。
 */
const W = 236
const H = 62
/** 城里的地面 */
const GROUND = 38

const WALL = ['#46468a', '#3e4080', '#504c8e'] as const
const ROOF = ['#6d5388', '#7d5f86', '#5d4c86'] as const
const EDGE = '#97769a'
const HILL = '#2b3679'

/** 台阶屋顶：一层比一层窄，`up` 是最上面那一行 */
const steps = (cx: number, bottom: number, w: number, layers: number, color: string): Rect[] =>
  Array.from({ length: layers }, (_, i): Rect => [cx - w / 2 + i * 2, bottom - 1 - i, w - i * 4, 1, i ? color : EDGE])

type Light = readonly [x: number, y: number, w: number, h: number]
const lights: Light[] = []
const glow = (x: number, y: number, w = 1, h = 2) => { lights.push([x, y, w, h]) }

/** 一间房：墙、台阶屋顶、几扇亮着的窗 */
function house(cx: number, w: number, h: number, n: number): Rect[] {
  const top = GROUND - h
  for (let y = top + 2; y < GROUND - 2; y += 4) for (let x = cx - w / 2 + 1 + (n % 2); x < cx + w / 2 - 1; x += 3) if ((x * 7 + y * 5 + n * 3) % 4) glow(x, y)
  return [[cx - w / 2, top, w, h, WALL[n % 3]], ...steps(cx, top, w + 4, Math.min(4, Math.floor(w / 4) + 1), ROOF[n % 3])]
}

/** 一座塔：几层房子摞起来，越往上越窄，尖上一盏灯 */
function tower(cx: number, w: number, floors: number, n: number): Rect[] {
  const out: Rect[] = []
  let bottom = GROUND
  for (let i = 0; i < floors; i++) {
    const wide = w - Math.floor((i * (w - 4)) / floors / 2) * 2
    out.push([cx - wide / 2, bottom - 4, wide, 4, WALL[(n + i) % 3]], [cx - wide / 2 - 2, bottom - 5, wide + 4, 1, EDGE], [cx - wide / 2 - 1, bottom - 6, wide + 2, 1, ROOF[n % 3]])
    glow(cx - 1, bottom - 3, 2, 2)
    if (wide > 7) { glow(cx - wide / 2 + 1, bottom - 3); glow(cx + wide / 2 - 2, bottom - 3) }
    bottom -= 6
  }
  out.push([cx - 0.5, bottom - 3, 1, 3, EDGE])
  glow(cx - 0.5, bottom - 4, 1, 1)
  return out
}

/** 大门：两根柱子，顶上一块大匾，两边火盆 */
function gate(cx: number): Rect[] {
  const board: Rect[] = [[cx - 14, GROUND - 25, 28, 11, '#c9b0a0'], [cx - 13, GROUND - 24, 26, 9, '#17142e']]
  // 匾上两行字，远得只看得见亮点
  const ink: Rect[] = [[-10, 2], [-5, 3], [1, 4], [6, 3]].flatMap(([x, w], i): Rect[] => [...(i === 1 || i === 2 ? [[cx + x - 1 + (i % 2), GROUND - 22, 3, 2, '#e8c79a'] as Rect] : []), [cx + x + (i % 2), GROUND - 19, w, 2, i > 1 ? '#7fd6c8' : '#e8c79a']])
  for (const x of [-16, 14]) glow(cx + x, GROUND - 8, 2, 2)
  for (const x of [-4, 3]) glow(cx + x, GROUND - 9, 1, 2)
  glow(cx - 1, GROUND - 5, 2, 5)
  return [
    [cx - 17, GROUND - 13, 34, 13, WALL[1]], [cx - 12, GROUND - 14, 4, 14, ROOF[0]], [cx + 8, GROUND - 14, 4, 14, ROOF[0]], [cx - 6, GROUND - 10, 12, 10, '#231f45'],
    ...steps(cx, GROUND - 25, 34, 4, ROOF[1]), ...board, ...ink,
  ]
}

/** 建筑大赛的皮卡丘：立在地上的一整面像素画 */
const PIKA = ['K.......K', 'KY.....YK', 'YY.....YY', '.YYYYYYY.', '.YKYYYKY.', '.YYYKYYY.', '.RYYYYYR.', '.YYYYYYY.', '..YYYYY..']
const PIKA_COLORS: Record<string, string> = { K: '#1b1836', Y: '#e8b93f', R: '#d9564f' }
const pikachu = (left: number, top: number): Rect[] => PIKA.flatMap((row, y) => [...row].flatMap((c, x): Rect[] => (PIKA_COLORS[c] ? [[left + x, top + y, 1, 1, PIKA_COLORS[c]]] : [])))

/** 城外绕一圈矮墙，隔几步一支火把 */
const wall: Rect[] = []
for (let x = 20; x < W - 20; x += 4) wall.push([x, GROUND - 3 + (Math.abs(x - W / 2) > 70 ? 1 : 0), 4, 4, '#393b78'], [x, GROUND - 4 + (Math.abs(x - W / 2) > 70 ? 1 : 0), 2, 1, '#393b78'])

const mound: Rect[] = Array.from({ length: H - GROUND }, (_, i): Rect => {
  const inset = Math.max(0, 14 - i * 3)
  return [inset, GROUND + i, W - inset * 2, 1, HILL]
})

const C = W / 2
const buildings: Rect[] = [
  ...house(C - 96, 10, 6, 1), ...house(C - 80, 12, 9, 2), ...tower(C - 66, 8, 3, 0), ...house(C - 54, 12, 8, 0), ...house(C - 40, 10, 12, 1),
  ...tower(C - 29, 10, 6, 2), ...house(C + 13, 10, 15, 2), ...tower(C + 40, 8, 4, 1), ...house(C + 54, 14, 9, 0), ...tower(C + 70, 8, 3, 2), ...house(C + 84, 12, 8, 1), ...house(C + 99, 10, 5, 0),
  ...house(C + 27, 12, 10, 1), ...gate(C - 7),
  ...wall, ...pikachu(C + 9, GROUND - 27),
]
for (let x = 26; x < W - 24; x += 12) glow(x, GROUND - 5, 1, 2)
// 山坡上散着的人家
for (const [x, y] of [[30, 45], [44, 49], [61, 43], [78, 48], [160, 44], [173, 49], [188, 43], [203, 47]]) glow(x, y, 2, 1)

export const CITY: WalkArt = { w: W, h: H, rects: [...mound, ...buildings] }
/** 一盏一盏亮起来，从大门往两边传开 */
export const CITY_LIGHTS: readonly { x: number; y: number; w: number; h: number; color: string; wait: number; flicker: boolean }[] = lights.map(([x, y, w, h], i) => ({
  x, y, w, h,
  color: ['#ffd27a', '#ffb95c', '#ffe6a8'][(x * 3 + y) % 3 | 0] ?? '#ffd27a',
  wait: Math.round(700 + Math.abs(x - C + 7) * 26 + ((i * 37) % 9) * 70),
  flicker: i % 9 === 4,
}))
/** 城里放起来的孔明灯：从城里哪儿升起、几秒升完、错开几秒 */
export const LANTERNS: readonly { x: number; seconds: number; wait: number }[] = [
  { x: 96, seconds: 26, wait: 5 }, { x: 84, seconds: 31, wait: 13 }, { x: 128, seconds: 28, wait: 9 }, { x: 60, seconds: 34, wait: 20 }, { x: 170, seconds: 30, wait: 3 },
]
