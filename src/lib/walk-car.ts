import type { Rect, WalkArt } from './walk-art'
import { HEAD } from './walk-leap'
import type { Ground } from './walk-terrain'

/**
 * 她自己那辆敞篷车：上来一个人就长一截，坐满了就是一辆加长的。
 * 车头朝右画。横的都从「她坐的那个位子」数：她在最前面开，别人一个挨一个坐在后面，车只往后长。
 */
const [TAIL, PITCH, SEAT, NOSE] = [9, 12, 7, 23] as const
/** 车上最多再坐几个人 */
export const SEATS = 4
/** 她的位子离车尾几格、离车头几格 */
export const seatOf = (n: number) => TAIL + PITCH * n + SEAT
export const NOSE_AT = NOSE
export const carWidth = (n: number) => seatOf(n) + NOSE
/** 第 `i` 个上来的人坐在她后面几格 */
export const backOf = (i: number) => PITCH * (i + 1)
/** 车门上沿离地几格；坐下来以后，脚比地面高几格（个子小的垫高一点，都看得见脸） */
export const BELT = 12
export const sitOf = (tall: number) => Math.round(5 + (HEAD - tall) * 0.6)
/** 轮子离车头、车尾几格 */
const AXLE = 9

const [RED, DARK, CREAM, GOLD, TYRE, HUB, STEEL] = ['#ff6b6b', '#c94a4f', '#fff6e6', '#ffc22e', '#17131f', '#cfd6ea', '#8d95b8']
const wheel = (x: number, fancy: boolean): Rect[] => [
  [x - 3, 11, 6, 8, TYRE], [x - 4, 12, 8, 6, TYRE],
  ...(fancy ? [[x - 2, 13, 4, 4, CREAM], [x - 3, 14, 6, 2, CREAM], [x - 1, 14, 2, 2, GOLD]] as Rect[] : [[x - 1, 14, 2, 2, HUB]] as Rect[]),
]

function carArt(n: number): WalkArt {
  const [w, seat] = [carWidth(n), seatOf(n)]
  const doors = Array.from({ length: n + 1 }, (_, i) => seat + 7 - i * PITCH)
  return {
    w,
    h: 19,
    rects: [
      // 挡风玻璃、方向盘
      [seat + 7, 0, 1, 3, '#bfe6f5'], [seat + 8, 1, 1, 4, '#bfe6f5'], [seat + 9, 3, 1, 4, '#bfe6f5'], [seat + 10, 5, 1, 2, STEEL], [seat + 7, 0, 2, 1, CREAM],
      [seat + 5, 5, 2, 1, TYRE], [seat + 5, 6, 1, 1, TYRE],
      // 后备箱、车身、车头
      [0, 7, 7, 1, RED], [0, 8, w - 4, 8, RED], [seat + 11, 8, 8, 1, '#ff8f8a'], [w - 4, 9, 3, 7, RED], [1, 16, w - 3, 1, DARK],
      // 真皮的边
      [7, 7, seat, 1, CREAM], ...Array.from({ length: n }, (_, i): Rect => [seat - 7 - i * PITCH, 6, 2, 1, CREAM]),
      ...doors.map((x): Rect => [x, 9, 1, 6, DARK]), ...doors.map((x): Rect => [x - 4, 10, 3, 1, CREAM]),
      [0, 13, w - 1, 1, n >= 2 ? GOLD : CREAM],
      // 尾灯、大灯、保险杠
      [0, 9, 2, 3, '#ffb02e'], [w - 3, 9, 3, 3, '#ffe9a0'], [0, 14, 3, 2, HUB], [w - 4, 14, 4, 2, HUB],
      // 人多了：门上一排小灯，车头插面小旗
      ...(n >= 3 ? Array.from({ length: Math.floor((seat - 6) / 6) }, (_, i): Rect => [4 + i * 6, 15, 2, 1, GOLD]) : []),
      ...(n >= 4 ? [[w - 8, 2, 1, 6, HUB], [w - 12, 2, 4, 3, GOLD], [3, 2, 1, 5, HUB], [-1, 2, 4, 3, GOLD]] as Rect[] : []),
      ...wheel(AXLE, n >= 2), ...(n >= 3 ? wheel(AXLE + 10, true) : []), ...wheel(w - AXLE - 1, n >= 2),
    ],
  }
}
/** 上来几个人，就是第几辆 */
export const CARS: readonly WalkArt[] = Array.from({ length: SEATS + 1 }, (_, n) => carArt(n))

