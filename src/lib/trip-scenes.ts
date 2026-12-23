import { APRICOT, PETALS } from './hill-art'
import { spriteCells, type SpriteFrame } from './pixel-art'

/**
 * 时光隧道最深处的三段小剧场，画在和录像画面同样大小的屏幕上（128×72）。
 * 都是她在直播里讲起的小时候的事，没有录像，所以用画的；画面全由播到第几秒算出来。
 *
 * - maplestory-memory：爸爸不让玩，姐弟俩轮流站岗。BV1zuZnY6E2E 3:50–4:17（她讲的），BV1TpLp6DE3y 0:41（壮壮讲的）。
 *   趴在阳台上看、听见动静就关屏幕，是维护者转述的，录音里没有——只画，不写进文字。
 * - nes-night：爸妈为一台小霸王吵完架，又一起玩了个通宵。BV1npiqBfEtW 1:43 起。
 * - apricot-yard：奶奶家的平房小院和陪她长大的杏树。2018-06-21《我的童年》3:31 起。那场后半段念了家里人的名字，不放链接。
 */
export type TripScene = {
  seconds: number
  /** 这几秒里点一下，就直接往下演 */
  ask?: readonly [from: number, to: number]
  /** 什么时候打字幕：第几秒到第几秒，按顺序对上 `say` */
  say?: readonly (readonly [number, number])[]
  paint: (ctx: CanvasRenderingContext2D, t: number) => void
}

const W = 128
const H = 72
const FLOOR = 60

type Box = readonly [x: number, y: number, w: number, h: number, color: string]
const put = (ctx: CanvasRenderingContext2D, boxes: readonly Box[], dx = 0, dy = 0) => {
  for (const [x, y, w, h, color] of boxes) { ctx.fillStyle = color; ctx.fillRect(Math.round(x + dx), Math.round(y + dy), w, h) }
}
const KID: Record<string, string> = { K: '#241d33', S: '#ffdcc4', E: '#241d33', W: '#fff6e6', R: '#ffc22e', T: '#fffdf5', N: '#3a4a86', C: '#4fa3d8', M: '#ff8fb0', r: '#f0504f', D: '#5f7fae', d: '#4a6590', H: '#3a2733', O: '#c2566b', o: '#9a3f54', p: '#ffd6df', G: '#6f7799' }
const rows = (ctx: CanvasRenderingContext2D, art: readonly string[], x: number, y: number, flip = false) => {
  art.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) {
      const color = KID[row[flip ? row.length - 1 - dx : dx]]
      if (color) { ctx.fillStyle = color; ctx.fillRect(Math.round(x) + dx, Math.round(y) + dy, 1, 1) }
    }
  })
}
const sister = (ctx: CanvasRenderingContext2D, frame: SpriteFrame, x: number, y: number) => {
  for (const [dx, dy, color] of spriteCells('nvliu', frame, '')) if (color) { ctx.fillStyle = color; ctx.fillRect(Math.round(x) + dx, Math.round(y) + dy, 1, 1) }
}

const SISTER_BACK = ['...KKKKKK...', '..KKKKKKKK..', '.KKKKKKKKKK.', '.KKKKKKKKKK.', '.KKKKKKKKKK.', '.KKKKKKKKKK.', '.KKKKKKKKKK.', '.KKKKKKKKKK.', '.KKRRRRRRKK.', '.STTTTTTTTS.', '..RRRRRRRR..', '..TTTTTTTT..']
const BROTHER = {
  front: ['..KKKKKK..', '.KKKKKKKK.', '.KSSSSSSK.', '.SESSSSES.', '.SSSSSSSS.', '..SSSSSS..', '..CCCCCC..', '.CCCCCCCC.', '.SCCCCCCS.', '..NNNNNN..', '..NN..NN..', '..WW..WW..'],
  back: ['..KKKKKK..', '.KKKKKKKK.', '.KKKKKKKK.', '.KKKKKKKK.', '.SKKKKKKS.', '..SSSSSS..', '..CCCCCC..', '.CCCCCCCC.', '.SCCCCCCS.', '..CCCCCC..'],
  side: ['..KKKKKK..', '.KKKKKKKK.', '.KKKSSSSS.', '.KKSSSSES.', '..SSSSSSS.', '...SSSSS..', '..CCCCCC..', '..CCCCCSS.', '..CCCCCC..', '..NNNNNN..', '..NN..NN..', '..WW..WW..'],
  run: ['..KKKKKK..', '.KKKKKKKK.', '.KKKSSSSS.', '.KKSSSSES.', '..SSSSSSS.', '...SSSSS..', '..CCCCCC..', '.SCCCCCCS.', '..CCCCCC..', '..NNNNNN..', '.NN....NN.', 'WW......WW'],
} as const

