'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { ResolvedBeat } from '@/lib/narrative'
import type { StorySection } from '@/lib/story-years'
import { applyLiveStoryYears } from '@/lib/live-content'
import { inEra, type ChronicleEraId } from '@/lib/chronicle-eras'
import { formatDuration } from '@/lib/ui'
import { contentOpenProps } from '@/lib/analytics-target'
import { MediaFrame } from './MediaFrame'
import { PixelIcon } from './PixelIcon'
import { RoomHeader } from './primitives'
import { useLiveContent, useSiteCopy } from './LiveContentProvider'
import { SiteText } from './SiteText'
import { ChronicleEraNext, ChronicleEraTabs } from './ChronicleEraTabs'

/**
 * 故事模式：一年一关，关口插着一面旗，沿着往下走。
 *
 * 这里回答的是「我们知道她走过什么」，档案模式回答「我们保存了什么」。
 * 所以一段时间里可以只有故事、没有录像（2011 年就是这样），页面照常讲故事，
 * 不再把「站内没有录像」写成「这一年是空白」。
 *
 * 分三种视觉层级制造滚动节奏：
 *   highlight：一张或多张完整 featured memory（封面 / 一句话 / Secondary）。
 *   normal：紧凑 Hero 行。
 *   sparse：这一段没有可讲的节点，只留一句实话。
 *
 * 条目来自 STORY_ACTS 的策展列表（归位逻辑见 lib/story-years.ts），不是这里重新挑的。
 * 日期与标题分成固定两行，标题永远从同一条左边线起，不因为前面有没有小标签而左右浮动。
 */
export function StoryTimeline({
  sections: baselineSections,
  latestYear,
  onOpenArchive,
  era,
  onEraChange,
}: {
  sections: StorySection[]
  latestYear: number
  onOpenArchive: (year: number) => void
  /** 当前显示的时代（视频 / 斗鱼156277 / 抖音），见 lib/chronicle-eras.ts */
  era: ChronicleEraId
  onEraChange: (era: ChronicleEraId) => void
}) {
  const { narrative } = useLiveContent()
  const sections = applyLiveStoryYears(baselineSections, narrative?.storyActs, narrative?.deletedIds ?? [])
  const visible = inEra(sections, era)
  const copy = useSiteCopy()
  const sign = copy.nav.find((item) => item.id === 'chronicle')?.label ?? '大事件'
  return (
    <main className="ui-page-in site-container px-page pb-20">
      <section className="pb-10 pt-8 sm:pb-14 sm:pt-12">
        <RoomHeader
          sign={sign}
          title={<SiteText id="chronicle-title" />}
          lede={<SiteText id="chronicle-lede" />}
        />
      </section>

      <div id="chronicle-era-tabs" className="scroll-mt-24">
        <ChronicleEraTabs sections={sections} era={era} onChange={onEraChange} />
      </div>

      <div id="chronicle-era-panel" role="tabpanel" aria-labelledby={`chronicle-era-tab-${era}`} className="relative mt-16">
        {visible.map((section) => (
          <StorySectionBlock key={section.year} section={section} latestYear={latestYear} onOpenArchive={onOpenArchive} />
        ))}
      </div>

      <ChronicleEraNext sections={sections} era={era} onChange={onEraChange} />

      <p className="mt-8 text-meta text-faint">
        <SiteText
          id="chronicle-footer-hint"
          vars={{
            link: (
              <Link href="/archive/" prefetch={false} className="text-live underline underline-offset-4 hover:text-ink">
                <SiteText id="chronicle-footer-link" />
              </Link>
            ),
          }}
        />
      </p>
    </main>
  )
}

const KIND_PRESENTATION: Record<StorySection['kind'], { pad: string; year: string }> = {
  highlight: { pad: 'pb-20 pt-8 sm:pb-28 sm:pt-10', year: 'text-[3rem] sm:text-[3.75rem] xl:text-[5.25rem] text-ink' },
  normal: { pad: 'pb-16 pt-8 sm:pb-24 sm:pt-10', year: 'text-[2.25rem] sm:text-[3rem] xl:text-[4.5rem] text-ink' },
  sparse: { pad: 'pb-16 pt-6 sm:pb-20 sm:pt-7', year: 'text-[2.25rem] xl:text-[3rem] text-muted' },
}

