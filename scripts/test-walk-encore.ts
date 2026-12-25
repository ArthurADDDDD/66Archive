/** 路上「再来一遍」：挑哪一样、什么时候才问；E 键遇上抱着狗的时候归谁 */
import assert from 'node:assert/strict'
import { encoreAt, NOTICE, picksCab, type Encore } from '../src/lib/walk-encore'

const one = (id: string, at: number, ready = true): Encore => ({ kind: 'show', id, from: at - 20, to: at + 20, at, ready: () => ready })
assert.equal(encoreAt([], 0), null)
assert.equal(encoreAt([one('a', 100)], 121), null, '走远了不问')
assert.equal(encoreAt([one('a', 100)], 140, NOTICE)?.id, 'a', '还差几步，先冒三个点')
assert.equal(encoreAt([one('a', 100, false)], 100), null, '第一回还没过、正在演，不问')
assert.equal(encoreAt([one('a', 100), one('b', 118)], 112)?.id, 'b', '挨着两样，挑近的')
assert.equal(encoreAt([one('a', 100), one('b', 112, false)], 112)?.id, 'a', '近的那样还没好，轮到远的')

const free = { held: false, gap: Infinity }
assert.equal(picksCab({ x: 10, cab: null, car: 10, pal: free }), false, '跟前没有出租车')
assert.equal(picksCab({ x: 10, cab: 12, car: null, pal: free }), true)
assert.equal(picksCab({ x: 10, cab: 30, car: null, pal: { held: true, gap: Infinity } }), true, '抱着狗站在车跟前，是带它一起上车，不是放下')
assert.equal(picksCab({ x: 10, cab: 40, car: null, pal: { held: false, gap: 2 } }), false, '狗就在脚边、车还有一段，是抱狗')
assert.equal(picksCab({ x: 10, cab: 30, car: 12, pal: free }), false, '自己的车更近')
console.log('walk encore ok')