/** 屋里的光：从傍晚一点点变成夜里 */
const DUSK = ['#ff9f6b', '#f57f7a', '#b9609a', '#5b4aa0', '#2b3788'] as const

/** 显示器里：草地、一只橙蘑菇蹦过去，她的小人在射箭。都是自己的格子重画的 */
function game(ctx: CanvasRenderingContext2D, x: number, y: number, t: number) {
  put(ctx, [[0, 0, 26, 17, '#7fc4e8'], [3, 3, 6, 2, '#fff6e6'], [17, 5, 5, 2, '#fff6e6'], [0, 13, 26, 4, '#5fae7d'], [0, 13, 26, 1, '#8fdc7a']], x, y)
  const hop = Math.abs(Math.sin(t * 5)) * 3
  const far = (t * 5) % 16
  put(ctx, [[0, 0, 6, 3, '#ff8a3c'], [1, -1, 4, 1, '#ff8a3c'], [2, 0, 1, 1, '#fff6e6'], [1, 3, 4, 2, '#ffe3a3'], [2, 3, 1, 1, '#241d33'], [4, 3, 1, 1, '#241d33']], x + 20 - far * 0.7, y + 8 - hop)
  put(ctx, [[0, 0, 3, 2, '#241d33'], [0, 2, 3, 2, '#ffdcc4'], [0, 4, 3, 2, '#ffc22e'], [0, 6, 1, 1, '#3a4a86'], [2, 6, 1, 1, '#3a4a86']], x + 3, y + 6)
  if (t % 0.8 < 0.4) put(ctx, [[7 + (t % 0.4) * 14, 9, 3, 1, '#fff6e6']], x, y)
}

function bedroom(ctx: CanvasRenderingContext2D, t: number, on: boolean, off = 1) {
  const sky = Math.min(DUSK.length - 1, Math.floor(t / 3.2))
  put(ctx, [
    [0, 0, W, H, '#4a3f78'], [0, 0, W, 3, '#3a3160'], [0, FLOOR, W, H - FLOOR, '#8a5a3a'], [0, FLOOR, W, 1, '#a9713f'], [0, FLOOR + 6, W, 1, '#75492d'],
    // 台灯的光
    [2, 22, 26, 38, '#5b4e8c'], [5, 18, 18, 4, '#5b4e8c'],
    // 墙上贴的画、小闹钟
    [68, 14, 10, 13, '#fff6e6'], [70, 16, 6, 5, '#7fc4e8'], [70, 21, 6, 3, '#5fae7d'],
    // 阳台：门框外面是傍晚
    [86, 6, 42, 54, '#7a5230'], [88, 8, 40, 52, DUSK[sky]],
  ])
  // 太阳落下去，星星出来
  if (sky < 3) put(ctx, [[112, 20 + t * 3, 8, 8, '#ffe3a3'], [111, 22 + t * 3, 10, 4, '#ffe3a3']])
  else for (const [x, y] of [[94, 14], [103, 20], [116, 12], [122, 24], [98, 28]]) put(ctx, [[x, y, 1, 1, (Math.floor(t * 2) + x) % 3 ? '#ffe3a3' : '#8ea0e6']])
  put(ctx, [
    // 对面的房子和树，亮着几盏灯
    [88, 42, 12, 18, '#3a4a86'], [100, 46, 14, 14, '#33407a'], [114, 38, 14, 22, '#3a4a86'], [91, 46, 2, 2, '#ffc22e'], [95, 50, 2, 2, '#ffc22e'], [118, 43, 2, 2, '#ffc22e'], [122, 49, 2, 2, '#ffc22e'], [105, 50, 2, 2, '#ffc22e'],
    // 桌子、台灯
    [10, 42, 66, 3, '#c98d55'], [10, 45, 66, 1, '#7a5230'], [13, 46, 3, 14, '#a9713f'], [70, 46, 3, 14, '#a9713f'], [12, 28, 1, 14, '#6f7799'], [8, 25, 10, 4, '#ffc22e'], [9, 40, 7, 2, '#6f7799'],
    // 大脑袋显示器
    [30, 17, 32, 23, '#cfc7b4'], [30, 39, 32, 1, '#a99f8a'], [40, 40, 12, 2, '#a99f8a'], [33, 20, 26, 17, '#17131f'], [57, 38, 2, 1, on ? '#8fdc7a' : '#6f7799'],
  ])
  if (on) game(ctx, 33, 20, t)
  else if (off < 1) put(ctx, [[33 + off * 12, 28, 26 - off * 24, 1, '#fff6e6']])
}

