import type { Rect } from './walk-art'
import { SWING_SEAT } from './walk-isle'

/**
 * 动森院子里那架秋千椅（画在 walk-isle）：坐上去，按一下荡一下，顺着劲按荡得更高；荡起来的时候往前走，就从椅子上飞出去。
 * 她院里真有这么一架，见 2020.03.24 那场录像 560 秒。
 * 单位是格、秒、弧度；角度往右为正。只算不画布以外的东西，测试也用这一份。
 */

/** 横梁上拴绳子的地方离地几格、绳子到椅面多长、坐着的时候脚离椅面几格 */
export const HANG = 26
const ROPE = 15
const LEGS = 5
/** 越大荡得越快；每秒慢下来多少；按一下加多少；最高荡到多少度 */
const [PULL, DRAG, PUSH] = [13.5, 0.2, 0.9]
export const TOP = (74 * Math.PI) / 180
/** 荡过这么高，就飞得远了 */
export const HIGH = (42 * Math.PI) / 180
const STEP = 1 / 120

export type Swing = { a: number; v: number }
export const seated = (): Swing => ({ a: 0, v: 0.55 })

/** 这会儿的劲够荡到多高 */
export const reachOf = ({ a, v }: Swing) => Math.acos(Math.max(-1, Math.cos(a) - (v * v) / 2 / PULL))

/** 过了 `dt` 秒 */
export function sway(swing: Swing, dt: number): void {
  for (let left = Math.min(dt, 0.1); left > 1e-6; left -= STEP) {
    const slice = Math.min(STEP, left)
    swing.v += (-PULL * Math.sin(swing.a) - DRAG * swing.v) * slice
    swing.a += swing.v * slice
  }
}

/** 按了一下：顺着这会儿的方向推一把，在最底下推最管用；停着就朝 `way` 起步 */
export function pump(swing: Swing, way: -1 | 1): void {
  const going = Math.abs(swing.v) > 0.12 ? Math.sign(swing.v) : Math.abs(swing.a) > 0.05 ? -Math.sign(swing.a) : way
  swing.v += going * PUSH * (0.35 + 0.65 * Math.cos(swing.a) ** 2)
  const most = Math.sqrt(Math.max(0, 2 * PULL * (Math.cos(swing.a) - Math.cos(TOP))))
  swing.v = Math.max(-most, Math.min(most, swing.v))
}

/** 她的脚离横梁正下方几格、离地几格 */
export const feetOf = ({ a }: Swing) => ({ dx: ROPE * Math.sin(a), up: HANG - ROPE - LEGS + ROPE * (1 - Math.cos(a)) })

/** 朝 `way` 跳下来：荡得越高、正好往那边荡，飞得越高越远。`boost` 是飞的时候比走路快几倍 */
export function flingOf(swing: Swing, way: -1 | 1): { dx: number; up: number; vy: number; boost: number } {
  const zest = Math.max(0, Math.min(1, reachOf(swing) / TOP)) * (swing.v * way > -0.4 ? 1 : 0.35)
  return { ...feetOf(swing), vy: 46 + 74 * zest, boost: 1 + 0.75 * zest }
}

/** 画布多大，横梁在画布的哪儿 */
export const SWING_W = 60
export const SWING_H = 40
const [PIVOT_X, PIVOT_Y] = [SWING_W / 2, 12]
/** 画布底边比地面低几格 */
export const SWING_SINK = SWING_H - PIVOT_Y - HANG

/** 椅子一格一格的颜色，从横梁那一点算起 */
const cells = (() => {
  const map = new Map<string, string>()
  for (const [x, y, w, h, color] of SWING_SEAT as readonly Rect[]) for (let i = 0; i < w; i += 1) for (let j = 0; j < h; j += 1) map.set(`${x + i - 15},${y + j - 2}`, color)
  return map
})()

/** 整架椅子绕着横梁转过去。每一格反过来找它原来在哪儿，转到哪儿都没有洞 */
export function paintSwing(ctx: CanvasRenderingContext2D, { a }: Swing): void {
  ctx.clearRect(0, 0, SWING_W, SWING_H)
  const [sin, cos] = [Math.sin(a), Math.cos(a)]
  for (let y = 0; y < SWING_H; y += 1) for (let x = 0; x < SWING_W; x += 1) {
    const [dx, dy] = [x + 0.5 - PIVOT_X, y + 0.5 - PIVOT_Y]
    const color = cells.get(`${Math.floor(dx * cos - dy * sin)},${Math.floor(dx * sin + dy * cos)}`)
    if (color) { ctx.fillStyle = color; ctx.fillRect(x, y, 1, 1) }
  }
}
