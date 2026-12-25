import assert from 'node:assert/strict'
import { advance, standing } from '../src/lib/walk-leap'
import { feetOf, flingOf, HIGH, pump, reachOf, seated, sway, TOP } from '../src/lib/walk-swing'

/** 动森那架秋千：会不会荡、荡不荡得过头、飞出去落在哪。见 walk-swing */

const FRAME = 1 / 60
const deg = (a: number) => (a * 180) / Math.PI
/** 荡 `seconds` 秒，`when` 说这一帧按不按 */
function swingFor(seconds: number, when: (a: number, v: number, t: number) => boolean) {
  const swing = seated()
  let [best, highAt, presses] = [0, Infinity, 0]
  for (let t = 0; t < seconds; t += FRAME) {
    if (when(swing.a, swing.v, t)) { pump(swing, 1); presses += 1 }
    sway(swing, FRAME)
    assert.ok(Math.abs(swing.a) <= TOP + 0.02, `荡过头了：${deg(swing.a).toFixed(0)}°`)
    best = Math.max(best, Math.abs(swing.a))
    if (reachOf(swing) > HIGH) highAt = Math.min(highAt, t)
  }
  return { swing, best, highAt, presses }
}

// 坐下就轻轻晃着；没人推，慢慢停
const idle = swingFor(20, () => false)
assert.ok(deg(idle.best) > 3 && deg(idle.best) < 15 && reachOf(idle.swing) < idle.best * 0.4)

// 每次荡过最底下按一下：几下就能飞；不看节奏乱按也荡得起来，只是慢一点
let last = 0
const timed = swingFor(12, (a, _, t) => { const now = Math.sign(a) !== Math.sign(last) && t > 0.2; last = a; return now })
let next = 0.3
const mash = swingFor(12, (_, __, t) => { if (t < next) return false; next += 0.37; return true })
assert.ok(timed.highAt < 5 && deg(timed.best) > 68, `踩着点按：${timed.highAt.toFixed(1)}s，最高 ${deg(timed.best).toFixed(0)}°`)
assert.ok(mash.highAt < 6 && deg(mash.best) > 55, `乱按：${mash.highAt.toFixed(1)}s，最高 ${deg(mash.best).toFixed(0)}°`)

// 飞出去：越高越远，但不会一下子飞过后面那一站；朝反方向荡的时候跳，飞不远
const PACE = 42
const flight = (a: number, v: number, way: -1 | 1) => {
  const { dx, up, vy, boost } = flingOf({ a, v }, way)
  const leap = Object.assign(standing(), { y: up, vy, jumps: 1, pressed: true, airborne: true })
  let [t, top] = [0, up]
  while (leap.airborne && t < 5) { advance(leap, FRAME, 0, { ledges: [], blocks: [], bouncy: [] }); top = Math.max(top, leap.y); t += FRAME }
  return { far: dx * way + PACE * boost * t, top }
}
const [soft, big, wrong] = [flight(0, 0.6, 1), flight(0.5, 4.2, 1), flight(0.5, -4.2, 1)]
assert.ok(big.far > soft.far * 1.5 && big.far > wrong.far * 1.3, `${soft.far.toFixed(0)} ${big.far.toFixed(0)} ${wrong.far.toFixed(0)}`)
assert.ok(big.far < 95 && big.top < 50 && soft.top > 8, `飞 ${big.far.toFixed(0)} 格远、${big.top.toFixed(0)} 格高`)
assert.ok(Math.abs(flight(-0.5, -4.2, -1).far - big.far) < 1e-6, '往两边飞一样远')

// 坐在椅子上，脚一直离地
for (let a = -TOP; a <= TOP; a += 0.05) assert.ok(feetOf({ a, v: 0 }).up >= 6)

console.log(`test-walk-swing ok（踩点 ${timed.highAt.toFixed(1)}s 能飞，最远 ${big.far.toFixed(0)} 格、最高 ${big.top.toFixed(0)} 格）`)