const railing = (ctx: CanvasRenderingContext2D) => put(ctx, [[88, 48, 40, 2, '#c3cbe4'], ...[91, 98, 105, 112, 119, 126].map((x) => [x, 50, 1, 10, '#c3cbe4'] as Box)])
const alarm = (ctx: CanvasRenderingContext2D, x: number, y: number) => put(ctx, [[0, 0, 5, 9, '#ffc22e'], [2, 1, 1, 4, '#c23a3a'], [2, 6, 1, 1, '#c23a3a'], [1, 9, 3, 1, '#ffc22e']], x, y)
/** 从 a 走到 b，走 `for` 秒 */
const slide = (t: number, start: number, lasts: number, a: number, b: number) => a + (b - a) * Math.max(0, Math.min(1, (t - start) / lasts))
const step = (t: number) => Math.floor(t * 9) % 2 === 1

function maple(ctx: CanvasRenderingContext2D, t: number) {
  const [spotted, off, calm, swap, again, turn] = [3, 5.6, 9, 9.8, 11, 14.4]
  const playing = t < off || t > again
  bedroom(ctx, t, playing, (t - off) / 0.25)
  const stool = () => put(ctx, [[40, 58, 12, 2, '#c23a3a'], [42, 60, 2, 5, '#6f7799'], [48, 60, 2, 5, '#6f7799']])
  const bounce = Math.floor(t * 6) % 2
  if (t < swap) {
    railing(ctx)
    // 有人从门口过去：只在墙上落一个影子
    const pass = (t - off - 0.9) / 2.1
    if (pass > 0 && pass < 1) {
      const x = Math.round(-20 + pass * 106)
      put(ctx, ([[5, 12, 10, 11, '#3f3569'], [2, 23, 16, 22, '#3f3569'], [4, 45, 5, 15, '#3f3569'], [11, 45, 5, 15, '#3f3569']] as Box[]).map(([bx, y, w, h, c]) => [x + bx, y, Math.min(w, 86 - x - bx), h, c] as Box).filter(([, , w]) => w > 0))
      put(ctx, [[10, 42, 66, 3, '#c98d55'], [10, 45, 66, 1, '#7a5230'], [13, 46, 3, 14, '#a9713f'], [70, 46, 3, 14, '#a9713f'], [30, 17, 32, 23, '#cfc7b4'], [30, 39, 32, 1, '#a99f8a'], [40, 40, 12, 2, '#a99f8a'], [33, 20, 26, 17, '#17131f'], [57, 38, 2, 1, '#6f7799'], [12, 28, 1, 14, '#6f7799'], [8, 25, 10, 4, '#ffc22e'], [9, 40, 7, 2, '#6f7799']])
    }
    // 弟弟：在阳台上望风 → 看见人了 → 跑回来
    if (t < spotted) rows(ctx, BROTHER.side, 100, 48, t % 1.6 > 1.1)
    else if (t < off) { rows(ctx, BROTHER.side, 100, 48 - (Math.floor(t * 7) % 2) * 2, true); if (t % 0.5 < 0.34) alarm(ctx, 103, 35) }
    else if (t < off + 0.7) rows(ctx, step(t) ? BROTHER.run : BROTHER.side, slide(t, off, 0.7, 100, 62), 52, true)
    else rows(ctx, BROTHER.front, 62, 53)
    stool()
    if (t < off) rows(ctx, SISTER_BACK, 40, 47 + (bounce ? 0 : 1))
    else {
      sister(ctx, t % 1.1 < 0.12 ? 'blink' : 'stand', 38, 47)
      // 一人捧着一本书
      put(ctx, [[40, 58, 11, 5, '#fff6e6'], [45, 58, 1, 5, '#a9b1c9'], [40, 63, 11, 1, '#3f8fc4']])
      if (t > off + 0.7) put(ctx, [[63, 61, 9, 4, '#fff6e6'], [67, 61, 1, 4, '#a9b1c9'], [63, 65, 9, 1, '#5fae7d']])
      if (t < calm && t % 0.6 < 0.4) put(ctx, [[54, 46, 1, 2, '#8fe3ff'], [73, 51, 1, 2, '#8fe3ff']])
    }
    return
  }
  // 换班：姐姐去站岗，弟弟坐上来玩
  if (t < again) {
    railing(ctx)
    stool()
    const x = slide(t, swap, 1, 38, 98)
    rows(ctx, step(t) ? BROTHER.run : BROTHER.side, slide(t, swap, 0.6, 62, 41), 50 - (t > swap + 0.5 ? 2 : 0), true)
    sister(ctx, t > swap + 1 ? 'right0' : step(t) ? 'right1' : 'right2', x, 43)
    return
  }
  railing(ctx)
  sister(ctx, t > turn ? (t % 1.4 < 0.12 ? 'blink' : 'stand') : t % 1.8 > 1.2 ? 'left0' : 'right0', 98, 43 - (t > turn && t < turn + 0.2 ? 2 : 0))
  stool()
  rows(ctx, BROTHER.back, 41, 48 + (bounce ? 0 : 1))
  // 开心：小音符一颗一颗往上冒
  for (let i = 0; i < 3; i++) {
    const age = (t * 0.55 + i / 3) % 1
    put(ctx, [[2, 0, 1, 4, '#ffc22e'], [3, 0, 2, 1, '#ffc22e'], [0, 3, 3, 2, '#ffc22e']], 60 + i * 5 + Math.sin(age * 7 + i) * 2, 34 - age * 24)
  }
}

