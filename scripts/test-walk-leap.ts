import assert from 'node:assert/strict'
import { advance, HEAD, press, release, standing, stepOff, type LeapWorld } from '../src/lib/walk-leap'

const EMPTY: LeapWorld = { ledges: [], blocks: [], bouncy: [] }

/** 按住 `hold` 秒再松手，到了 `again` 秒再按一次；返回最高到哪、多久落地 */
function jump(hold: number, again?: number, world = EMPTY, x = 0, fps = 60) {
  const leap = standing()
  assert.equal(press(leap), 1)
  let [top, time] = [0, 0]
  const events: string[] = []
  while (leap.airborne && time < 5) {
    if (time >= hold && again === undefined) release(leap)
    if (again !== undefined && time >= again && leap.jumps === 1) press(leap)
    for (const event of advance(leap, 1 / fps, x, world)) events.push(event.kind === 'land' ? `land:${event.ledge?.id ?? 'ground'}` : `${event.kind}:${event.id}`)
    time += 1 / fps
    top = Math.max(top, leap.y)
  }
  return { top, time, events, leap }
}

const tap = jump(0.05)
const held = jump(1)
const twice = jump(1, 0.4)
assert.ok(tap.top > 6 && tap.top < 12, `轻点跳 ${tap.top}`)
assert.ok(held.top > tap.top * 1.6, `按住要明显更高：${tap.top} → ${held.top}`)
assert.ok(twice.top > held.top + 10, `二段跳再高一截：${twice.top}`)
assert.deepEqual(held.events, ['land:ground'])
assert.equal(held.leap.y, 0)

// 快慢机器上一样高
for (const fps of [30, 60, 120, 144]) assert.ok(Math.abs(jump(1, undefined, EMPTY, 0, fps).top - held.top) < 1.2, `${fps} 帧`)

// 空中只能再跳一次
const leap = standing()
assert.deepEqual([press(leap), press(leap), press(leap)], [1, 2, 0])

// 台子：从底下穿过去，落下来站住；走出边就往下掉，还能救一次
const world: LeapWorld = { ledges: [{ id: 'low', from: 0, to: 20, top: 12 }, { id: 'high', from: 0, to: 20, top: 28 }], blocks: [], bouncy: [] }
const up = jump(1, undefined, world, 10)
assert.deepEqual(up.events, ['land:low'])
assert.equal(up.leap.y, 12)
assert.deepEqual(jump(1, 0.4, world, 10).events, ['land:high'])
assert.equal(stepOff(up.leap, 22), false)
assert.equal(stepOff(up.leap, 24), true)
assert.equal(press(up.leap), 2)
assert.equal(press(up.leap), 0)

// 顶到悬着的箱子：算一下，立刻往下掉；不在底下就碰不到
const box: LeapWorld = { ledges: [], blocks: [{ id: 'box', from: 0, to: 14, bottom: 29 }], bouncy: [] }
const bump = jump(1, undefined, box, 7)
assert.deepEqual(bump.events, ['bump:box', 'land:ground'])
assert.ok(bump.top <= 29 - HEAD + 0.01)
assert.deepEqual(jump(1, undefined, box, 40).events, ['land:ground'])
assert.deepEqual(jump(0.1, undefined, box, 7).events, ['bump:box', 'land:ground'], '平常按一下就够得着')

// 两块挨着、都够得着：算头正对着的那一块，不看谁排在前面
const pair: LeapWorld = { ledges: [], blocks: [{ id: 'a', from: 0, to: 14, bottom: 29 }, { id: 'b', from: 16, to: 30, bottom: 29 }], bouncy: [] }
assert.deepEqual(jump(1, undefined, pair, 17).events, ['bump:b', 'land:ground'])
assert.deepEqual(jump(1, undefined, pair, 13).events, ['bump:a', 'land:ground'])

// 踩到软的会弹起来
const soft = standing()
press(soft)
const seen: string[] = []
for (let i = 0; i < 200 && seen.length < 1; i++) for (const event of advance(soft, 1 / 60, 5, { ledges: [], blocks: [], bouncy: [{ id: 'slime', from: 0, to: 12, top: 8 }] })) seen.push(event.kind)
assert.deepEqual(seen, ['bounce'])
assert.ok(soft.vy > 0)

console.log(`跳跃：轻点 ${tap.top.toFixed(1)} 格，按住 ${held.top.toFixed(1)} 格（${held.time.toFixed(2)} 秒），二段跳 ${twice.top.toFixed(1)} 格`)
