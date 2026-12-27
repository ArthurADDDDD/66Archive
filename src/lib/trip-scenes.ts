import { APRICOT, PETALS } from './hill-art'
import { spriteCells, type SpriteFrame } from './pixel-art'

/**
 * 时光隧道最深处的几段小剧场，画在和录像画面同样大小的屏幕上（128×72）。
 * 都是她在直播里讲起的小时候的事，没有录像，所以用画的；画面全由播到第几秒算出来。
 *
 * - maplestory-memory：爸爸不让玩，姐弟俩轮流站岗。BV1zuZnY6E2E 3:50–4:17（她讲的），BV1TpLp6DE3y 0:41（壮壮讲的）。
 *   趴在阳台上看、听见动静就关屏幕，是维护者转述的，录音里没有——只画，不写进文字。
 * - school-tan：稍微晒一下就黑，妈妈说她比军训的时候还黑。BV1wLKR6VEfk 0:59–1:25、1:59。哪年军训没查到，不写年份。
 * - count-fingers：弟弟刚出生，她放学被领进产房，数他的手指头。BV1QX2XBSE5q 0:18–0:56。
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

/** 《冒险岛 online》里飘出来的伤害数字，3×5 一个 */
const DIGITS: Record<string, readonly string[]> = { '1': ['.#.', '##.', '.#.', '.#.', '###'], '2': ['##.', '..#', '.#.', '#..', '###'], '4': ['#.#', '#.#', '###', '..#', '..#'], '7': ['###', '..#', '.#.', '.#.', '.#.'] }
const damage = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number) => [...text].forEach((digit, i) => DIGITS[digit]?.forEach((row, dy) => [...row].forEach((cell, dx) => {
  if (cell !== '#') return
  put(ctx, [[1, 1, 1, 1, '#7a2e12']], x + i * 4 + dx, y + dy)
  put(ctx, [[0, 0, 1, 1, dy < 2 ? '#ffe35a' : '#ff8a1f']], x + i * 4 + dx, y + dy)
})))

