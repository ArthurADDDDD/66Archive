import assert from 'node:assert/strict'
import { nextScrollDockState, SCROLL_DOCK_INITIAL, type ScrollDockInput, type ScrollDockState } from '../src/lib/scroll-dock'

const base: ScrollDockInput = { dy: 0, scrollY: 1000, viewportHeight: 800, documentHeight: 5000, locked: false }
const step = (s: ScrollDockState, o: Partial<ScrollDockInput>) => nextScrollDockState(s, { ...base, ...o })

// 向下累计超过阈值收起（分多次累计）
let s = step(SCROLL_DOCK_INITIAL, { dy: 10, scrollY: 1010 })
assert.equal(s.hidden, false)
s = step(s, { dy: 10, scrollY: 1020 })
assert.equal(s.hidden, false)
s = step(s, { dy: 10, scrollY: 1030 })
assert.equal(s.hidden, true)

// 小抖动不收：下 10 上 10 反复
s = SCROLL_DOCK_INITIAL
for (let i = 0; i < 10; i++) {
  s = step(s, { dy: 10, scrollY: 1010 })
  s = step(s, { dy: -10, scrollY: 1000 })
}
assert.equal(s.hidden, false)

// 已收起时小幅回抖不出现
s = { hidden: true, acc: 40 }
s = step(s, { dy: -10 })
assert.equal(s.hidden, true)

// 向上累计超过阈值出现
s = step(s, { dy: -10 })
s = step(s, { dy: -10 })
assert.equal(s.hidden, false)

// 页顶出现
assert.equal(step({ hidden: true, acc: 100 }, { dy: 30, scrollY: 40 }).hidden, false)
// 页底出现
assert.equal(step({ hidden: true, acc: 100 }, { dy: 30, scrollY: 4150 }).hidden, false)

// 锁定时不收起，且立即出现
assert.equal(step(SCROLL_DOCK_INITIAL, { dy: 200, locked: true }).hidden, false)
assert.equal(step({ hidden: true, acc: 100 }, { dy: 0, locked: true }).hidden, false)

// 停止滚动（dy=0）不改变状态
const hiddenState: ScrollDockState = { hidden: true, acc: 60 }
assert.deepEqual(step(hiddenState, { dy: 0 }), hiddenState)
const shownState: ScrollDockState = { hidden: false, acc: -60 }
assert.deepEqual(step(shownState, { dy: 0 }), shownState)

console.log('scroll-dock: ok')
