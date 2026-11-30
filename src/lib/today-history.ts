import type { TodayHistoryRow } from '@/components/TodayInHistoryList'
import { beijingToday } from './beijing-date'
import type { TimelineEntry } from './data'

/**
 * 「历史上的今天」：year 年的 md 这一天，从档案最早的一年数到前一年，一年一行。
 * 不做 ±N 天的模糊匹配——那一年的这天没有录像，就该留个空，空也是记录。
 */
export function todayHistoryRows(timeline: readonly TimelineEntry[], year: number, md: string): TodayHistoryRow[] {
  const sameDay = new Map<number, TimelineEntry[]>()
  let firstYear = year
  for (const e of timeline) {
    const y = Number(e.date.slice(0, 4))
    if (y && y < firstYear) firstYear = y
    // 今年不算——「历史上的今天」看的是过去
    if (e.date.slice(5) !== md || !y || y >= year) continue
    sameDay.set(y, [...(sameDay.get(y) ?? []), e])
  }
  const rows: TodayHistoryRow[] = []
  for (let y = firstYear; y < year; y += 1) {
    const found = sameDay.get(y) ?? []
    // 同一天有多条时，优先挑有画面/有游戏的那条，再按开播时间取最早的
    const picked = [...found].sort((a, b) => {
      const rich = (e: TimelineEntry) => (e.cover || e.games.length > 0 ? 0 : 1)
      return rich(a) - rich(b) || (a.time ?? '').localeCompare(b.time ?? '')
    })[0]
    rows.push({
      year: y,
      yearsAgo: year - y,
      item: picked
        ? { id: picked.id, date: picked.date, title: picked.title, games: picked.games.map((g) => g.name), extra: found.length - 1 }
        : null,
    })
  }
  return rows
}

/**
 * 从构建那天（北京时间）起连续 `days` 天，每天一份，键是 YYYY-MM-DD。
 *
 * 静态站的 HTML 只在部署时生成，而部署只在有新录像落盘时才发生：午夜之后到当天第一次部署之间、
 * 以及没开播的日子，首页都还停在构建那天。往后多备几天，浏览器按当天日期挑，就不会停在昨天。
 */
export function todayHistoryWindow(timeline: readonly TimelineEntry[], now: Date = new Date(), days = 8): Record<string, TodayHistoryRow[]> {
  const { year, md } = beijingToday(now)
  const [month, day] = md.split('-').map(Number)
  const out: Record<string, TodayHistoryRow[]> = {}
  for (let i = 0; i < days; i += 1) {
    const d = new Date(Date.UTC(year, month - 1, day + i))
    const key = d.toISOString().slice(0, 10)
    out[key] = todayHistoryRows(timeline, d.getUTCFullYear(), key.slice(5))
  }
  return out
}