/** 显示器里是《冒险岛 online》的射手村：蘑菇房子、挂着绳子的木台子、橙蘑菇和绿水灵，底下一条血条蓝条经验条。都是自己的格子重画的 */
function game(ctx: CanvasRenderingContext2D, x: number, y: number, t: number) {
  put(ctx, [
    [0, 0, 48, 20, '#8fd0f5'], [0, 0, 48, 6, '#73bdef'], [20, 3, 9, 2, '#fff6e6'], [22, 2, 4, 1, '#fff6e6'], [37, 7, 8, 2, '#fff6e6'],
    // 远处的树
    [33, 14, 15, 6, '#8ccf86'], [36, 12, 8, 2, '#8ccf86'],
    // 当中远处的蘑菇房子
    [25, 13, 9, 7, '#ffe9c2'], [23, 10, 13, 4, '#e8503a'], [25, 8, 9, 2, '#e8503a'], [27, 7, 5, 1, '#e8503a'], [26, 10, 2, 2, '#fff6e6'], [32, 11, 2, 2, '#fff6e6'], [28, 16, 3, 4, '#8a5a34'], [32, 15, 2, 2, '#4f7fb8'],
    // 高处的木台子和垂下来的绳子
    [2, 6, 17, 2, '#c98d55'], [2, 6, 17, 1, '#8fdc5a'], [3, 8, 15, 1, '#7a5230'], [16, 8, 1, 11, '#6b4a2f'], [16, 11, 1, 1, '#c98d55'], [16, 15, 1, 1, '#c98d55'],
    // 草皮和土
    [0, 20, 48, 6, '#b9783f'], [0, 20, 48, 2, '#7ccf4a'], [0, 22, 48, 1, '#4f9a34'], ...[3, 12, 21, 30, 39].map((dx) => [dx, 24, 4, 1, '#8a5a34'] as Box),
    // 血条、蓝条、经验条
    [0, 26, 48, 4, '#2a2740'], [2, 27, 13, 2, '#f0504f'], [17, 27, 13, 2, '#3f8fe8'], [32, 27, 14, 2, '#55506e'], [32, 27, 9, 2, '#ffd23a'],
  ], x, y)
  // 台子上坐着一只绿水灵
  const squash = Math.floor(t * 3) % 2
  put(ctx, [[1, squash, 6, 4 - squash, '#6fd45a'], [2, squash - 1, 4, 1, '#6fd45a'], [2, squash, 2, 1, '#d4ffb8'], [2, 2, 1, 1, '#241d33'], [5, 2, 1, 1, '#241d33']], x + 6, y + 2)
  // 蓝蜗牛慢吞吞地爬
  const crawl = Math.floor(t * 1.5) % 4
  put(ctx, [[4, 0, 3, 1, '#2f62c4'], [3, 1, 5, 1, '#2f62c4'], [3, 2, 5, 2, '#2f62c4'], [4, 1, 3, 2, '#7fb4ff'], [5, 2, 1, 1, '#2f62c4'], [0, 1, 2, 3, '#a9e27a'], [0, 0, 1, 1, '#a9e27a'], [0, 2, 1, 1, '#241d33'], [0, 4, 8, 1, '#a9e27a']], x + 18 - crawl, y + 16)
  // 弓箭手：绿帽子、小身子大脑袋，脚下是名字框
  put(ctx, [[1, 0, 5, 2, '#3f9a5a'], [0, 2, 7, 1, '#2f7a45'], [1, 3, 5, 3, '#ffdcc4'], [1, 3, 1, 2, '#5a3a24'], [4, 4, 1, 1, '#241d33'], [2, 6, 3, 3, '#ffc22e'], [2, 9, 1, 1, '#3a4a86'], [4, 9, 1, 1, '#3a4a86'], [7, 3, 1, 1, '#8a5a34'], [8, 4, 1, 4, '#8a5a34'], [7, 8, 1, 1, '#8a5a34'], [-1, 11, 9, 2, '#241d33'], [0, 11, 6, 1, '#fff6e6']], x + 5, y + 10)
  const shot = (t % 0.9) / 0.9
  if (shot < 0.45) put(ctx, [[0, 0, 4, 1, '#fff6e6'], [4, 0, 1, 1, '#ffd23a']], x + 15 + shot * 36, y + 16)
  // 橙蘑菇一蹦一蹦靠过来，挨一箭闪一下白
  const hop = Math.round(Math.abs(Math.sin(t * 5)) * 3)
  const hit = shot > 0.45 && shot < 0.6
  const cap = hit ? '#fff6e6' : '#ff9a2e'
  put(ctx, [[1, 0, 8, 1, cap], [0, 1, 10, 3, cap], [2, 1, 2, 2, '#ffd27a'], [7, 2, 2, 1, '#ffd27a'], [2, 4, 6, 4, '#ffe9c2'], [3, 5, 1, 2, '#241d33'], [6, 5, 1, 2, '#241d33']], x + 37 + (hit ? 1 : 0), y + 12 - hop)
  if (shot > 0.45) damage(ctx, t % 1.8 < 0.9 ? '27' : '41', x + 36, y + 8 - (shot - 0.45) * 12)
}