/**
 * Chronicle 只展示最早的年月：精确到日和结束月份仍留在 Archive。
 * 例如 `2014.11 — 12` 只显示 `2014.11`，不让日期列混用多种精度。
 */
export function chronicleDate(value: string): string {
  let date = value.trim().replace(/^[~～]\s*/, '')

  date = date.replace(/^(\d{4})\.(\d{2})\.\d{2}$/, '$1.$2')
  date = date.replace(/^(\d{4})\.(\d{2})\s*[—–-].*$/, '$1.$2')

  return date
}

function StorySectionBlock({
  section,
  latestYear,
  onOpenArchive,
}: {
  section: StorySection
  latestYear: number
  onOpenArchive: (year: number) => void
}) {
  const p = KIND_PRESENTATION[section.kind]
  const accent = section.accent

  // 一年一关：地面通到左边，左端插着这一年的旗，旗色是当时的时期色。
  return (
    <section
      id={`story-year-${section.year}`}
      className={`story-floor relative scroll-mt-20 grid grid-cols-1 gap-x-[clamp(2rem,5vw,6rem)] gap-y-5 lg:grid-cols-[minmax(10rem,0.24fr)_minmax(0,1fr)] ${p.pad}`}
      style={{ '--level': accent } as CSSProperties}
      aria-label={`${section.label} 年`}
    >
      <PixelIcon name="chronicle" className="story-floor__flag" />
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 lg:sticky lg:top-24 lg:block lg:self-start">
        <p className={`whitespace-nowrap font-sign leading-[0.9] tnum ${p.year}`}>
          {/* 一段年份（2007 — 2009）在宽屏左栏里放不下一行，会压到右边的标题：拆成两行 */}
          {section.label.split(' — ').map((part, i, all) => <span key={part} className="lg:block">{part}{i < all.length - 1 && ' — '}</span>)}
        </p>
        <p className="shrink-0 pb-1 text-meta text-muted tnum lg:mt-4 lg:pb-0">
          {/* 不写这一年有多少条：每一年并排挂着一个数，读起来是在比哪年干得多。
              站内没有录像时说一声；有故事时这只是一句补充，不是「这段时间不知道发生了什么」。 */}
          {section.archiveCount === 0 && section.hasStory && '暂无站内录像'}
        </p>
      </div>

      <div className="min-w-0">
        {section.kind === 'sparse' ? (
          <SparseNote section={section} accent={accent} />
        ) : section.kind === 'highlight' ? (
          <>
            <div className="space-y-8 sm:space-y-10">
              {section.featured.map((beat) => (
                <div id={`story-beat-${beat.id}`} key={beat.id} className={`scroll-mt-24`}>
                  <HeroEvent beat={beat} accent={accent} hideDate={chronicleDate(beat.date) === section.label} />
                </div>
              ))}
            </div>
            {section.secondary.length > 0 && <SecondaryList beats={section.secondary} accent={accent} className="mt-7 sm:mt-9" />}
            <OpenArchiveButton section={section} onOpenArchive={onOpenArchive} className="mt-5" />
          </>
        ) : (
          <>
            {section.hero && (
              <div id={`story-beat-${section.hero.id}`} className="scroll-mt-24">
                <HeroRow beat={section.hero} accent={accent} hideDate={chronicleDate(section.hero.date) === section.label} />
              </div>
            )}
            {section.secondary.length > 0 && <SecondaryList beats={section.secondary} accent={accent} />}
            <OpenArchiveButton section={section} onOpenArchive={onOpenArchive} className="mt-4" />
          </>
        )}

        {section.endYear === latestYear && (
          <p className="mt-3 text-meta text-faint"><SiteText id="chronicle-still-going" /></p>
        )}
      </div>
    </section>
  )
}