/** 车停在 `at`、朝 `way` 时，占路上的哪一段 */
export const spanOf = (at: number, way: number, n: number) => (way > 0 ? { from: at - seatOf(n), to: at + NOSE } : { from: at - NOSE, to: at + seatOf(n) })

/** 四个轮子踩着坡：她那个位子离地多高、车身斜多少（往右每走一格高几格）。中间鼓起来的坡，车就整个架在上头 */
export function poseOf(ground: Ground, at: number, way: number, n: number): { high: number; slope: number } {
  const [rear, front] = [at - way * (seatOf(n) - AXLE), at + way * (NOSE - AXLE)]
  const [low, high] = [ground(rear), ground(front)]
  const slope = (high - low) / (front - rear)
  const lineAt = (cells: number) => low + slope * (cells - rear)
  let bump = 0
  for (let cells = Math.min(rear, front); cells <= Math.max(rear, front); cells += 2) bump = Math.max(bump, ground(cells) - lineAt(cells))
  return { high: lineAt(at) + bump, slope }
}

/** 路上那块跳板。只有往右开着车才上得去，走路就从它跟前过去；开出去的时候往上蹿 `kick` */
export const RAMP = { id: 'ramp', w: 30, h: 13, kick: 64 } as const
export const RAMP_ART: WalkArt = {
  w: RAMP.w,
  h: RAMP.h,
  rects: [
    ...Array.from({ length: RAMP.w }, (_, x): Rect => { const y = RAMP.h - 1 - Math.floor((x / RAMP.w) * RAMP.h); return [x, y, 1, RAMP.h - y, '#8a5c36'] }),
    ...Array.from({ length: RAMP.w }, (_, x): Rect => { const y = RAMP.h - 1 - Math.floor((x / RAMP.w) * RAMP.h); return [x, y, 1, 2, x % 10 < 5 ? GOLD : '#241d33'] }),
    [11, 10, RAMP.w - 13, 1, '#6b4526'], [18, 7, RAMP.w - 20, 1, '#6b4526'], [RAMP.w - 2, 1, 2, RAMP.h - 1, '#5f3f2a'],
  ],
}
export const rampAt = (from: number, cells: number) => (cells < from || cells >= from + RAMP.w ? 0 : ((cells - from) / RAMP.w) * RAMP.h)

/** 路上飘着的鱼丸：走过去、跳起来、开车冲过去都能吃到。相对拿到驾照那一站，`lift` 是离地几格 */
export const TREAT: WalkArt = { w: 7, h: 7, rects: [[2, 0, 3, 7, '#ff8a3c'], [1, 1, 5, 5, '#ff8a3c'], [0, 2, 7, 3, '#ff8a3c'], [2, 1, 2, 1, '#ffc08a'], [1, 2, 1, 2, '#ffc08a'], [2, 5, 3, 1, '#c9602a'], [5, 3, 1, 2, '#c9602a']] }
export const TREATS: readonly { spot: number; lift: number }[] = [
  ...[186, 200, 214, 228].map((spot) => ({ spot, lift: 8 })),
  // 跳板飞出去的那道弧
  ...[[304, 25], [317, 29], [330, 30], [343, 26], [356, 17]].map(([spot, lift]) => ({ spot, lift })),
  ...Array.from({ length: 6 }, (_, i) => ({ spot: 442 + i * 14, lift: 8 + [0, 7, 12, 12, 7, 0][i] })),
]
/** 天黑着，她过来才一盏一盏亮起来的路灯 */
export const LAMPS: readonly number[] = [150, 246, 296, 410, 536]
