'use client'

import { useMemo } from 'react'
import { TimelineRail, type TimelineRailMark } from './TimelineRail'

export type HomeSectionRailItem = {
  id: string
  label: string
  meta: string
  color: string
}

/** 首页右侧的章节刻度：一节一格。 */
export function HomeSectionRail({ sections }: { sections: HomeSectionRailItem[] }) {
  // 必须 memo：TimelineRail 按 marks 的身份重建 IntersectionObserver，
  // 每次渲染都给一份新数组等于每次渲染都重挂一遍观察器。
  const marks = useMemo<TimelineRailMark[]>(
    () => sections.map((section, i) => ({ id: section.id, meta: section.meta, title: section.label, color: section.color, weight: i === 0 ? 'lead' : 'major' })),
    [sections],
  )
  return (
    <TimelineRail
      marks={marks}
      ariaLabel="首页章节"
      positionLabel="首页阅读位置"
      height="clamp(14rem,40vh,26rem)"
      magnify={{ radius: 0.115, scale: 2.25 }}
    />
  )
}
