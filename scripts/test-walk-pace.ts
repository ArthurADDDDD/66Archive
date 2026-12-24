import assert from 'node:assert/strict'
import { CALM, createPace, WINDOW, type Pace } from '../src/lib/walk-pace'

/** 掉帧时自动收一点背景动静，见 walk-pace */

/** 走 `frames` 帧，每一帧隔多久由 `ms` 说；返回档位怎么变的 */
const run = (pace: ReturnType<typeof createPace>, frames: number, ms: (i: number) => number) => {
  const out: Pace[] = []
  for (let i = 0; i < frames; i++) { const next = pace.tick(ms(i)); if (next !== null) out.push(next) }
  return out
}
const FINE = () => 16.7
const JERKY = (i: number) => (i % 2 ? 33 : 17)

// 稳稳当当的不动；偶尔卡一下、切出去再回来也不动
assert.deepEqual(run(createPace(), 3000, FINE), [])
assert.deepEqual(run(createPace(), 3000, (i) => (i % 40 === 0 ? 120 : 16.7)), [])
assert.deepEqual(run(createPace(), 3000, (i) => (i % 100 === 0 ? 5000 : 16.7)), [])
// 120 帧的屏幕掉到 60 帧，也不算慢
assert.deepEqual(run(createPace(), 3000, () => 16.7), [])
// 一直掉帧：连着两次才收一档，最多收到 2
assert.deepEqual(run(createPace(), WINDOW * 2, JERKY), [])
assert.deepEqual(run(createPace(), WINDOW * 20, JERKY), [1, 2])
// 内存小、核少的少等一次
assert.deepEqual(run(createPace(true), WINDOW + 8, JERKY), [1])
// 缓过来了放回一档；又不行就收回去，不再来回试
const pace = createPace()
assert.deepEqual(run(pace, WINDOW * 3, JERKY), [1])
assert.deepEqual(run(pace, WINDOW * (CALM + 1), FINE), [0])
assert.deepEqual(run(pace, WINDOW * 3, JERKY), [1])
assert.deepEqual(run(pace, WINDOW * CALM * 4, FINE), [])
// 刚起步那几帧不算
const fresh = createPace(true)
for (let i = 0; i < 40; i++) { fresh.start(); assert.deepEqual(run(fresh, 8, () => 60), []) }

console.log('test-walk-pace ok')