/** 这一段没有可讲的节点：有录像就给档案入口，什么都没有就说实话。 */
function SparseNote({ section, accent }: { section: StorySection; accent: string }) {
  if (section.archiveCount === 0) {
    return (
      <div className="py-1.5 lg:pt-4">
        <p className="measure-body text-body text-muted">
          <SiteText id="chronicle-year-empty" />
        </p>
      </div>
    )
  }
  return (
    <div className="py-1.5 lg:pt-4">
      <p className="text-body text-muted tnum">
        <SiteText id="chronicle-year-quiet" />
        <Link
          href={`/archive/?y=${section.year}`}
          prefetch={false}
          className="ml-2 inline-block underline underline-offset-4 transition-opacity hover:opacity-80"
          style={{ color: accent }}
        >
          <SiteText id="chronicle-year-archive" />
        </Link>
      </p>
    </div>
  )
}

/** Type A：完整 Hero。没有真实封面就不放图，也不留同尺寸占位。 */
/**
 * 编年史正文里的封面：左边小图、右边文字。
 *
 * 不用整幅大图：斗鱼那一段会有一半的页面高度都是封面，读起来像在翻相册。
 * 手机 7.5rem、sm 12rem、lg 跟着屏宽在 15–22rem 之间，一张卡的高度大致由文字决定。
 */
const STORY_COVER_WIDTHS = [240, 360, 540, 720] as const
const STORY_COVER_SIZES = '(min-width: 1024px) 19vw, (min-width: 640px) 192px, 120px'

function HeroEvent({ beat, accent, hideDate = false }: { beat: ResolvedBeat; accent: string; hideDate?: boolean }) {
  // null 表示用户尚未手动切换：实时后台值到达时仍可接管默认状态。
  const [manualOpen, setManualOpen] = useState<boolean | null>(null)
  const isOpen = manualOpen ?? beat.expanded !== false
  const displayDate = chronicleDate(beat.date)

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setManualOpen(true)}
        aria-expanded={false}
        className="px-panel px-pick group flex w-[calc(100%-8px)] items-start justify-between gap-4 px-4 py-3.5 text-left"
      >
        <span className="min-w-0">
          <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-meta" style={{ color: accent }}>
            {!hideDate && <span className="tnum">{displayDate}</span>}
            {beat.kicker && <span className="text-muted">{beat.kicker}</span>}
            {beat.important && <MilestoneBadge />}
          </span>
          <span className="mt-1 block text-body font-semibold text-ink">{beat.title}</span>
        </span>
        <span className="shrink-0 text-meta text-muted group-hover:text-ink">展开</span>
      </button>
    )
  }

  const link = (children: ReactNode, extra: { className?: string; hidden?: boolean } = {}) =>
    beat.href ? (
      <Link
        href={beat.href}
        prefetch={false}
        target={beat.external ? '_blank' : undefined}
        rel={beat.external ? 'noreferrer' : undefined}
        {...contentOpenProps(beat.href)}
        className={extra.className}
        tabIndex={extra.hidden ? -1 : undefined}
        aria-hidden={extra.hidden || undefined}
      >
        {children}
      </Link>
    ) : (
      <span className={extra.className}>{children}</span>
    )

  return (
    <div className="group">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1 text-control" style={{ color: accent }}>
          {!hideDate && <span className="tnum">{displayDate}</span>}
          {beat.kicker && <span className="text-muted">{beat.kicker}</span>}
          {beat.important && <MilestoneBadge />}
        </div>
        <button
          type="button"
          onClick={() => setManualOpen(false)}
          aria-expanded
          className="tap-area relative shrink-0 text-meta text-faint transition-colors hover:text-ink"
        >
          收起
        </button>
      </div>

      {/*
        精选卡：小封面 + 文字。
        - 手机：封面和标题并排，正文在下面占满整行（7rem 小图旁边塞正文，一行只剩几个字）。
        - sm 起：左图右文。封面宽度用 rem，跟着字号走，4K 下不会变成一小块。
        - 正文宽度按所在栏的百分比（lg 起 85%）：1080p 和 4K 下换行位置成比例，不用固定字数。
        只有封面和标题是链接：正文在手机上可以「展开全文」，按钮不能套在链接里。
      */}
      <div
        className={`mt-2.5 ${beat.cover ? 'grid grid-cols-[7.5rem_minmax(0,1fr)] items-start gap-x-4 gap-y-2 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-x-6 lg:grid-cols-[clamp(15rem,19vw,22rem)_minmax(0,1fr)]' : ''}`}
      >
        {beat.cover &&
          link(
            <MediaFrame
              src={beat.cover}
              alt={beat.title}
              className="aspect-video w-full rounded-sm"
              widths={STORY_COVER_WIDTHS}
              sizes={STORY_COVER_SIZES}
            >
              {beat.durationMinutes && (
                <span className="absolute bottom-1 right-1 rounded-sm bg-base px-1 py-px font-mono text-[0.6875rem] text-ink/90 tnum">
                  {formatDuration(beat.durationMinutes)}
                </span>
              )}
            </MediaFrame>,
            { className: 'block sm:row-span-2', hidden: true },
          )}
        <h3 className="min-w-0 self-center lg:max-w-[85%] text-h3 font-medium leading-snug text-ink sm:self-start sm:text-[clamp(1.25rem,1.6vw,2rem)]">
          {link(beat.title, { className: 'transition-colors group-hover:text-ink' })}
        </h3>
        {(beat.body || beat.emphasis || beat.activity) && (
          <div className={beat.cover ? 'col-span-2 min-w-0 sm:col-span-1 sm:col-start-2' : 'mt-1.5'}>
            {beat.body && <ClampText text={beat.body} />}
            {beat.emphasis && (
              <p className="mt-3 text-control font-semibold" style={{ color: accent }}>
                {beat.emphasis}
              </p>
            )}
            {beat.activity && <ActivityTimeline activity={beat.activity} accent={accent} />}
          </div>
        )}
      </div>
    </div>
  )
}

