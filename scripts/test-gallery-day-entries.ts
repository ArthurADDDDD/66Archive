/**
 * 画廊 ↔ 档案「同一天」的连接，跑在真实数据上。
 *
 * 连错了不会报错：灯箱会把读者带到另一天的直播，条目页会摆出别的日子的照片。
 * 所以这里逐张核对：带出去的每个条目都确实存在、日期与照片完全相同；
 * 只知道年份或年月的照片一律不连；全量 JSON 里真的带上了这份连接。
 */
import assert from 'node:assert/strict'
import { getPublicDataset } from '../src/lib/data'
import { galleryAllPhotosBody } from '../src/lib/gallery-all-data'
import { photosOnDate, withDayEntries } from '../src/lib/gallery-day-entries'
import type { GalleryPhoto } from '../src/lib/gallery-photos'
import { getGalleryCollections } from '../src/lib/gallery-photos-manifest'

const dateOf = new Map(getPublicDataset().entries.map((entry) => [entry.id, entry.date]))
const { featured, all } = getGalleryCollections()
const exact = /^\d{4}-\d{2}-\d{2}$/

let linked = 0
for (const photo of withDayEntries([...featured, ...all])) {
  if (!photo.entries) continue
  linked += 1
  assert.ok(photo.date && exact.test(photo.date), `${photo.id} 只有精确到天的日期才能连到条目`)
  assert.ok(photo.entries.length > 0, `${photo.id} 不应写出空的 entries`)
  for (const id of photo.entries) {
    assert.equal(dateOf.get(id), photo.date, `${photo.id}（${photo.date}）连到了 ${id}，日期不一致或条目不公开`)
  }
}
assert.ok(linked > 50, `应当有相当数量的照片能连到当天的直播（实际 ${linked}）`)

// 日期不全的照片不连。
const partial: GalleryPhoto = { ...featured[0], id: 'test-partial', date: '2016-01', year: '2016' }
assert.equal(withDayEntries([partial])[0].entries, undefined)

// 条目页那一侧：只返回同一天的照片，按 id 不重复；日期不全时为空。
const someDate = withDayEntries(all).find((photo) => photo.entries)!.date!
const onDay = photosOnDate(someDate)
assert.ok(onDay.length > 0 && onDay.every((photo) => photo.date === someDate), '应当只返回同一天的照片')
assert.equal(new Set(onDay.map((photo) => photo.id)).size, onDay.length, '纪念版与全量版重复的照片应当去重')
assert.deepEqual(photosOnDate('2016-01'), [])

// 全量版是单独取的 JSON，连接要跟着进去，不能只有 HTML 里的纪念版有。
const body = JSON.parse(galleryAllPhotosBody()) as GalleryPhoto[]
assert.ok(body.some((photo) => photo.entries && photo.entries.length > 0), '全量版 JSON 应当带上 entries')

console.log(`gallery day entries ok: ${linked} 张照片连到当天的直播`)