const DAD_BACK = ['....KKKKKK....', '...KKKKKKKK...', '..KKKKKKKKKK..', '..KKKKKKKKKK..', '..SKKKKKKKKS..', '...KKKKKKKK...', '....SSSSSS....', '..DDDDDDDDDD..', '.DDDDDDDDDDDD.', '.DDDDDDDDDDDD.', '.DDDDDDDDDDDD.', '.dDDDDDDDDDDd.', '..DDDDDDDDDD..', '..DDDDDDDDDD..']
const DAD_FRONT = ['....KKKKKK....', '...KKKKKKKK...', '..KKKKKKKKKK..', '..KSSSSSSSSK..', '..SrrSSSSrrS..', '..SrrSSSSrrS..', '...SSSSSSSS...', '..DDDSSSSDDD..', '.DDDDDDDDDDDD.', '.DDDDDDDDDDDD.', '.DDDDDDDDDDDD.', '.dDDDDDDDDDDd.', '..DDDDDDDDDD..', '..DDDDDDDDDD..']
const MUM_BACK = ['...HHHHHHHH...', '..HHHHHHHHHH..', '.HHHHHHHHHHHH.', '.HHHHHHHHHHHH.', '.HHHHHHHHHHHH.', '.HHHHHHHHHHHH.', '..HHHHHHHHHH..', '..OHHHHHHHHO..', '.OOOHHHHHHOOO.', '.OOOOOOOOOOOO.', '.OOOOOOOOOOOO.', '.oOOOOOOOOOOo.', '..OOOOOOOOOO..', '..OOOOOOOOOO..']
const MUM_FRONT = ['...HHHHHHHH...', '..HHHHHHHHHH..', '.HHHHHHHHHHHH.', '.HHSSSSSSSSHH.', '.HHrrSSSSrrHH.', '.HHrrSSSSrrHH.', '.HHSSSSSSSSHH.', '..OHSSSSSSHO..', '.OOOOSSSSOOOO.', '.OOOOOOOOOOOO.', '.OOOOOOOOOOOO.', '.oOOOOOOOOOOo.', '..OOOOOOOOOO..', '..OOOOOOOOOO..']
const EARS = ['.WW....WW.', '.Wp....pW.', '.Wp....pW.', '.Wp....pW.', '.WW....WW.']
/** 还很小的她：睡衣，乱头发 */
const TINY = ['..KKKKK.', '.KKKKKKK', '.KSSSSSK', '.SESSESK', '.SSSSSS.', '..MMMM..', '.MMMMMM.', '.SMMMMS.', '..MMMM..', '..S..S..']

