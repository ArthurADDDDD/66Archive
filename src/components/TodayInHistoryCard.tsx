'use client'

import { useEffect, useState } from 'react'
import { beijingToday } from '@/lib/beijing-date'
import { Eyebrow } from './primitives'
import { SiteText } from './SiteText'
import { TodayInHistoryList, type TodayHistoryRow } from './TodayInHistoryList'

/**
 * 首页「历史上的今天」卡片。
 *
 * 静态导出的 HTML 先放构建那天的一份；挂载后按北京时间认一次「今天」，已经过了午夜或者
 * 隔了几天没部署，就换成当天那份（构建时往后备了一周，见 today-history.ts）。
 * 超出备好的范围，才继续显示构建那天。
 */
export function TodayInHistoryCard({ byDate, buildDate }: { byDate: Record<string, TodayHistoryRow[]>; buildDate: string }) {
  const [date, setDate] = useState(buildDate)
  useEffect(() => {
    const { year, md } = beijingToday()
    const key = `${year}-${md}`
    // 一次性的日期校正：静态 HTML 拿不到访问时的日期，只能挂载后认一次。
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (key !== buildDate && byDate[key]) setDate(key)
  }, [buildDate, byDate])

  const rows = byDate[date] ?? []
  // 标题说清楚这一天最早能回到哪一年——比「N 年前」更有信息量，也随日期自己变。
  const earliest = rows.find((r) => r.item)?.year ?? null
  return (
    <div className="flex flex-col rounded-2xl border border-line/80 bg-surface/25 p-6 sm:p-8 lg:min-h-[var(--memory-card-h)]">
      <Eyebrow><SiteText id="home-today-eyebrow" /></Eyebrow>
      {/* 卡片内标题：比节标题低一级，不和「回到过去，只需要一晚。」抢主次 */}
      <h3 className="mt-3 text-h3 font-semibold text-ink">
        {earliest ? <SiteText id="home-today-title" vars={{ year: earliest }} /> : <SiteText id="home-today-empty" />}
      </h3>
      <TodayInHistoryList key={date} rows={rows} />
    </div>
  )
}
