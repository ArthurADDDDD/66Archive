import { EASY, FLAT, type Ground } from './walk-terrain'

/**
 * 跳：轻点一下小跳，按住跳得更高，在空中还能再跳一次。
 * 单位是格和秒，`y` 是脚离路面最低处几格（有坡的地方，站着不动也不是 0）。台子只从上往下接得住人：从底下走过去、跳上去都不会撞着。
 */

/** 能站人的地方：`from`～`to` 是左右两头在路上第几格，`top` 离地几格 */
export type Ledge = { id: string; from: number; to: number; top: number }
/** 悬着的东西，头能顶到：`bottom` 是它的底离地几格 */
export type Block = { id: string; from: number; to: number; bottom: number }
/** 踩一下会把人弹起来的 */
export type Bouncy = { id: string; from: number; to: number; top: number }
export type LeapWorld = { ledges: readonly Ledge[]; blocks: readonly Block[]; bouncy: readonly Bouncy[]; /** 那一格的地面多高，不写就是平的 */ ground?: Ground }

export type Leap = { y: number; vy: number; jumps: number; pressed: boolean; airborne: boolean; perch: Ledge | null; bumped: Set<string> }
export type LeapEvent = { kind: 'land'; ledge: Ledge | null; fell: number } | { kind: 'bump' | 'bounce'; id: string }

/** 她站着有多高 */
export const HEAD = 17
/** 脚的半宽：边上露出半只脚也站得住 */
const FOOT = 3
/** 头的半宽 */
const BROW = 5
const [FIRST, SECOND, BOUNCE] = [92, 86, 98]
/** 往上走的时候：按着键慢慢减速，松开就很快停住；往下掉又是另一个快慢 */
const [HELD, CUT, FALL] = [220, 640, 430]
const TERMINAL = 150
const STEP = 1 / 120

export const standing = (): Leap => ({ y: 0, vy: 0, jumps: 0, pressed: false, airborne: false, perch: null, bumped: new Set() })

/** 按下去。返回这是第几跳，跳不了就是 0 */
export function press(leap: Leap): 0 | 1 | 2 {
  if (leap.jumps >= 2) return 0
  leap.jumps += 1
  leap.vy = leap.jumps === 1 ? FIRST : SECOND
  leap.pressed = true
  leap.airborne = true
  leap.perch = null
  leap.bumped.clear()
  return leap.jumps as 1 | 2
}

export function release(leap: Leap): void {
  leap.pressed = false
}

/** 从站着的台子上往下跳一层；站在地上就没有下一层。返回下没下 */
export function sink(leap: Leap): boolean {
  if (leap.airborne || !leap.perch) return false
  Object.assign(leap, { perch: null, airborne: true, vy: 0, jumps: 1, y: leap.perch.top - 0.01 })
  return true
}

/** 走出了台子的边：开始往下掉，空中还能跳一次 */
export function stepOff(leap: Leap, x: number): boolean {
  const { perch } = leap
  if (leap.airborne || !perch || (x >= perch.from - FOOT && x <= perch.to + FOOT)) return false
  leap.perch = null
  leap.airborne = true
  leap.vy = 0
  leap.jumps = 1
  return true
}

/** 走着的时候跟着地面上下：坎迈得上去；往下太陡就掉下去。返回有没有动 */
export function tread(leap: Leap, floor: number): 'fell' | 'moved' | null {
  if (leap.airborne) return null
  if (leap.perch) {
    if (floor <= leap.perch.top) return null
  } else if (floor === leap.y) return null
  else if (floor < leap.y - EASY) {
    Object.assign(leap, { airborne: true, vy: 0, jumps: 1 })
    return 'fell'
  }
  leap.perch = null
  leap.y = floor
  return 'moved'
}

/** 往前走 `dt` 秒，`x` 是她这会儿在第几格；返回这期间碰上的事 */
export function advance(leap: Leap, dt: number, x: number, world: LeapWorld): LeapEvent[] {
  const events: LeapEvent[] = []
  const floor = (world.ground ?? FLAT)(x)
  for (let left = Math.min(dt, 0.1); left > 1e-6 && leap.airborne; left -= STEP) {
    const slice = Math.min(STEP, left)
    const was = leap.y
    leap.vy = Math.max(-TERMINAL, leap.vy - (leap.vy > 0 ? (leap.pressed ? HELD : CUT) : FALL) * slice)
    leap.y += leap.vy * slice
    if (leap.vy > 0) {
      // 边往上跳边撞上坡：贴着坡面接着往上
      leap.y = Math.max(leap.y, floor)
      // 两块挨着都够得着的时候，算头正对着的那一块
      const hit = world.blocks
        .filter((block) => was + HEAD <= block.bottom && leap.y + HEAD > block.bottom && x > block.from - BROW && x < block.to + BROW)
        .sort((a, b) => a.bottom - b.bottom || Math.abs(x - (a.from + a.to) / 2) - Math.abs(x - (b.from + b.to) / 2))[0]
      if (!hit) continue
      leap.y = hit.bottom - HEAD
      leap.vy = -20
      if (leap.bumped.has(hit.id)) continue
      leap.bumped.add(hit.id)
      events.push({ kind: 'bump', id: hit.id })
      continue
    }
    const crossed = (top: number) => was >= top && leap.y <= top
    const soft = world.bouncy.find((one) => crossed(one.top) && x > one.from - FOOT && x < one.to + FOOT)
    if (soft) {
      leap.y = soft.top
      leap.vy = BOUNCE
      leap.jumps = 1
      leap.bumped.clear()
      events.push({ kind: 'bounce', id: soft.id })
      continue
    }
    const ledge = world.ledges.filter((one) => crossed(one.top) && x >= one.from - FOOT && x <= one.to + FOOT).sort((a, b) => b.top - a.top)[0] ?? null
    if ((!ledge || ledge.top < floor) && leap.y > floor) continue
    const fell = -leap.vy
    const on = ledge && ledge.top >= floor ? ledge : null
    Object.assign(leap, { y: on?.top ?? floor, vy: 0, jumps: 0, airborne: false, perch: on })
    events.push({ kind: 'land', ledge: on, fell })
  }
  return events
}
