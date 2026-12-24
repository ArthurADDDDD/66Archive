import assert from 'node:assert/strict'
import { BREATH, createTurns, LONGEST, TOO_FAR } from '../src/lib/walk-turns'

/** 谁先说、谁后说，见 walk-turns */

let now = 0
let ids = 0
let jobs: { id: number; at: number; run: () => void }[] = []
const clock = { set: (run: () => void, ms: number) => { jobs.push({ id: ++ids, at: now + ms, run }); return ids }, clear: (id: number) => { jobs = jobs.filter((job) => job.id !== id) } }
const pass = (ms: number) => {
  const end = now + ms
  for (;;) {
    const job = jobs.filter((one) => one.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0]
    if (!job) break
    jobs = jobs.filter((one) => one !== job)
    now = job.at
    job.run()
  }
  now = end
}
const said: string[] = []
let [x, held, air] = [0, false, false]
const turns = createTurns({ where: () => x, grounded: () => !air, hold: (on) => { held = on } }, clock)
const line = (name: string, ms: number, more = {}) => ({ run: (done: () => void) => { said.push(name); clock.set(done, ms) }, ...more })

// 一个说完下一个才开口；说的时候站住，说完放开
turns.take(line('一', 1000))
turns.take(line('二', 1000))
assert.deepEqual([said.join(), held], ['一', true])
pass(1000)
assert.deepEqual([said.join(), held], ['一', false])
pass(BREATH)
assert.deepEqual([said.join(), held], ['一,二', true])
pass(1000)
assert.equal(held, false)
pass(BREATH)
// 冒一颗心不用停
turns.take(line('心', 500, { free: true }))
assert.equal(held, false)
pass(500 + BREATH)
// 跳在半空：先落地再说
air = true
turns.take(line('落地', 300))
assert.equal(said.at(-1), '心')
pass(200)
air = false
pass(60)
assert.deepEqual([said.at(-1), held], ['落地', true])
// 轮到的时候已经走远了：当没说过
let missed = 0
turns.take(line('太远', 300, { miss: () => { missed += 1 } }))
x = TOO_FAR + 1
pass(300 + BREATH)
assert.deepEqual([said.at(-1), missed, held], ['落地', 1, false])
// 说的人忘了收尾，也不会一直站着
turns.take({ run: () => { said.push('卡住') } })
assert.equal(held, true)
pass(LONGEST)
assert.equal(held, false)
pass(BREATH)
// 清场：排着的都作废，晚到的收尾不算数
let late = () => {}
turns.take({ run: (done) => { late = done } })
turns.take(line('作废', 300, { miss: () => { missed += 1 } }))
turns.clear()
assert.deepEqual([held, missed, turns.busy()], [false, 2, false])
turns.take(line('新的', 300))
late()
assert.deepEqual([said.at(-1), held], ['新的', true])
pass(300 + BREATH)
// 等过了头：先把那一段收掉，再放开；正常说完的不收
let landed = 0
turns.take({ run: () => {}, most: 500, late: () => { landed += 1 } })
pass(500)
assert.deepEqual([landed, held], [1, false])
pass(BREATH)
turns.take(line('按时', 300, { most: 500, late: () => { landed += 1 } }))
pass(900 + BREATH)
assert.equal(landed, 1)
// 最要紧的插到最前面：正说着的掐掉，排着的收掉，都不算漏听；接着就站住说它，前一段晚到的收尾不会把她放开
const dropped: string[] = []
let tail = () => {}
turns.take({ run: (done) => { said.push('电话'); tail = done }, drop: () => dropped.push('电话'), miss: () => dropped.push('漏了电话') })
turns.take(line('排着', 300, { drop: () => dropped.push('排着'), miss: () => dropped.push('漏了排着') }))
turns.first(line('要紧', 1000))
assert.deepEqual([dropped.join(), said.at(-1), held], ['电话,排着', '要紧', true])
tail()
pass(500)
assert.deepEqual([said.at(-1), held, turns.busy()], ['要紧', true, true])
pass(500)
assert.deepEqual([held, turns.busy()], [false, false])
pass(BREATH)
// 没人在说的时候，和普通排队一样；在半空就等落地
air = true
turns.first(line('空中', 300))
assert.equal(said.at(-1), '要紧')
air = false
pass(60)
assert.deepEqual([said.at(-1), held], ['空中', true])
pass(300 + BREATH)
// 离开这一页：再来的不接；回来又能说
turns.close()
turns.take(line('走了以后', 300, { miss: () => { missed += 1 } }))
turns.first(line('走了以后', 300, { miss: () => { missed += 1 } }))
turns.cut(() => { said.push('走了以后') })
assert.deepEqual([said.at(-1), missed, held], ['空中', 4, false])
turns.open()
turns.take(line('回来', 300))
assert.equal(said.at(-1), '回来')

console.log('test-walk-turns ok')
