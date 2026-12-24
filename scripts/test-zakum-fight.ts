import assert from 'node:assert/strict'
import { DROPS, FIELD } from '../src/lib/zakum-field'
import { BARS, dropAt, fighting, newFight, stageOf, strike, tick, type Fight, type FightState } from '../src/lib/zakum-fight'

const HANDS = [{ kind: 'arrow', x: 80, y: 52 }, { kind: 'star', x: 60, y: 52 }, { kind: 'star', x: 44, y: 52 }] as const

/** 每秒按 `rate` 下，一直打到倒下；返回用了几秒、经过了哪些阶段 */
function play(rate: number, engaged = true) {
  const fight: Fight = newFight()
  const states: FightState[] = [fight.state]
  const stages = new Set([stageOf(fight)])
  let armsGone = Infinity
  let most = 0
  let next = 0
  while (fight.state !== 'down' && fight.now < 200) {
    if (rate && fight.now >= next) { strike(fight, HANDS); next += 1 / rate }
    tick(fight, 1 / 60, engaged)
    fight.sounds.length = 0
    if (states.at(-1) !== fight.state) states.push(fight.state)
    stages.add(stageOf(fight))
    if (fight.arms.every((hp) => hp === 0)) armsGone = Math.min(armsGone, fight.now)
    if (fight.bars < BARS) assert.ok(armsGone < Infinity, '手没炸完，身子不掉血')
    most = Math.max(most, fight.shots.length + fight.sparks.length)
  }
  return { fight, states, stages: [...stages], seconds: fight.now, most }
}

const mash = play(5)
assert.deepEqual(mash.states, ['arms', 'turn', 'body', 'reel', 'body', 'reel', 'body', 'fall', 'down'])
assert.deepEqual(mash.stages, [0, 1, 2, 3])
assert.ok(mash.seconds > 10 && mash.seconds < 28, `按着不放要打 ${mash.seconds.toFixed(1)} 秒`)
const tapping = play(2.5)
assert.ok(tapping.seconds < 40, `慢慢点 ${tapping.seconds.toFixed(1)} 秒`)
const watch = play(0)
assert.ok(watch.seconds < 75, `站着看，远征队自己也打得完：${watch.seconds.toFixed(1)} 秒`)
assert.ok(mash.most < 130, `一起画的东西不能太多：${mash.most}`)

// 她不在场，谁也不动手
const idle = newFight()
for (let i = 0; i < 600; i++) tick(idle, 1 / 60, false)
assert.equal(idle.shots.length + idle.sparks.length, 0)
assert.ok(fighting(idle))

// 倒下以后按了不算；头盔四个，落在场子里
assert.equal(strike(mash.fight, HANDS), false)
for (let i = 0; i < 120; i++) tick(mash.fight, 1 / 60, true)
assert.equal(DROPS.length, 4)
DROPS.forEach((drop, i) => { const at = dropAt(mash.fight, i); assert.ok(Math.abs(at.x - drop.x) < 0.01 && at.lift < 0.01 && at.x + 20 <= FIELD.w + 7) })
assert.equal(newFight(true).state, 'down')
console.log(`扎昆：按着打 ${mash.seconds.toFixed(1)} 秒，慢慢点 ${tapping.seconds.toFixed(1)} 秒，只看着 ${watch.seconds.toFixed(1)} 秒，最多同时 ${mash.most} 件`)
