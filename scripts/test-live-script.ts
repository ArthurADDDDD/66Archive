import assert from 'node:assert/strict'
import { STOPS, TRIP } from '../src/lib/home-walk'
import { splitEditMark } from '../src/lib/live-edit'
import { readFileSync } from 'node:fs'
import { FAR_LINES, liveScenes, SCENE_SPOTS, SCENE_TEXTS, SPEAKERS, spotOf } from '../src/lib/live-script'
import { SITE_COPY } from '../src/lib/site-copy'

// 后台「现场编辑」的小游戏剧本：登记的每一组都要有地方可跳，跳去的地方都要真的在
const groups = new Set(SITE_COPY.texts.map((item) => item.group).filter((group) => group.startsWith('小游戏')))
assert.deepEqual([...groups].filter((group) => !(group in SCENE_SPOTS)), [], '这些分组没写跳到哪儿（live-script.ts 的 SCENE_SPOTS）')
assert.deepEqual(Object.keys(SCENE_SPOTS).filter((group) => !groups.has(group)), [], '这些场景一句话都没有')
assert.deepEqual([...groups], Object.keys(SCENE_SPOTS), '后台按登记的先后列，要和路线一样')

// 正式包会把登记里的分组摘掉，剧本得自己带着，而且和登记的一模一样
const registered = Object.fromEntries([...groups].map((group) => [group, SITE_COPY.texts.filter((item) => item.group === group).map((item) => item.id)]))
for (const [group, ids] of Object.entries(registered)) {
  assert.deepEqual(SCENE_TEXTS[group], ids, `live-script.ts 的 SCENE_TEXTS 该改成：\n  '${group}': [${ids.map((id) => `'${id}'`).join(', ')}],\n`)
}
assert.deepEqual(Object.keys(SCENE_TEXTS), [...groups])
assert.ok(!/from '\.\/site-copy'/.test(readFileSync(new URL('../src/lib/live-script.ts', import.meta.url), 'utf8')), '剧本不能再去读 site-copy：正式包里那边没有分组')
for (const id of Object.keys(FAR_LINES)) {
  const scene = liveScenes().find((one) => one.texts.includes(id))
  assert.ok(scene && 'stop' in spotOf(scene, id), `${id} 不在路上的哪一场里`)
}

const stops = new Set(STOPS.map((stop) => stop.id))
const memories = new Set(TRIP.map((stop) => stop.id))
for (const [group, spot] of Object.entries(SCENE_SPOTS)) {
  if ('stop' in spot) assert.ok(stops.has(spot.stop), `${group}：路上没有 ${spot.stop} 这一站`)
  if ('trip' in spot && spot.trip) assert.ok(memories.has(spot.trip), `${group}：时光机里没有 ${spot.trip} 这一段`)
}

// 小游戏里的字不能漏在别的组里，漏了剧本就列不出来
const stray = SITE_COPY.texts.filter((item) => /^home-(walk|stop|trip|hill)-/.test(item.id) && !/^(小游戏|首页 · 白金奖杯)/.test(item.group)).map((item) => item.id)
assert.deepEqual(stray, [], '这些句子该归到「小游戏」的某一场')

// 每句台词都知道挂在谁头顶
const lines = SITE_COPY.texts.filter((item) => /^home-walk-say-/.test(item.id)).map((item) => item.id)
assert.deepEqual(lines.filter((id) => !SPEAKERS[id]), [], '这些台词不知道是谁说的')
for (const id of Object.keys(SPEAKERS)) assert.ok(SITE_COPY.texts.some((item) => item.id === id), `${id} 没有登记`)

const scenes = liveScenes()
assert.equal(scenes.flatMap((scene) => scene.texts).length, SITE_COPY.texts.filter((item) => groups.has(item.group)).length)
assert.deepEqual([...new Set(scenes.map((scene) => scene.chapter))], [1, 2, 3])

// 标记摘得下来，也放得回去
const mark = String.fromCharCode(0x2063, 0x200b, 0x2060, 0x2064)
assert.deepEqual(splitEditMark(`姐，疼！${mark}`), ['姐，疼！', mark])
assert.deepEqual(splitEditMark('姐，疼！'), ['姐，疼！', ''])
console.log(`live script: ${scenes.length} 场，${scenes.flatMap((scene) => scene.texts).length} 句，都有地方可跳`)