/**
 * 手机上正文超过 4 行先收起，给一个「展开全文」。桌面不截断。
 * 只在真的放不下时出现按钮（量 scrollHeight），短正文不会多一个没用的按钮。
 */
function ClampText({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null)
  const [open, setOpen] = useState(false)
  const [overflows, setOverflows] = useState(false)

  useEffect(() => {
    const node = ref.current
    if (!node) return
    const measure = () => setOverflows(node.scrollHeight - node.clientHeight > 2)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [text])

  return (
    <>
      <p ref={ref} className={`text-body text-ink/80 lg:max-w-[85%] ${open ? '' : 'max-sm:line-clamp-4'}`}>
        {text}
      </p>
      {(overflows || open) && (
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="tap-area relative mt-1 text-meta text-live sm:hidden"
          aria-expanded={open}
        >
          {open ? '收起' : '展开全文'}
        </button>
      )}
    </>
  )
}

function ActivityTimeline({ activity, accent }: { activity: NonNullable<ResolvedBeat['activity']>; accent: string }) {
  const max = Math.max(...activity.points.map((point) => point.count), 1)

  // 尺寸全部用 rem / em：跟着字号缩放，高分屏上不会是一排 10px 的小字。
  return (
    <div className="mt-5 rounded-md bg-surface px-3 pb-3 pt-3.5 sm:px-5 lg:max-w-[85%]">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
        <p className="text-meta font-medium text-ink/90">{activity.label}</p>
        <p className="text-meta text-faint"><SiteText id="chronicle-activity-note" /></p>
      </div>
      <div
        className="relative mt-3 grid items-end gap-1 pt-4"
        style={{ gridTemplateColumns: `repeat(${activity.points.length}, minmax(0, 1fr))` }}
        role="img"
        aria-label={`${activity.label}：${activity.points.map((point) => `${point.year} 年 ${point.count} ${activity.unit}`).join('，')}`}
      >
        <span aria-hidden className="absolute inset-x-0 bottom-[1.65rem] h-[2px] bg-line" />
        {activity.points.map((point) => (
          <div key={point.year} className="relative z-10 flex min-w-0 flex-col items-center">
            <span className="text-[0.75rem] text-muted tnum">{point.count}</span>
            <span
              aria-hidden
              className="mb-1.5 mt-1 w-[clamp(0.6rem,1.6vw,1.5rem)]"
              style={{ height: `${0.4 + (point.count / max) * 3}rem`, background: accent }}
            />
            {/* 手机上一行放 9 个完整年份太挤，只写后两位 */}
            <span className="mt-1 text-[0.75rem] text-faint tnum">
              <span className="max-sm:hidden">{point.year}</span>
              <span className="sm:hidden">’{String(point.year).slice(2)}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

/** 关键节点：不用奖杯也不用描边牌子，一扇亮着的窗加两个字。右侧导轨沿用同一个记号。 */
function MilestoneBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 text-ink">
      <span aria-hidden className="lamp-lit h-3 w-[0.4375rem] rounded-lamp" />
      <SiteText id="chronicle-milestone" />
    </span>
  )
}

/**
 * 非精选条目：一行一件事。日期在左、标题在右，标题下面留一两行说明，不点进去也知道讲什么。
 * 整列标题从同一条线起；手机上日期换到标题上面。文字宽度与精选卡一样按所在栏的百分比（lg 起 85%）。
 * 没有链接的节点（年度数据、阶段说明）同样排版，只是标题不可点。
 */
function CompactEvent({ beat, accent, hideDate = false }: { beat: ResolvedBeat; accent: string; hideDate?: boolean }) {
  const displayDate = chronicleDate(beat.date)
  const title = beat.title?.trim()
  const body = beat.body?.trim()
  // 阶段说明常常只有正文：拿正文当标题，不重复显示两遍。
  const heading = title || body || ''
  const summary = body && body !== heading ? body : ''

  return (
    <>
      <span className={`flex flex-wrap items-baseline gap-x-3 text-control tnum sm:block ${hideDate ? 'max-sm:hidden' : ''}`} style={{ color: accent }}>
        {!hideDate && displayDate}
      </span>
      <span className="block min-w-0">
        <span className="block text-body font-medium text-ink underline decoration-transparent decoration-2 underline-offset-[5px] transition-colors group-hover:decoration-[color:var(--level)] sm:text-h3 sm:leading-snug lg:max-w-[85%]">
          {heading}
        </span>
        {(beat.kicker || beat.important) && (
          <span className="mt-0.5 flex flex-wrap items-center gap-x-3 text-meta text-muted">
            {beat.kicker && <span>{beat.kicker}</span>}
            {beat.important && <MilestoneBadge />}
          </span>
        )}
        {summary && <span className="mt-1 line-clamp-2 text-control leading-relaxed text-muted lg:max-w-[85%]">{summary}</span>}
      </span>
    </>
  )
}

function CompactEventLink({ beat, className, children }: { beat: ResolvedBeat; className: string; children: ReactNode }) {
  if (!beat.href) return <div className={className}>{children}</div>
  return (
    <Link
      href={beat.href}
      prefetch={false}
      target={beat.external ? '_blank' : undefined}
      rel={beat.external ? 'noreferrer' : undefined}
      {...contentOpenProps(beat.href)}
      className={`group ${className}`}
    >
      {children}
    </Link>
  )
}

const EVENT_ROW = 'grid gap-x-6 gap-y-0.5 py-3 sm:grid-cols-[5rem_minmax(0,1fr)] sm:py-3.5'

/** 没有精选卡的年份，第一条也用同样的行。 */
function HeroRow({ beat, accent, hideDate = false }: { beat: ResolvedBeat; accent: string; hideDate?: boolean }) {
  return (
    <CompactEventLink beat={beat} className={EVENT_ROW}>
      <CompactEvent beat={beat} accent={accent} hideDate={hideDate} />
    </CompactEventLink>
  )
}

function SecondaryList({
  beats,
  accent,
  className = '',
}: {
  beats: ResolvedBeat[]
  accent: string
  className?: string
}) {
  return (
    <ul className={`divide-y divide-line/50 border-t border-line/50 ${className}`}>
      {beats.map((beat) => (
        <li id={`story-beat-${beat.id}`} key={beat.id} className="scroll-mt-24">
          <CompactEventLink beat={beat} className={EVENT_ROW}>
            <CompactEvent beat={beat} accent={accent} />
          </CompactEventLink>
        </li>
      ))}
    </ul>
  )
}

function OpenArchiveButton({
  section,
  onOpenArchive,
  className = '',
}: {
  section: StorySection
  onOpenArchive: (year: number) => void
  className?: string
}) {
  if (section.archiveCount === 0) return null
  return (
    <button
      onClick={() => onOpenArchive(section.year)}
      className={`px-btn px-btn--quiet ${className}`}
    >
      <SiteText id="chronicle-open-year" />
    </button>
  )
}
