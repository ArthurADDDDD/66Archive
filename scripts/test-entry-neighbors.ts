/**
 * 条目页「同游戏的其他记录」：给的是时间上离这一场最近的六场，按时间先后排，
 * 紧挨着的前后两场标「上一场 / 下一场」。以前取的是全库最新的六场，
 * 老场次点进来只看到几年后的录像，连着玩的下一集反而找不到。
 */
import assert from 'node:assert/strict'
import { getPublicDataset } from '../src/lib/data'
import { toTimelineEntries } from '../src/lib/data'
import { visibleGameIds } from '../src/lib/games'
import { allGameIds, getGameProfile } from '../src/lib/narrative'
import { buildEntryRails } from '../src/lib/relations'

const ds = getPublicDataset()
const order = new Map(ds.entries.map((e, i) => [e.id, i])) // 新到旧
let checked = 0

for (const entry of ds.entries) {
  if (entry.games.length === 0) continue
  const chain = ds.entries.filter((e) => e.id === entry.id || e.games.some((g) => entry.games.includes(g)))
  const rail = buildEntryRails(entry, ds).find((r) => r.title === '同游戏的其他记录')
  if (chain.length === 1) {
    assert.equal(rail, undefined, `${entry.id}：没有同游戏的其他场次，不该出这一栏`)
    continue
  }
  assert.ok(rail, `${entry.id}：缺「同游戏的其他记录」`)
  const ids = rail.items.map((item) => item.href.replace(/^\/e\/|\/$/g, ''))
  assert.equal(ids.length, Math.min(6, chain.length - 1), `${entry.id}：应给 ${Math.min(6, chain.length - 1)} 场`)
  assert.ok(!ids.includes(entry.id), `${entry.id}：不该列出自己`)

  // 按时间先后（旧到新）排
  const pos = ids.map((id) => order.get(id)!)
  for (let i = 1; i < pos.length; i++) assert.ok(pos[i - 1] > pos[i], `${entry.id}：没按时间先后排`)

  // 是最近的：在链上连成一段（加上自己），中间不跳过任何同游戏场次
  const chainIdx = [...ids, entry.id].map((id) => chain.findIndex((e) => e.id === id)).sort((a, b) => a - b)
  assert.equal(chainIdx.at(-1)! - chainIdx[0], chainIdx.length - 1, `${entry.id}：跳过了更近的同游戏场次`)

  // 上一场 / 下一场
  const at = chain.findIndex((e) => e.id === entry.id)
  for (const item of rail.items) {
    const id = item.href.replace(/^\/e\/|\/$/g, '')
    const want = id === chain[at + 1]?.id ? '上一场' : id === chain[at - 1]?.id ? '下一场' : undefined
    assert.equal(item.hint, want, `${entry.id} → ${id}：前后标注不对`)
  }
  checked++
}

assert.ok(checked > 1000, `真实数据里应有上千条带游戏的条目，实际 ${checked}`)
console.log(`✓ entry neighbors: ${checked} 条条目的「同游戏的其他记录」都是最近的前后场次`)

// 第几场，共几场：与游戏详情页同一份场次列表；只有恰好一款可见游戏才出现
const timeline = toTimelineEntries(ds)
let withPosition = 0
let withoutPosition = 0
let folded = 0
for (const entry of ds.entries) {
  const rail = buildEntryRails(entry, ds).find((r) => r.title === '同游戏的其他记录')
  const visible = visibleGameIds(entry.games)
  if (!rail?.position) {
    // 单游戏、有同游戏栏却没有位置，只可能是这一场被折叠进了同场录像的另一条里
    if (rail && visible.length === 1) folded++
    withoutPosition++
    continue
  }
  assert.equal(visible.length, 1, `${entry.id}：多款游戏不该显示第几场`)
  const profile = getGameProfile(ds, timeline, visible[0])!
  const ascending = [...profile.entries].reverse()
  assert.equal(rail.position.total, profile.sessions, `${entry.id}：共几场与游戏页不一致`)
  assert.equal(ascending[rail.position.index - 1]?.id, entry.id, `${entry.id}：第几场对不上游戏页的先后`)
  assert.equal(rail.position.game, profile.name, `${entry.id}：游戏名不一致`)
  withPosition++
}
assert.ok(withPosition > 1000, `应有上千条显示第几场，实际 ${withPosition}`)

// 游戏页「从第一场看起」指向最早一场（页面取场次列表最后一条）；这里检查每款游戏的最早一场确实最早
for (const id of allGameIds(ds)) {
  const profile = getGameProfile(ds, timeline, id)
  if (!profile || profile.entries.length < 2) continue
  const first = profile.entries[profile.entries.length - 1]
  assert.equal(first.date, profile.firstDate, `${id}：最后一条不是最早一场`)
  for (const e of profile.entries) assert.ok(e.date >= first.date, `${id}：${e.id} 比「第一场」还早`)
}
console.log(`✓ entry position: ${withPosition} 条显示「第几场，共几场」，${withoutPosition} 条不显示（多款游戏 / 无同游戏 / 折叠进同场录像，后者 ${folded} 条）`)
