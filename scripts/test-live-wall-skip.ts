/**
 * 画廊「超级大合集」要略过的格子：已隐藏的条目，以及清单生成后被并掉、删掉的条目。
 *
 * 清单只追加不重拼，档案里删掉的场次那一格仍在切片图里；漏盖的话点进去就是 404。
 * 这里先用小样例钉住规则，再在真实数据上确认：凡是出格子的，条目页都存在。
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { getPublicDataset } from '../src/lib/data'
import { getLiveWallSummary, liveWallSkippedIds } from '../src/lib/gallery-live-wall'

assert.deepEqual(
  liveWallSkippedIds(
    ['a', 'b', 'gone', 'c', 'gone'],
    [{ id: 'a' }, { id: 'b', hidden: true }, { id: 'c', hidden: false }],
  ),
  ['b', 'gone'],
  '隐藏的和已不存在的都要略过，且不重复',
)
assert.deepEqual(liveWallSkippedIds([], [{ id: 'a', hidden: true }]), [], '不在清单里的隐藏条目不用列出')

const manifestPath = path.join(process.cwd(), 'public/gallery/live-wall/index.json')
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as { tiles: [string, ...unknown[]][] }
const summary = getLiveWallSummary()
assert.ok(summary, '清单存在时应当有摘要')
const skipped = new Set(summary.hiddenIds)
const publicIds = new Set(getPublicDataset().entries.map((entry) => entry.id))
const tileIds = new Set(manifest.tiles.map((tile) => tile[0]))
for (const id of tileIds) {
  if (skipped.has(id)) continue
  assert.ok(publicIds.has(id), `合集里 ${id} 会出格子，但档案里没有这个公开条目`)
}
assert.equal(summary.count, tileIds.size - skipped.size, '标签上的场次数要扣掉略过的格子')
console.log(`live-wall: ${tileIds.size} 格，略过 ${skipped.size}`)
