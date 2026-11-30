/**
 * 首页「历史上的今天」：构建时往后备一周，浏览器按当天挑。跑在真实档案上。
 * 错了不会报错，只会在首页显示「另一天」的往事——所以逐天核对日期、年份范围和跨年。
 */
import assert from 'node:assert/strict'
import { getPublicDataset, toTimelineEntries } from '../src/lib/data'
import { todayHistoryRows, todayHistoryWindow } from '../src/lib/today-history'

const timeline = toTimelineEntries(getPublicDataset())

// 跨年：北京时间 2026-12-28 构建，一周里含 2027-01-01～04，那几天要把 2026 年也算进「过去」。
const window = todayHistoryWindow(timeline, new Date('2026-12-28T04:00:00Z'), 8)
assert.deepEqual(Object.keys(window), ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04'])
for (const [key, rows] of Object.entries(window)) {
  const year = Number(key.slice(0, 4))
  assert.equal(rows.at(-1)?.year, year - 1, `${key} 应当数到前一年`)
  for (const row of rows) {
    assert.equal(row.yearsAgo, year - row.year)
    if (row.item) assert.equal(row.item.date.slice(5), key.slice(5), `${key} 混进了别的日子：${row.item.date}`)
  }
}
// 1 月 21 日是首播周年，档案里有很多年都有，用来确认真有内容被挑出来。
const anniversary = todayHistoryRows(timeline, 2027, '01-21')
assert.ok(anniversary.filter((row) => row.item).length >= 5, '1 月 21 日应当有多年的记录')
// 北京时间凌晨（UTC 前一天）构建，窗口从北京的那天开始。
assert.equal(Object.keys(todayHistoryWindow(timeline, new Date('2026-11-29T18:45:00Z'), 1))[0], '2026-11-30')
// 首页 HTML 里多带的这一周数据要小。
const size = JSON.stringify(todayHistoryWindow(timeline)).length
assert.ok(size < 40_000, `一周的数据 ${size} 字节，太大了`)
console.log(`today history ok: 一周 ${size} 字节`)
