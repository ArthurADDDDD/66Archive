/** 夜空底下那颗太阳：66 秒一轮，戳三下到最后十秒；冲击波不能闪：每一格只亮一次。 */
import assert from 'node:assert/strict'
import { ageOf, BLAST, LAST, paintNova, paintSun, poked, ROUND, SUN_BOX, sunRadius } from '../src/lib/hill-sun'

assert.equal(ROUND, 66)
assert.equal(poked(poked(poked(ROUND))), LAST, '戳三下就到最后十秒')
assert.ok(poked(poked(ROUND)) > LAST)
assert.equal(poked(4), 4, '最后十秒里再戳也不催')
assert.deepEqual([66, 44, 22, 10, 0].map(ageOf), ['young', 'old', 'red', 'last', 'last'])
for (let left = ROUND; left > 0; left--) assert.ok(sunRadius(left - 1) > sunRadius(left), '越老越大')

const sun = new Uint8ClampedArray(SUN_BOX * SUN_BOX * 4)
for (const left of [66, 30, 0]) {
  paintSun(sun, { t: 3, left })
  for (let i = 0; i < SUN_BOX; i++) for (const cell of [i, (SUN_BOX - 1) * SUN_BOX + i, i * SUN_BOX, i * SUN_BOX + SUN_BOX - 1]) assert.ok(sun[cell * 4 + 3] === 0 || left === 0, '日冕没有被画布切掉')
}

// 冲击波：整个画面的平均亮度只起落一次，最后全黑
const [w, h] = [120, 70]
const nova = new Uint8ClampedArray(w * h * 4)
const light = Array.from({ length: 63 }, (_, i) => {
  paintNova(nova, w, h, 14, 22, i / 62)
  let sum = 0
  for (let at = 0; at < nova.length; at += 4) sum += (nova[at] * 0.21 + nova[at + 1] * 0.72 + nova[at + 2] * 0.07) * (nova[at + 3] / 255)
  return sum / (w * h)
})
const top = light.indexOf(Math.max(...light))
assert.ok(light[top] < 200, `最亮也不刺眼：${light[top].toFixed(0)}`)
light.forEach((one, i) => { if (i > 0) assert.ok(i <= top ? one > light[i - 1] - 3 : one < light[i - 1] + 3, '只亮一次，不闪') })
assert.ok(light[light.length - 1] < 16, '最后全黑')
assert.ok((top / 62) * BLAST.burst > 500, `慢慢亮起来：${((top / 62) * BLAST.burst).toFixed(0)}ms`)
console.log(`hill sun: ok（最亮 ${light[top].toFixed(0)}，用 ${((top / 62) * BLAST.burst).toFixed(0)}ms 亮起来）`)
