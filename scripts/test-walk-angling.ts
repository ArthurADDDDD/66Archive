import assert from 'node:assert/strict'
import { BIG, FISH, paintRod, pressRod, resting, ROD_H, ROD_W, reelIn, stepRod, type Angling } from '../src/lib/walk-angling'

/** 船上钓鱼：怎么按都钓得上来，第三条一定是 Moga，画出来的东西不出画布 */
const DT = 1 / 60
let seed = 7
const random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647 }

function until(a: Angling, phase: Angling['phase'], most = 20): number {
  let spent = 0
  while (a.phase !== phase) { stepRod(a, DT, random); spent += DT; assert.ok(spent < most, `等了 ${most} 秒还没到 ${phase}`) }
  return spent
}

// 老老实实钓：前两条小鱼，第三条 Moga
const calm = resting()
const got: number[] = []
let longest = 0
for (let i = 0; i < 40; i++) {
  assert.equal(pressRod(calm), 'cast')
  longest = Math.max(longest, until(calm, 'bite'))
  assert.equal(pressRod(calm), 'hook')
  got.push(calm.fish)
  until(calm, 'idle')
}
assert.ok(got[0] !== BIG && got[1] !== BIG && got[2] === BIG, '第三条才是 Moga')
assert.ok(got.slice(3).includes(BIG) && got.slice(3).some((one) => one !== BIG), '后来还会再来，但不是每次')
assert.ok(got.every((one) => one === BIG || (one >= 0 && one < FISH.length)))
assert.ok(longest < 4, `最久等了 ${longest.toFixed(1)} 秒`)

// 一通乱按也钓得上来
const mash = resting()
let [clock, last] = [0, 0]
while (mash.caught < 3 && clock < 30) { clock += DT; if (clock - last > 0.12) { last = clock; pressRod(mash) } stepRod(mash, DT, random) }
assert.equal(mash.caught, 3, '乱按三十秒没钓满三条')

// 咬钩了不理它：松口，过一会儿又来
const lazy = resting()
pressRod(lazy)
until(lazy, 'bite')
until(lazy, 'wait')
until(lazy, 'bite')
assert.equal(lazy.caught, 0)
reelIn(lazy)
assert.equal(lazy.phase, 'idle')

// 每个阶段都画一遍：都是整格，都落在画布里（鱼影子从右边游进来，允许出右边）
const cells: [number, number, number, number][] = []
const pen = { fillStyle: '', clearRect: () => {}, fillRect: (x: number, y: number, w: number, h: number) => { cells.push([x, y, w, h]) } }
for (const phase of ['idle', 'cast', 'wait', 'bite', 'haul', 'show'] as const) for (const fish of [BIG, ...FISH.keys()]) for (let t = 0; t < 1.2; t += 0.05) paintRod(pen, { phase, t, until: 1.2, fish, caught: 1 }, t)
for (const [x, y, w, h] of cells) assert.ok(Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && y + h <= ROD_H && x < ROD_W + 8 && w > 0, `画到外面去了：${[x, y, w, h]}`)
console.log(`钓鱼：四十竿里 Moga ${got.filter((one) => one === BIG).length} 条，最久等 ${longest.toFixed(1)} 秒，乱按 ${clock.toFixed(0)} 秒三条`)
