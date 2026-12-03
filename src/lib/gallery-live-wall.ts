import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { getDataset } from './data'

/**
 * 画廊「全直播合集」的构建期摘要。只给服务端组件用（有 node:fs）。
 *
 * 清单本体（几千格的日期与标题）不烤进页面，由 GalleryLiveWall 切到该标签时再去取；
 * 这里只算首屏就要的东西：标签上的场次数、需要略过的已隐藏条目，以及带内容哈希的
 * 清单地址——清单换了地址才换，浏览器与边缘缓存可以放心长存。
 *
 * 隐藏名单从**全量** `getDataset()` 里取，而不是 `getPublicDataset()`：后者已经把它们滤掉了，
 * 恰恰拿不到要盖掉的那几格。
 *
 * 清单生成之后被并掉或删掉的条目（档案里已经没有这个 id）同样盖掉：切片图里那一格还在，
 * 但点进去是 404。清单只追加、不重拼，这种格子只能由前台略过。
 */
const MANIFEST = path.join(process.cwd(), 'public/gallery/live-wall/index.json')

export function getLiveWallSummary(): { count: number; hiddenIds: string[]; manifestUrl: string } | null {
  if (!fs.existsSync(MANIFEST)) return null
  const raw = fs.readFileSync(MANIFEST)
  const manifest = JSON.parse(raw.toString('utf8')) as { tiles?: [string, ...unknown[]][] }
  const tileIds = new Set((manifest.tiles ?? []).map((tile) => tile[0]))
  if (tileIds.size === 0) return null
  const hiddenIds = liveWallSkippedIds(tileIds, getDataset().entries)
  const version = createHash('sha256').update(raw).digest('hex').slice(0, 12)
  return { count: tileIds.size - hiddenIds.length, hiddenIds, manifestUrl: `/gallery/live-wall/index.json?v=${version}` }
}

/** 合集里不该出格子的条目：已隐藏的，以及档案里已不存在的。按清单顺序返回。 */
export function liveWallSkippedIds(
  tileIds: Iterable<string>,
  entries: readonly { id: string; hidden?: boolean }[],
): string[] {
  const shown = new Set(entries.filter((entry) => !entry.hidden).map((entry) => entry.id))
  return [...new Set(tileIds)].filter((id) => !shown.has(id))
}
