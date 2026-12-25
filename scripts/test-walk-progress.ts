import assert from 'node:assert/strict'
import { fromTheTop, HILL, parseWalkProgress, type WalkProgress } from '../src/lib/walk-progress'

/** 刷新以后还站在原地：记下来的东西原样读得回来，读不懂的那几样当没有，见 walk-progress */

const kept: WalkProgress = { x: 5120.5, read: [0, 3], heard: ['doctor'], found: ['clinic'], trophy: false, stone: 'out', y: 24, car: { at: 5120.5, way: -1, seats: 3, on: true }, trip: HILL, looks: { 'answer-b': 1 }, skin: 'peiqi', pal: { held: false, x: 900 }, moga: true, zakum: ['nvliu'], bare: true, done: true }
assert.deepEqual(parseWalkProgress(JSON.stringify(kept)), kept)

// 从前存下的没有后来加的几样，照样能用
const old = { x: 200, read: [], heard: [], found: [], trophy: false, stone: 'in' }
assert.deepEqual(parseWalkProgress(JSON.stringify(old)), old)

// 坏掉的那一样不要，别的留着
assert.deepEqual(parseWalkProgress(JSON.stringify({ ...old, y: 'x', car: { at: 3, way: 2, seats: 0, on: false }, trip: 7, looks: { a: -1, b: 'c' }, pal: { held: 1 } })), old)
assert.equal(parseWalkProgress(JSON.stringify({ ...old, x: null })), null)
assert.equal(parseWalkProgress('{'), null)
assert.equal(parseWalkProgress(null), null)

// 改天再来：从头上站，走完过、捡到的都还在
const again = parseWalkProgress(JSON.stringify(fromTheTop(kept)))
assert.deepEqual(again, { x: 0, read: [0, 3], heard: ['doctor'], found: ['clinic'], trophy: false, stone: 'out', skin: 'peiqi', pal: { held: false, x: 900 }, moga: true, zakum: ['nvliu'], bare: true, done: true })

console.log('test-walk-progress ok')
