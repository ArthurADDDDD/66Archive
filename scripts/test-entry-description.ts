/**
 * 条目页摘要（meta description）跑在真实数据上：每一页都要写出她的名字、日期和平台，
 * 有游戏就带上游戏名，没有公开录像就直说，长度不超过搜索结果能显示的范围。
 */
import assert from 'node:assert/strict'
import { getPublicDataset } from '../src/lib/data'
import { entryDescription, gameDescription } from '../src/lib/entry-description'
import { visibleGameIds } from '../src/lib/games'
import { PLATFORM_META } from '../src/lib/platforms'
import type { Platform } from '../src/lib/schema'

const ds = getPublicDataset()
let longest = 0
for (const entry of ds.entries) {
  const names = visibleGameIds(entry.games).map((g) => ds.games.get(g)?.name ?? g)
  const platform = PLATFORM_META[entry.platform as Platform]?.name
  const text = entryDescription(entry, names, platform)
  assert.ok(text.startsWith(`女流66 ${entry.date}`), `${entry.id} 摘要应以名字和日期开头：${text}`)
  if (platform) assert.ok(text.includes(platform), `${entry.id} 摘要应写出平台`)
  if (names.length > 0) assert.ok(text.includes(names[0]), `${entry.id} 摘要应带上游戏名`)
  if (entry.no_public_replay) assert.ok(text.includes('暂无公开录像'), `${entry.id} 没有公开录像应直说`)
  // 按整词查：游戏名里可能本来就有这几个字母（如 Terminull Brigade）。
  assert.ok(!/\b(undefined|null|NaN)\b/.test(text), `${entry.id} 摘要里不应出现占位值：${text}`)
  longest = Math.max(longest, text.length)
}
assert.ok(longest <= 120, `摘要最长 ${longest} 字，超出搜索结果能显示的范围`)
const sample = ds.entries.find((entry) => entry.id === '2015-02-04-live-01')
if (sample) console.log(entryDescription(sample, visibleGameIds(sample.games).map((g) => ds.games.get(g)?.name ?? g), PLATFORM_META[sample.platform as Platform]?.name))
// 游戏页：带她的名字和另一种文字的叫法（有的话）。
const stardew = gameDescription({ name: '星露谷物语', aliases: ['Stardew Valley'], sessions: 42, firstDate: '2016-03-01', lastDate: '2024-01-01' })
assert.equal(stardew, '女流66 玩《星露谷物语》（Stardew Valley）的录像：档案收录 42 场，2016-03-01 至 2024-01-01。只索引，不搬运。')
assert.ok(gameDescription({ name: 'Brotato', aliases: ['土豆兄弟'], sessions: 18 }).includes('（土豆兄弟）'))
assert.ok(!gameDescription({ name: 'Hades', aliases: [], sessions: 4 }).includes('（'), '没有别名时不写括号')
for (const game of ds.games.values()) {
  const text = gameDescription({ name: game.name, aliases: game.aliases, sessions: 1 })
  assert.ok(text.length <= 120 && !/\b(undefined|null|NaN)\b/.test(text), `${game.id} 游戏页摘要异常：${text}`)
}
console.log(`entry descriptions ok: ${ds.entries.length} 条，最长 ${longest} 字`)