/** 电视里：砖墙，一个小人从左跳到右 */
function brick(ctx: CanvasRenderingContext2D, x: number, y: number, t: number) {
  put(ctx, [[0, 0, 34, 22, '#26326a'], [0, 18, 34, 4, '#c98d55'], ...[0, 6, 12, 18, 24, 30].map((at) => [at - ((t * 9) % 6) + 3, 18, 1, 4, '#7a4a2a'] as Box)], x, y)
  const block = 34 - ((t * 9) % 44)
  if (block > 0 && block < 30) put(ctx, [[block, 9, 4, 4, '#ffc22e'], [block + 1, 10, 2, 2, '#c98a1c']], x, y)
  const lift = Math.max(0, Math.sin(t * 4.2)) * 7
  put(ctx, [[0, 0, 4, 2, '#f0504f'], [0, 2, 4, 2, '#ffdcc4'], [0, 4, 4, 2, '#f0504f'], [0, 6, 1, 1, '#7a4a2a'], [3, 6, 1, 1, '#7a4a2a']], x + 9, y + 11 - lift)
}

const NIGHT = ['#141c4a', '#1c2560', '#2b3788', '#6b5aa8', '#e08a8a', '#ffc98a', '#a8dcf5'] as const
function nes(ctx: CanvasRenderingContext2D, t: number) {
  const [dawn, turn, kid] = [7, 8.4, 11]
  const sky = Math.min(NIGHT.length - 1, Math.floor((t / dawn) * (NIGHT.length - 1)))
  const bright = sky >= 4
  put(ctx, [
    [0, 0, W, H, bright ? '#a9825f' : '#3b2f52'], [0, 0, W, 3, bright ? '#8f6b4c' : '#2f2542'], [0, FLOOR - 2, W, H, bright ? '#8a5a3a' : '#4d3526'], [0, FLOOR - 2, W, 1, bright ? '#c98d55' : '#6b4a34'],
    // 窗：外面从黑变亮
    [8, 8, 26, 26, '#7a5230'], [10, 10, 22, 22, NIGHT[sky]],
  ])
  if (sky < 3) for (const [x, y] of [[13, 13], [22, 17], [28, 12], [17, 24]]) put(ctx, [[x, y, 1, 1, '#ffe3a3']])
  if (sky < 2) put(ctx, [[25, 13, 4, 4, '#ffe3a3']])
  if (bright) put(ctx, [[23, 30 - Math.min(18, (t - dawn * 0.66) * 6), 7, 7, '#fff1c0']].map(([x, y, w, h, c]) => [x, y, w, Math.min(h as number, 32 - (y as number)), c] as Box))
  put(ctx, [
    [20, 10, 2, 22, '#7a5230'], [10, 20, 22, 2, '#7a5230'],
    // 门框
    [106, 10, 22, 50, '#7a5230'], [109, 13, 19, 47, bright ? '#caa27a' : '#241d33'],
    // 电视柜、电视、天线
    [38, 46, 56, 14, '#a9713f'], [38, 46, 56, 2, '#c98d55'], [65, 49, 2, 11, '#7a5230'],
    [58, 8, 1, 10, '#a9b1c9'], [72, 6, 1, 12, '#a9b1c9'], [44, 17, 46, 29, '#c23a3a'], [44, 44, 46, 2, '#8a2a2a'], [47, 20, 36, 23, '#17131f'], [85, 22, 3, 3, '#ffe3a3'], [85, 27, 3, 3, '#ffe3a3'], [85, 34, 3, 6, '#8a2a2a'],
    // 那台机器，和两根线
    [58, 58, 18, 5, '#fff6e6'], [58, 61, 18, 2, '#c23a3a'], [62, 57, 10, 2, '#ffc22e'], [52, 62, 7, 1, '#241d33'], [75, 62, 8, 1, '#241d33'],
  ])
  brick(ctx, 48, 20.5, t)
  const back = t < turn
  const beat = Math.floor(t * 5) % 2
  rows(ctx, back ? DAD_BACK : DAD_FRONT, 41, 58 - (back && beat ? 1 : 0))
  rows(ctx, back ? MUM_BACK : MUM_FRONT, 77, 58 - (back && !beat ? 1 : 0))
  // 一回头，眼睛红得像兔子
  if (!back) { const up = Math.min(5, Math.floor((t - turn) * 16)); for (const x of [43, 79]) rows(ctx, EARS.slice(0, up), x, 58 - up) }
  // 从这儿开始，她也玩上了
  if (t > kid) rows(ctx, TINY, slide(t, kid, 0.6, 128, 112), 50 - (t > kid + 1 && t % 0.7 < 0.2 ? 2 : 0))
}

