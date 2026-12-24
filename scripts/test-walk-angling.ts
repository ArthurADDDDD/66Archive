import assert from 'node:assert/strict'
import { BIG, FISH, paintRod, pressRod, REACH, resting, ROD_H, ROD_W, reelIn, stepRod, stowed, type Angling, type Swimmer } from '../src/lib/walk-angling'

/** 船上钓鱼：鱼自己游、不跟着船走；丢了饵总有一条来咬，拉上来的就是那一条，留在船上不回水里；第三条一定是 Moga；画出来的东西不出画布 */
const DT = 1 / 60
const POND = { from: 1000, to: 1166 }
let seed = 7
const random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647 }
const inPond = (a: Angling) => a.fish.every((one) => one.x >= POND.from && one.x <= POND.to && Number.isFinite(one.x + one.y))

/** 走到 `phase` 为止；一路上看着：鱼不出水、没有哪条突然跳到别处 */
function until(a: Angling, phase: Angling['phase'], most = 20): number {
  let spent = 0
  while (a.phase !== phase) {
    const was = a.fish.map((one) => ({ x: one.x, mood: one.mood }))
    stepRod(a, DT, random)
    spent += DT
    assert.ok(spent < most, `等了 ${most} 秒还没到 ${phase}`)
    assert.ok(inPond(a), '鱼游到岸上去了')
    a.fish.forEach((one, i) => assert.ok(one.mood === 'gone' || was[i].mood === 'gone' || Math.abs(one.x - was[i].x) < 1.5, `有条鱼闪了一下：${was[i].x} → ${one.x}`))
  }
  return spent
}

// 没人钓的时候：每条都在游，都掉过头，都还在水里
const calm = resting(POND)
const seen = calm.fish.map(() => ({ low: Infinity, high: -Infinity, ways: new Set<number>() }))
for (let t = 0; t < 40; t += DT) {
  assert.equal(stepRod(calm, DT, random), null)
  calm.fish.forEach((one, i) => { seen[i].low = Math.min(seen[i].low, one.x); seen[i].high = Math.max(seen[i].high, one.x); seen[i].ways.add(one.way) })
}
assert.ok(inPond(calm))
assert.ok(seen.every((one) => one.high - one.low > 12 && one.ways.size === 2), '有条鱼不怎么动')

// 老老实实钓：站哪儿、朝哪边都行，前两条小鱼，第三条 Moga
const got: number[] = []
let longest = 0
for (let i = 0; i < 60; i++) {
  const dir = i % 3 ? 1 : -1
  const from = dir > 0 ? POND.from + 25 + (i * 7) % 95 : POND.from + 46 + (i * 11) % 95
  assert.equal(pressRod(calm, from, dir), 'cast')
  longest = Math.max(longest, until(calm, 'bite'))
  const mate = calm.mate as Swimmer
  // 嘴正好在饵上，脸朝着饵
  const mouth = mate.x + mate.way * (mate.art === BIG ? 14 : FISH[mate.art].w / 2)
  assert.ok(Math.abs(mouth - (from + REACH * dir)) < 0.2, `嘴没咬在饵上：差 ${mouth - from - REACH * dir}`)
  assert.equal(pressRod(calm, from, dir), 'hook')
  assert.equal(calm.mate, mate, '拉上来的不是咬钩的那条')
  got.push(mate.art)
  until(calm, 'idle')
  assert.equal(mate.mood, 'gone', '钓上来的又跑回水里了')
}
assert.ok(got[0] !== BIG && got[1] !== BIG && got[2] === BIG, '第三条才是 Moga')
assert.equal(got.filter((one) => one === BIG).length, 1, 'Moga 只有一条')
assert.equal(calm.fish.at(-1)?.mood, 'gone', 'Moga 又回水里了')
for (let t = 0; t < 8; t += DT) stepRod(calm, DT, random)
assert.ok(calm.fish.slice(0, -1).every((one) => one.mood === 'swim'), '小鱼没有再游来')
assert.ok(new Set(got).size > 3, '老是同一条')
assert.ok(longest < 6, `最久等了 ${longest.toFixed(1)} 秒`)

// 一通乱按也钓得上来
const mash = resting(POND)
let [clock, last] = [0, 0]
while (mash.caught < 3 && clock < 40) { clock += DT; if (clock - last > 0.12) { last = clock; pressRod(mash, 1060, 1) } stepRod(mash, DT, random) }
assert.equal(mash.caught, 3, '乱按四十秒没钓满三条')

// 咬钩了不理它：松口游走，换一条来
const lazy = resting(POND)
pressRod(lazy, 1060, 1)
until(lazy, 'bite')
const first = lazy.mate
until(lazy, 'wait')
until(lazy, 'bite')
assert.notEqual(lazy.mate, first, '又是刚才那条')
assert.equal(lazy.caught, 0)
reelIn(lazy)
assert.equal(lazy.phase, 'idle')
assert.ok(lazy.fish.every((one) => one.mood !== 'come' && one.mood !== 'gone'))

// 接着上次玩，Moga 已经在船上：还能钓，钓不着第二条
const back = resting(POND)
stowed(back)
for (let i = 0; i < 6; i++) { pressRod(back, 1060, 1); until(back, 'bite'); assert.notEqual(back.mate?.art, BIG); pressRod(back, 1060, 1); until(back, 'idle') }

// 少动画的人：不钓的时候鱼不动，丢了饵照样有鱼来
const still = resting(POND)
const was = still.fish.map((one) => one.x)
for (let i = 0; i < 300; i++) stepRod(still, DT, random, true)
assert.deepEqual(still.fish.map((one) => one.x), was)
pressRod(still, 1060, 1)
for (let t = 0; still.phase !== 'bite'; t += DT) { stepRod(still, DT, random, true); assert.ok(t < 10) }

// 每个阶段都画一遍：都是整格，都落在画布里
const cells: [number, number, number, number][] = []
const pen = { fillStyle: '', clearRect: () => {}, fillRect: (x: number, y: number, w: number, h: number) => { cells.push([x, y, w, h]) } }
const model = resting(POND)
for (const phase of ['idle', 'cast', 'wait', 'bite', 'haul', 'show'] as const) for (const mate of [null, ...model.fish]) for (const way of [1, -1] as const) for (let t = 0; t < 1.2; t += 0.05) paintRod(pen, { ...model, phase, t, until: 1.2, mate: mate && { ...mate, way }, caught: 1 }, t)
for (const [x, y, w, h] of cells) assert.ok(Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && y + h <= ROD_H && x + w <= ROD_W && w > 0, `画到外面去了：${[x, y, w, h]}`)
console.log(`钓鱼：六十竿里 Moga ${got.filter((one) => one === BIG).length} 条、别的 ${new Set(got).size - 1} 种，最久等 ${longest.toFixed(1)} 秒，乱按 ${clock.toFixed(0)} 秒三条`)
