'use client'

import type { StorySection } from '@/lib/story-years'
import { CHRONICLE_ERAS, inEra, type ChronicleEraId } from '@/lib/chronicle-eras'

function rangeLabel(sections: StorySection[], to: number | null): string {
  if (sections.length === 0) return ''
  const first = sections[0].year
  return to === null ? `${first}—现在` : `${first}—${sections[sections.length - 1].endYear}`
}

/**
 * 三个时代的切换。手机上三格平分一行（时代名 + 年份 + 节点数），不横向滚动。
 * 用真 tablist 语义：左右键在三段之间切换。
 */
export function ChronicleEraTabs({
  sections,
  era,
  onChange,
}: {
  sections: StorySection[]
  era: ChronicleEraId
  onChange: (era: ChronicleEraId) => void
}) {
  return (
    <div
      role="tablist"
      aria-label="大事件分段"
      className="grid grid-cols-[1fr_1.3fr_1fr] gap-1.5 sm:grid-cols-3 sm:gap-3"
      onKeyDown={(event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
        const at = CHRONICLE_ERAS.findIndex((item) => item.id === era)
        const next = CHRONICLE_ERAS[(at + (event.key === 'ArrowLeft' ? -1 : 1) + CHRONICLE_ERAS.length) % CHRONICLE_ERAS.length]
        onChange(next.id)
        requestAnimationFrame(() => document.getElementById(`chronicle-era-tab-${next.id}`)?.focus())
      }}
    >
      {CHRONICLE_ERAS.map((item) => {
        const own = inEra(sections, item.id)
        const selected = item.id === era
        return (
          <button
            key={item.id}
            id={`chronicle-era-tab-${item.id}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls="chronicle-era-panel"
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.id)}
            className={`ui-press min-h-16 min-w-0 border-t-[4px] px-3 pb-3 pt-2.5 text-left transition-colors sm:px-5 sm:pb-4 sm:pt-4 ${
              selected ? 'bg-raised text-ink' : 'bg-surface text-muted hover:bg-surface hover:text-ink'
            }`}
            style={{ borderColor: selected ? item.color : 'rgb(var(--c-line))' }}
          >
            <span className="block truncate text-control font-medium sm:font-sign sm:text-[1.5rem] xl:text-[2.25rem] sm:font-normal sm:leading-tight">{item.label}</span>
            <span className="mt-0.5 flex flex-wrap items-baseline gap-x-3 text-meta text-muted tnum">
              {/* 手机上一格只有三分之一屏宽，年份写两位（06—14），不然会被截成「2006—20…」 */}
              <span className="sm:hidden">{rangeLabel(own, item.to).replace(/20(\d\d)/g, '$1')}</span>
              <span className="max-sm:hidden">{rangeLabel(own, item.to)}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** 一段读完：接到下一段（最后一段不显示）。 */
export function ChronicleEraNext({
  sections,
  era,
  onChange,
}: {
  sections: StorySection[]
  era: ChronicleEraId
  onChange: (era: ChronicleEraId) => void
}) {
  // 读完一段，底部同时给「上一段」和「下一段」：第一段只有下一段、最后一段只有上一段，
  // 只有一张时占满整行，两张时左右并排（左边往回、右边往后，和箭头方向一致）。
  const at = CHRONICLE_ERAS.findIndex((item) => item.id === era)
  const prev = CHRONICLE_ERAS[at - 1]
  const next = CHRONICLE_ERAS[at + 1]
  if (!prev && !next) return null
  const card = (target: (typeof CHRONICLE_ERAS)[number], direction: 'prev' | 'next') => {
    const own = inEra(sections, target.id)
    return (
      <button
        key={direction}
        type="button"
        onClick={() => onChange(target.id)}
        className={`ui-press w-full border-t-[4px] bg-surface px-5 py-5 transition-colors hover:bg-raised sm:px-7 ${direction === 'next' ? 'sm:text-right' : ''} text-left`}
        style={{ borderColor: target.color }}
      >
        <span className="block text-meta text-muted">{direction === 'prev' ? '上一段' : '下一段'}</span>
        <span className="mt-1 block font-sign text-h2 leading-tight text-ink">{target.label}</span>
        <span className="mt-1 block text-control text-muted tnum">{rangeLabel(own, target.to)}</span>
      </button>
    )
  }
  return (
    <nav aria-label="切换时代" className={`mt-10 grid gap-3 ${prev && next ? 'sm:grid-cols-2' : ''}`}>
      {prev && card(prev, 'prev')}
      {next && card(next, 'next')}
    </nav>
  )
}

/**
 * 电脑端页头里的紧凑分段（lg 起）：正文顶部那排大按钮滚出视口后才出现，
 * 页头本身是 sticky，所以读到哪儿都能一键换时代；滚回顶部它就收起，不和大按钮重复。
 * 位置在导航与「去录播室」之间——那一段在宽屏上本来是空的。
 */
export function ChronicleEraCompact({
  era,
  onChange,
  visible,
}: {
  era: ChronicleEraId
  onChange: (era: ChronicleEraId) => void
  visible: boolean
}) {
  return (
    <div
      role="group"
      aria-label="切换时代"
      aria-hidden={!visible}
      className={`ml-auto hidden shrink-0 items-center transition-opacity duration-200 xl:flex ${visible ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
    >
      {CHRONICLE_ERAS.map((item) => {
        const selected = item.id === era
        return (
          <button
            key={item.id}
            type="button"
            tabIndex={visible ? 0 : -1}
            aria-pressed={selected}
            onClick={() => onChange(item.id)}
            className={`tab-door ui-press flex h-11 items-center whitespace-nowrap px-3 text-meta transition-colors ${selected ? 'text-ink' : 'text-muted hover:text-ink'}`}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}
