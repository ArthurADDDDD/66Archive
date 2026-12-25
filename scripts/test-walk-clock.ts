/** 首页小游戏的秒表：只数动手玩的时间；一遍一条；走完了记下用时，再走就是第二遍 */
import assert from 'node:assert/strict'
import { createWalkClock, IDLE_MS, parsePlay, type WalkPlay } from '../src/lib/walk-clock'

const box = (kept: Record<string, string> = {}) => ({ kept, getItem: (key: string) => kept[key] ?? null, setItem: (key: string, value: string) => { kept[key] = value } })
let time = 0
let ids = 0
const sent: WalkPlay[] = []
const make = (tab = box(), disk = box()) => createWalkClock({ tab, disk, now: () => time, makeId: () => `${'a'.repeat(15)}${ids++}`, eggs: () => 4, send: (play) => { sent.push(play) } })
/** 玩这么多秒，一直按着键 */
const play = (clock: ReturnType<typeof make>, seconds: number, watching = true, stirring = true) => { for (let i = 0; i < seconds; i++) { if (stirring) clock.stir(); time += 1000; clock.tick(watching) } }

const [tab, disk] = [box(), box()]
const clock = make(tab, disk)
play(clock, 10)
clock.report()
assert.equal(sent.length, 0, '没迈步，不算玩')
clock.begin()
play(clock, 2)
clock.report()
assert.equal(sent.length, 0, '碰一下就走的不算')
play(clock, 18)
clock.reach(3, 'door-156277')
clock.reach(1, 'journey-video-2013')
clock.report()
assert.deepEqual(sent.at(-1), { id: 'aaaaaaaaaaaaaaa0', lap: 1, seconds: 20, finish: null, step: 3, stop: 'door-156277', eggs: 4 })
clock.report()
assert.equal(sent.length, 1, '没变就不重复报')
play(clock, 30, false)
clock.report()
assert.equal(sent.length, 1, '不在眼前的时间不算')
play(clock, 200, true, false)
const idle = IDLE_MS / 1000
clock.report()
assert.ok((sent.at(-1)?.seconds ?? 0) <= 20 + idle, `停手半分钟以后不算：${sent.at(-1)?.seconds}`)
const before = sent.at(-1)?.seconds ?? 0
time += 3_600_000
clock.stir()
clock.tick(true)
clock.report()
assert.ok((sent.at(-1)?.seconds ?? 0) - before <= 2, '电脑睡了一小时，不算一小时')
const steady = sent.length
play(clock, 130)
assert.equal(sent.length, steady + 2, '一直玩着，一分钟报一次')

// 刷新：接着数，还是同一遍
const back = make(tab, disk)
play(back, 10)
back.finish()
const done = sent.at(-1)
assert.equal(done?.id, 'aaaaaaaaaaaaaaa0')
assert.equal(done?.finish, done?.seconds)
play(back, 5)
back.finish()
back.report()
assert.equal(sent.at(-1)?.finish, done?.finish, '到了最后一幕，用时就定下来了')
assert.ok((sent.at(-1)?.seconds ?? 0) > (done?.seconds ?? 0), '在最后一幕接着玩，总时长还在走')

// 从头再走：第二遍；关掉标签页改天再来：也是接着往上数
back.again()
back.begin()
play(back, 5)
back.report()
assert.equal(sent.at(-1)?.lap, 2)
assert.notEqual(sent.at(-1)?.id, done?.id)
const later = make(box(), disk)
later.begin()
play(later, 5)
later.report()
assert.equal(sent.at(-1)?.lap, 2, '第二遍没走完，再来还是第二遍')
// 以前就走完过的人
const veteran = make(box(), box({ '66archive:walk:done:v1': '{}' }))
veteran.begin()
play(veteran, 5)
veteran.report()
assert.equal(sent.at(-1)?.lap, 2)

assert.equal(parsePlay('{"id":"x"}'), null)
assert.equal(parsePlay('坏的'), null)
console.log('walk clock ok')
