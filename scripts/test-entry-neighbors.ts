/**
 * 条目页「同游戏的其他记录」：给的是时间上离这一场最近的六场，按时间先后排，
 * 紧挨着的前后两场标「上一场 / 下一场」。以前取的是全库最新的六场，
 * 老场次点进来只看到几年后的录像，连着玩的下一集反而找不到。
 */
import assert from 'node:assert/strict'
import { getPublicDataset } from '../src/lib/data'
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
