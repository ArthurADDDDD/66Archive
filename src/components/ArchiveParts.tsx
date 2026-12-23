'use client'

import type { ReactNode } from 'react'
import { ArchiveLiveAlert } from './ArchiveLiveAlert'
import { useSiteCopy } from './LiveContentProvider'
import { RoomHeader } from './primitives'
import { SiteText } from './SiteText'

/**
 * 录播室里「加载外壳」和「接管后的正文」共用的几块。
 *
 * 两棵树画的是同一屏：外壳先随 HTML 到，档案载荷到了再由 Timeline 接管。
 * 样子差一像素，接管那一刻整页就跳一下，所以这几块只写一份，两边都从这里拿。
 */

export function ArchiveHead() {
  const copy = useSiteCopy()
  return (
    <section className="pb-10 pt-8 sm:pb-12 sm:pt-12">
      <RoomHeader
        sign={copy.nav.find((item) => item.id === 'archive')?.label ?? '录播室'}
        title={<SiteText id="archive-title" />}
        lede={<SiteText id="archive-lede" />}
      >
        <ArchiveLiveAlert />
      </RoomHeader>
    </section>
  )
}

/** 三个时期：和大事件页那三块同一种样子。不写每段有多少条。 */
export const ARCHIVE_ERA_CLASS = 'ui-press block min-w-0 border-t-[4px] px-2.5 pb-3 pt-2.5 text-left sm:px-5 sm:pb-4 sm:pt-3.5'

export function ArchiveEraLabel({ label, detail }: { label: string; detail: string }) {
  return (
    <>
      <span className="block whitespace-nowrap font-sign text-[1.125rem] leading-tight sm:text-[1.5rem]">{label}</span>
      <span className="mt-0.5 block text-meta text-muted tnum">{detail}</span>
    </>
  )
}

/** 一年一格：年份是大字，底下两行是那一年里真实的标题。 */
export const ARCHIVE_YEAR_CLASS = 'px-panel px-pick ui-press flex min-h-[104px] min-w-0 flex-col p-3 text-left sm:min-h-[124px] sm:p-4'

export function ArchiveYearCard({
  year,
  color,
  count,
  titles,
  empty = false,
}: {
  year: number
  color?: string
  /** 只在读者自己开着筛选时才给：那时它说的是「这一年有几条符合」。 */
  count?: ReactNode
  titles?: readonly string[]
  empty?: boolean
}) {
  return (
    <>
      <span className="flex items-baseline justify-between gap-2">
        <span className="font-sign text-[1.875rem] leading-none tnum sm:text-[2.25rem]" style={color ? { color } : undefined}>{year}</span>
        {count !== undefined && <span className="shrink-0 text-meta text-muted tnum">{count}</span>}
      </span>
      <span className="mt-2.5 block space-y-1 sm:mt-3">
        {titles?.slice(0, 2).map((title) => (
          <span key={title} className="block truncate text-meta leading-snug text-muted">{title}</span>
        ))}
        {empty && <span className="block text-meta text-faint">暂无符合条件的内容</span>}
      </span>
    </>
  )
}