function bedroom(ctx: CanvasRenderingContext2D, t: number, on: boolean, off = 1, pass = 0) {
  const sky = Math.min(DUSK.length - 1, Math.floor(t / 3.2))
  put(ctx, [
    [0, 0, W, H, '#4a3f78'], [0, 0, W, 3, '#3a3160'], [0, FLOOR, W, H - FLOOR, '#8a5a3a'], [0, FLOOR, W, 1, '#a9713f'], [0, FLOOR + 6, W, 1, '#75492d'],
    // 台灯的光
    [2, 22, 26, 38, '#5b4e8c'], [5, 18, 18, 4, '#5b4e8c'],
    // 墙上贴的画
    [77, 14, 8, 11, '#fff6e6'], [78, 16, 6, 4, '#7fc4e8'], [78, 20, 6, 3, '#5fae7d'],
    // 阳台：门框外面是傍晚
    [86, 6, 42, 54, '#7a5230'], [88, 8, 40, 52, DUSK[sky]],
  ])
  // 太阳落下去，星星出来
  if (sky < 3) put(ctx, [[112, 20 + t * 3, 8, 8, '#ffe3a3'], [111, 22 + t * 3, 10, 4, '#ffe3a3']])
  else for (const [x, y] of [[94, 14], [103, 20], [116, 12], [122, 24], [98, 28]]) put(ctx, [[x, y, 1, 1, (Math.floor(t * 2) + x) % 3 ? '#ffe3a3' : '#8ea0e6']])
  // 对面的房子和树，亮着几盏灯
  put(ctx, [[88, 42, 12, 18, '#3a4a86'], [100, 46, 14, 14, '#33407a'], [114, 38, 14, 22, '#3a4a86'], [91, 46, 2, 2, '#ffc22e'], [95, 50, 2, 2, '#ffc22e'], [118, 43, 2, 2, '#ffc22e'], [122, 49, 2, 2, '#ffc22e'], [105, 50, 2, 2, '#ffc22e']])
  // 有人从门口过去：只在墙上落一个影子，桌子电脑挡在影子前面
  if (pass > 0 && pass < 1) {
    const x = Math.round(-20 + pass * 106)
    put(ctx, ([[5, 12, 10, 11, '#3f3569'], [2, 23, 16, 22, '#3f3569'], [4, 45, 5, 15, '#3f3569'], [11, 45, 5, 15, '#3f3569']] as Box[]).map(([bx, y, w, h, c]) => [x + bx, y, Math.min(w, 86 - x - bx), h, c] as Box).filter(([, , w]) => w > 0))
  }
  put(ctx, [
    // 桌子、台灯
    [10, 42, 66, 3, '#c98d55'], [10, 45, 66, 1, '#7a5230'], [13, 46, 3, 14, '#a9713f'], [70, 46, 3, 14, '#a9713f'], [12, 28, 1, 14, '#6f7799'], [8, 25, 10, 4, '#ffc22e'], [9, 40, 7, 2, '#6f7799'],
    // 大脑袋显示器
    [22, 4, 54, 35, '#cfc7b4'], [22, 38, 54, 1, '#a99f8a'], [43, 39, 12, 3, '#a99f8a'], [25, 7, 48, 30, '#17131f'], [72, 37, 2, 1, on ? '#8fdc7a' : '#6f7799'],
  ])
  if (on) game(ctx, 25, 7, t)
  else if (off < 1) put(ctx, [[25 + off * 23, 22, 48 - off * 46, 1, '#fff6e6']])
}

const railing = (ctx: CanvasRenderingContext2D) => put(ctx, [[88, 48, 40, 2, '#c3cbe4'], ...[91, 98, 105, 112, 119, 126].map((x) => [x, 50, 1, 10, '#c3cbe4'] as Box)])
const alarm = (ctx: CanvasRenderingContext2D, x: number, y: number) => put(ctx, [[0, 0, 5, 9, '#ffc22e'], [2, 1, 1, 4, '#c23a3a'], [2, 6, 1, 1, '#c23a3a'], [1, 9, 3, 1, '#ffc22e']], x, y)
/** 从 a 走到 b，走 `for` 秒 */
const slide = (t: number, start: number, lasts: number, a: number, b: number) => a + (b - a) * Math.max(0, Math.min(1, (t - start) / lasts))
const step = (t: number) => Math.floor(t * 9) % 2 === 1

