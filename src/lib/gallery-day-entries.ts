import { getPublicDataset } from './data'
import type { GalleryPhoto } from './gallery-photos'
import { getGalleryCollections } from './gallery-photos-manifest'

/**
 * 画廊 ↔ 档案：同一天。
 *
 * 只认精确到日的 `date`（YYYY-MM-DD）。只知道年份或年月的照片不连，因为同一个月有几十场，
 * 连过去等于没连。照片上的日期是画面里能确认的那一天，条目日期是开播日，两者相同才算同一天；
 * 跨零点的直播仍按开播日算，不做推测。
 *
 * 只在构建期用（读数据集），客户端拿到的是已经算好的 `entries` 字段。
 */
const EXACT_DAY = /^\d{4}-\d{2}-\d{2}$/

let byDateCache: Map<string, string[]> | null = null

/** 日期 → 当天公开条目的 id（按 id 排序，同一天第一场在前）。 */
export function publicEntriesByDate(): Map<string, string[]> {
  if (byDateCache) return byDateCache
  const map = new Map<string, string[]>()
  for (const entry of getPublicDataset().entries) {
    const list = map.get(entry.date)
    if (list) list.push(entry.id)
    else map.set(entry.date, [entry.id])
  }
  for (const list of map.values()) list.sort()
  byDateCache = map
  return map
}

/** 给照片带上同一天的条目 id；没有的照片原样返回（不写空数组，载荷里就不多这个键）。 */
export function withDayEntries(photos: GalleryPhoto[]): GalleryPhoto[] {
  const byDate = publicEntriesByDate()
  return photos.map((photo) => {
    const ids = photo.date && EXACT_DAY.test(photo.date) ? byDate.get(photo.date) : undefined
    return ids && ids.length > 0 ? { ...photo, entries: ids } : photo
  })
}

/** 条目页用：同一天的照片，纪念版在前、全量版补上，按 id 去重。 */
export function photosOnDate(date: string): GalleryPhoto[] {
  if (!EXACT_DAY.test(date)) return []
  const { featured, all } = getGalleryCollections()
  const seen = new Set<string>()
  const out: GalleryPhoto[] = []
  for (const photo of [...featured, ...all]) {
    if (photo.date !== date || seen.has(photo.id)) continue
    seen.add(photo.id)
    out.push(photo)
  }
  return out
}