function yard(ctx: CanvasRenderingContext2D, t: number) {
  put(ctx, [
    [0, 0, W, H, '#2b3788'], [0, 30, W, 30, '#33459c'], [0, 44, W, 16, '#3f56b0'],
    ...[[8, 6], [24, 14], [41, 5], [55, 17], [66, 8], [118, 6], [122, 20]].map(([x, y]) => [x, y, 1, 1, (Math.floor(t * 1.5) + x) % 4 ? '#ffe3a3' : '#8ea0e6'] as Box),
    [30, 6, 6, 6, '#ffe3a3'], [29, 7, 8, 4, '#ffe3a3'],
    // 院墙
    [0, 48, W, 12, '#8a6a58'], [0, 48, W, 1, '#b08a70'], ...[0, 1].flatMap((row) => Array.from({ length: 13 }, (_, i) => [i * 10 + row * 5, 50 + row * 5, 1, 4, '#75574a'] as Box)),
    // 平房：瓦顶、烟囱，窗里亮着灯
    [46, 14, 5, 9, '#7a5230'], [2, 24, 56, 3, '#4a5a8c'], [5, 21, 50, 3, '#5a6ba0'], [9, 18, 42, 3, '#4a5a8c'], [4, 27, 52, 33, '#c9a68a'], [4, 27, 52, 1, '#a58468'],
    [9, 33, 15, 13, '#7a5230'], [10, 34, 13, 11, '#ffc22e'], [16, 34, 1, 11, '#7a5230'], [10, 39, 13, 1, '#7a5230'], [36, 34, 12, 26, '#7a5230'], [37, 35, 10, 25, '#a9713f'], [45, 47, 1, 2, '#ffc22e'], [36, 32, 12, 2, '#c23a3a'],
    [0, FLOOR, W, H - FLOOR, '#4f7a5a'], [0, FLOOR, W, 1, '#6fa678'], [37, FLOOR, 12, 12, '#9a8a78'], [34, FLOOR + 6, 18, 6, '#9a8a78'],
    // 树下一条小板凳
    [74, 57, 12, 2, '#c98d55'], [75, 59, 2, 5, '#7a5230'], [83, 59, 2, 5, '#7a5230'],
  ])
  // 炊烟
  for (let i = 0; i < 3; i++) { const age = (t * 0.22 + i / 3) % 1; put(ctx, [[47 + Math.round(Math.sin(age * 6 + i) * 3), 12 - age * 14, 3 + Math.round(age * 3), 3, '#5f74c4']]) }
  put(ctx, APRICOT.rects, 66, 13)
  for (const petal of PETALS) {
    const age = ((t + petal.wait) / petal.fall) % 1
    put(ctx, [[66 + petal.x + petal.drift * age + Math.sin(age * 9) * 2, 13 + petal.y + (H - 16 - petal.y) * age, 2, 1, petal.blush ? '#ffc9d6' : '#fff1f3']])
  }
}

export const TRIP_SCENES: Record<string, TripScene> = {
  'maplestory-memory': { seconds: 18, ask: [3, 5.6], say: [[14.7, 18.3]], paint: maple },
  'nes-night': { seconds: 14, paint: nes },
  'apricot-yard': { seconds: 14, paint: yard },
}