function maple(ctx: CanvasRenderingContext2D, t: number) {
  const [spotted, off, calm, swap, again, turn] = [3, 5.6, 9, 9.8, 11, 14.4]
  const playing = t < off || t > again
  bedroom(ctx, t, playing, (t - off) / 0.25, t < swap ? (t - off - 0.9) / 2.1 : 0)
  const stool = () => put(ctx, [[40, 58, 12, 2, '#c23a3a'], [42, 60, 2, 5, '#6f7799'], [48, 60, 2, 5, '#6f7799']])
  const bounce = Math.floor(t * 6) % 2
  if (t < swap) {
    railing(ctx)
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
const MUM = MUM_FRONT.map((row, y) => (y === 4 ? '.HHSKSSSSKSHH.' : row.replaceAll('r', 'S')))
const EARS = ['.WW....WW.', '.Wp....pW.', '.Wp....pW.', '.Wp....pW.', '.WW....WW.']
/** 还很小的她：睡衣，乱头发 */
const TINY = ['..KKKKK.', '.KKKKKKK', '.KSSSSSK', '.SESSESK', '.SSSSSS.', '..MMMM..', '.MMMMMM.', '.SMMMMS.', '..MMMM..', '..S..S..']

/** 电视里：砖墙，一个小人从左跳到右 */
/** 军训：太阳从左走到右，别人没怎么变，她一格一格黑下去；妈妈举着防晒来了 */
const TANS = ['#ffdcc4', '#f1c6a2', '#e2ad84', '#d1966a', '#bd7f54'] as const
const recruit = (ctx: CanvasRenderingContext2D, x: number, y: number, skin: string, frame: SpriteFrame, long: boolean) => {
  const wear: Record<string, string> = { '#ffdcc4': skin, '#ffc22e': '#5f7a4a', '#fffdf5': '#7d9a5e', '#3a4a86': '#4a6238' }
  for (const [dx, dy, color] of spriteCells(long ? 'nvliu' : 'zhuang', frame, '')) if (color) { ctx.fillStyle = wear[color] ?? (color === '#4fa3d8' ? '#7d9a5e' : color); ctx.fillRect(Math.round(x) + dx, Math.round(y) + dy, 1, 1) }
  put(ctx, [[3, 0, 8, 3, '#5f7a4a'], [2, 3, 10, 1, '#3f5430'], [6, 1, 2, 1, '#f0504f']], x, y)
}
function tan(ctx: CanvasRenderingContext2D, t: number) {
  const [noon, mum, cream] = [7.4, 7.8, 11.4]
  const sun = Math.min(1, t / noon)
  put(ctx, [
    [0, 0, W, H, '#7cc4ee'], [0, 0, W, 10, '#5fb0e4'], [0, 28, W, 18, '#a8dcf5'],
    // 教学楼、一排树、跑道
    [8, 18, 46, 26, '#c9b99a'], [8, 18, 46, 2, '#a8907a'], ...[22, 30, 38].flatMap((y) => [12, 20, 28, 36, 44].map((x) => [x, y, 5, 4, '#5f87a8'] as Box)),
    [62, 32, 14, 12, '#5fae7d'], [78, 28, 16, 16, '#4a9068'], [98, 31, 14, 13, '#5fae7d'], [114, 27, 14, 17, '#4a9068'],
    [0, 44, W, 28, '#c2694a'], [0, 44, W, 1, '#fff6e6'], [0, 54, W, 1, '#d98a68'], [0, 65, W, 1, '#d98a68'],
  ])
  const [sx, sy] = [6 + sun * 100, 17 - Math.sin(sun * Math.PI) * 14]
  put(ctx, [[2, 0, 9, 13, '#ffe39a'], [0, 2, 13, 9, '#ffe39a'], [2, 2, 9, 9, '#fff1c0']], sx, sy)
  if (Math.floor(t * 3) % 2) put(ctx, [[6, -3, 1, 2, '#ffe39a'], [6, 14, 1, 2, '#ffe39a'], [-3, 6, 2, 1, '#ffe39a'], [14, 6, 2, 1, '#ffe39a']], sx, sy)
  const deep = Math.min(TANS.length - 1, Math.floor(sun * TANS.length))
  const march: SpriteFrame = t < noon ? (Math.floor(t * 3) % 2 ? 'right1' : 'right0') : 'stand'
  for (const x of [8, 26, 62]) recruit(ctx, x, 46, TANS[Math.min(1, deep)], march, false)
  recruit(ctx, 44, 46, TANS[deep], march, true)
  if (t < mum) return
  const x = slide(t, mum, 0.8, 130, 82)
  rows(ctx, MUM, x, 48 - (t < mum + 0.8 && step(t) ? 1 : 0))
  // 一管防晒，挤到她脸上
  put(ctx, [[0, 0, 6, 9, '#fff6e6'], [0, 3, 6, 3, '#ff9d4d'], [1, -2, 4, 2, '#4fa3d8']], x - 7, 50)
  if (t > cream) put(ctx, [[47, 53, 2, 2, '#fffdf5'], [53, 53, 2, 2, '#fffdf5'], [50, 50, 2, 1, '#fffdf5'], [50, 55, 2, 1, '#fffdf5']])
}

/** 一只张开的小手：亮到第几根手指 */
const hand = (ctx: CanvasRenderingContext2D, x: number, y: number, lit: number, flip: boolean) => {
  const fingers: readonly Box[] = [[0, 9, 4, 3, ''], [4, 1, 3, 9, ''], [8, 0, 3, 10, ''], [12, 1, 3, 9, ''], [16, 4, 3, 7, '']]
  const place = ([fx, fy, w, h]: Box, color: string): Box => [flip ? 19 - fx - w : fx, fy, w, h, color]
  put(ctx, [place([4, 9, 15, 9, ''], '#f0b896'), place([6, 18, 10, 2, ''], '#f0b896')], x, y)
  // 从大拇指数起；第二只手反过来接着数
  fingers.forEach((finger, i) => put(ctx, [place(finger, i < lit ? '#ffe3a3' : '#7d6a94')], x, y - (i === lit - 1 ? 1 : 0)))
}
/** 产房：她背着书包进来，趴在摇篮边一根一根地数 */
function fingers(ctx: CanvasRenderingContext2D, t: number) {
  const [came, first, each, extra] = [1.6, 3.2, 0.52, 9]
  put(ctx, [
    [0, 0, W, H, '#8fc3c9'], [0, 0, W, 3, '#6fa6ad'], [0, 40, W, 3, '#6fa6ad'], [0, FLOOR - 2, W, 14, '#c9b99a'], [0, FLOOR - 2, W, 1, '#e8d9b8'],
    // 窗、病床、枕头
    [96, 7, 24, 20, '#fff6e6'], [98, 9, 20, 16, '#ffd9a0'], [107, 9, 2, 16, '#fff6e6'],
    [84, 44, 44, 14, '#fff6e6'], [84, 50, 44, 8, '#a8dcf5'], [82, 38, 3, 24, '#a9b1c9'], [110, 38, 18, 8, '#fffdf5'],
  ])
  rows(ctx, MUM.slice(0, 9), 112, 33)
  // 摇篮：轻轻地晃
  const rock = Math.floor(t * 1.4) % 2
  put(ctx, [[0, 0, 24, 11, '#c98d55'], [0, 0, 24, 2, '#e8b27a'], [2, 11, 2, 4, '#7a5230'], [20, 11, 2, 4, '#7a5230'], [-1, 14, 26, 2, '#7a5230'], [3, -5, 9, 6, '#ffdcc4'], [3, -6, 8, 2, '#241d33'], [5, -2, 1, 1, '#241d33'], [9, -2, 1, 1, '#241d33'], [12, -3, 10, 4, '#a8dcf5']], 50 + rock, 46)
  const scared = t > extra + 2.4
  const x = scared ? slide(t, extra + 2.4, 0.4, 34, 26) : slide(t, 0.2, came, -14, 34)
  sister(ctx, t < came + 0.2 ? (step(t) ? 'right1' : 'right2') : scared ? 'jump' : 'right0', x, 45 - (scared && t < extra + 2.8 ? 4 : 0))
  put(ctx, [[0, 0, 4, 7, '#f0504f'], [0, 2, 4, 1, '#a8323c']], x, 54)
  if (t < first - 0.6) return
  const count = Math.max(0, Math.min(10, Math.floor((t - first) / each) + 1))
  put(ctx, [[33, 5, 58, 28, '#33285a'], [35, 3, 54, 32, '#33285a'], [54, 35, 3, 3, '#33285a'], [57, 38, 2, 2, '#33285a']])
  hand(ctx, 40, 10, Math.min(5, count), true)
  hand(ctx, 65, 10, Math.max(0, count - 5), false)
  // 十一指：只在他嘴里长出来过
  if (t > extra && t < extra + 2.4 && Math.floor(t * 5) % 2) put(ctx, [[85, 13, 3, 8, '#f0504f']])
}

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
  'school-tan': { seconds: 14, say: [[7.9, 11.2], [11.4, 13.6]], paint: tan },
  'count-fingers': { seconds: 14, say: [[1.8, 3.2], [3.2, 8.9], [9, 11.3], [11.4, 13.6]], paint: fingers },
  'nes-night': { seconds: 14, paint: nes },
  'apricot-yard': { seconds: 14, paint: yard },
}
