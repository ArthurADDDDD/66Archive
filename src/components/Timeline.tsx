'use client'

import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { useSearchParams } from 'next/navigation'
import { initialArchiveView, readArchiveQuery, writeArchiveQuery } from '@/lib/archive-query'
import type { TimelineEntry } from '@/lib/data'
import { buildEntrySearchIndex, matchesSearch, parseSearchQuery, type EntrySearchIndex, type GameAliasMap } from '@/lib/archive-search'
import { MONTH_CN } from '@/lib/ui'
import { EntryGrid } from './EntryGrid'
import { EntryRow } from './EntryRow'
import { applyTagSelection, EMPTY_TAG_SELECTION, EntryTagFilter, hasTagSelection, type EntryTagSelection } from './EntryTagFilter'
import { EntryViewToggle, useEntryView } from './EntryViewMode'
import { EMPTY_FILTERS, FilterRail, type Filters } from './FilterRail'
import { ERAS, type Era } from '@/lib/archive-nav'
import { SearchField } from './SearchField'
import { MobileQuickNav } from './ScrollAffordances'
import { SiteNav } from './SiteNav'
import { ResumeStrip } from './Trail'
import { SiteText } from './SiteText'
import { ARCHIVE_ERA_CLASS, ARCHIVE_YEAR_CLASS, ArchiveEraLabel, ArchiveHead, ArchiveYearCard } from './ArchiveParts'
import { useSiteTexts } from './LiveContentProvider'
import { eraTone } from '@/config/site'

type MonthSummary = {
  count: number
  /** 时长占比前三的标题，minutes=0 表示这条时长未知（仍会显示标题，但不会进构成条）。 */
  titles: { title: string; minutes: number }[]
  durationMinutes: number
  durationCount: number
}

/** 构成条 / 词条时长 tag 共用的一组色板，只在同一张卡内部分配，不是跨页面的品牌色。 */
const TITLE_PALETTE = [eraTone.live, eraTone.video, 'var(--tone-violet)']
const OTHER_SEGMENT_COLOR = 'var(--tone-idle)'

/** 把「前三标题的分钟数」换算成构成条的色段；未覆盖到的已知时长归进一段「其他」，不会凭空多出或漏掉。 */
function buildTitleSegments(summary: MonthSummary) {
  const total = summary.durationMinutes
  if (total <= 0) return []
  const known = summary.titles.filter((title) => title.minutes > 0)
  const segments = known.map((title, index) => ({
    key: title.title,
    pct: (title.minutes / total) * 100,
    color: TITLE_PALETTE[index % TITLE_PALETTE.length],
  }))
  const rest = total - known.reduce((sum, title) => sum + title.minutes, 0)
  if (rest > 0.5) segments.push({ key: '__other', pct: (rest / total) * 100, color: OTHER_SEGMENT_COLOR })
  return segments
}

/**
 * 分片加载时（`ArchiveLoader`）Timeline 先只拿到一部分年份。年份总表、各年条数这些
 * 「全局」数字由构建期的 `yearIndex` 给，已加载的部分才用条目自己算——这样年份按钮与总数
 * 从第一帧起就是对的，不会随后台补齐跳动。不传这组 props 就是旧行为（条目即全部）。
 */
export type TimelineYearIndex = { year: number; count: number; months: number; titles?: string[] }
export type TimelineLoadState = { loadedYears: ReadonlySet<number>; complete: boolean; failed: boolean }
export type TimelineNeed = { year: (year: number) => void; all: () => void; retry: (year: number) => void }
const ALL_MONTHS = Array.from({ length: 12 }, (_, index) => index + 1)

/** 载荷没带别名表（边缘上的上一版）时用的空表；放在模块里，免得每次渲染都换一个对象、让索引白算。 */
const NO_ALIASES: GameAliasMap = {}

/**
 * 归一化后的搜索字段，按条目对象缓存。分片加载下 `entries` 会随后台补齐不断变长，但已有条目的对象不变，
 * 所以缓存键只用条目：别名表随分片合并会换对象，可每条记录用到的别名都在它自己那一片里、不会变。
 * 用 WeakMap：换数据版本（整页重载 / key 变）后旧条目随之回收。
 */
const SEARCH_INDEX_CACHE = new WeakMap<TimelineEntry, EntrySearchIndex>()

/** 上一次按返回 / 前进的时刻：退回来的人由浏览器放回原来的位置，不能再替他滚到月份列表。 */
let lastPopState = -Infinity
if (typeof window !== 'undefined') window.addEventListener('popstate', () => { lastPopState = performance.now() })

/** 这次打开是「新来的」，还是刷新、返回回来的。 */
function isFreshArrival(): boolean {
  if (performance.now() - lastPopState < 5_000) return false
  const [navigation] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
  // 整页刷新 / 返回只影响刚打开的那一页；之后在站内点进来的仍算新来的。
  return !navigation || navigation.type === 'navigate' || !navigation.name.includes('/archive/')
}

function RetryLoad({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="tap-area relative ml-2 text-live underline underline-offset-4">
      <SiteText id="archive-load-again" />
    </button>
  )
}

export function Timeline({
  entries,
  isDemo,
  gameAliases,
  yearIndex,
  loadState,
  need,
}: {
  entries: TimelineEntry[]
  isDemo: boolean
  yearIndex?: TimelineYearIndex[]
  loadState?: TimelineLoadState
  need?: TimelineNeed
  hiddenUnreviewed?: number
  /** 游戏 id → 搜索用别名（载荷顶层的可选表）。没有时搜索只认显示名。 */
  gameAliases?: GameAliasMap
  /** 录播室页头右侧插槽（面包屑 / 回编年史入口） */
}) {
  const years = useMemo(
    () => yearIndex
      ? yearIndex.map((item) => item.year).sort((a, b) => b - a)
      : [...new Set(entries.map((entry) => Number(entry.date.slice(0, 4))))].sort((a, b) => b - a),
    [entries, yearIndex],
  )
  const latestYear = years[0] ?? new Date().getFullYear()
  const complete = loadState?.complete ?? true
  const loadedYears = loadState?.loadedYears
  const yearLoaded = useCallback((year: number) => !loadedYears || loadedYears.has(year), [loadedYears])
  const indexByYear = useMemo(() => new Map((yearIndex ?? []).map((item) => [item.year, item])), [yearIndex])
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)
  // 首次渲染就按地址里的 ?y= 定年份：载荷分片后「还没取到的那一年」不能先当默认年请求一遍再改。
  // Timeline 只在载荷到手后才渲染（见 ArchiveLoader），所以这里读 window 不会碰服务端渲染。
  const [activeYear, setActiveYear] = useState(() =>
    typeof window === 'undefined' ? latestYear : initialArchiveView(window.location.search, years).year)
  const [activeMonth, setActiveMonth] = useState<number | null>(null)
  // 展开状态改成集合：档案是用来对照着查的，逐条互斥地开合每次只能看见一条。
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())
  // 默认旧→新：点进某个月，最上面应该是那个月的第一场，顺着往下读就是那段时间发生的顺序。
  const [order, setOrder] = useState<'desc' | 'asc'>('asc')
  const [sheetOpen, setSheetOpen] = useState(false)
  const t = useSiteTexts()
  // 月内的游戏 / 标签筛选。只作用于当前这一批条目，换年换月即清空，也不碰全局筛选。
  // 写进地址：点进一条再返回，还是筛着的样子。
  const [tagSelection, setTagSelection] = useState<EntryTagSelection>(EMPTY_TAG_SELECTION)
  // 网格视图一次只展开一条：整行插入的详情面板很高，同时开两块就没法对照了。
  const [gridExpandedId, setGridExpandedId] = useState<string | null>(null)
  const { view, setView, compact } = useEntryView()
  const searchRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const monthArchiveRef = useRef<HTMLElement>(null)
  const timeNavRef = useRef<HTMLElement>(null)
  const sheetRef = useRef<HTMLDialogElement>(null)
  const sheetPanelRef = useRef<HTMLDivElement>(null)
  const headerFilterRef = useRef<HTMLButtonElement>(null)
  /** 实际打开面板的那个按钮：页头和浮动导航各有一个，关掉后回到按下的那一个。 */
  const sheetOpenerRef = useRef<HTMLElement | null>(null)
  const sheetTitleId = useId()
  const sheetDescriptionId = useId()

  const monthsForYear = useCallback(
    (year: number) =>
      !yearLoaded(year) ? ALL_MONTHS : [...new Set(entries.filter((entry) => Number(entry.date.slice(0, 4)) === year).map((entry) => Number(entry.date.slice(5, 7))))].sort(
        (a, b) => b - a,
      ),
    [entries, yearLoaded],
  )

  const searchParams = useSearchParams()
  const search = searchParams.toString()
  const appliedSearch = useRef<string | null>(null)
  /** 带着 ?y=&m= 的链接点进来：那个月的列表画出来以后直接送到眼前，不用自己往下找。 */
  const landOnMonth = useRef(false)
  /** 刚换了筛选（或带着筛选、没指定年份点进来）：眼前这一段要是一条都没有，就带到最近的有结果的那年。 */
  const seekResults = useRef(false)

  useEffect(() => {
    // Local controls already applied this state. Avoid replaying each keystroke.
    if (appliedSearch.current === search) return
    const initial = appliedSearch.current === null
    appliedSearch.current = search
    if (initial && !search) return
    const restored = readArchiveQuery(search, years, monthsForYear)
    setActiveYear(restored.year)
    setActiveMonth(restored.month)
    setFilters(restored.filters)
    // Expanded rows belong to the previous result set.
    setExpanded(new Set())
    setTagSelection(restored.tagSelection)
    setGridExpandedId(null)
    setSheetOpen(false)
    seekResults.current = !new URLSearchParams(search).has('y')
    if (initial && restored.month !== null && !restored.filters.q && isFreshArrival()) landOnMonth.current = true
  }, [search, monthsForYear, years])

  const writeUrl = useCallback((nextFilters: Filters, year: number, month: number | null, tags?: EntryTagSelection) => {
    const qs = writeArchiveQuery(nextFilters, year, month, latestYear, tags)
    appliedSearch.current = qs
    window.history.replaceState(null, '', qs ? `?${qs}` : window.location.pathname)
  }, [latestYear])

  const hrefFor = useCallback((year: number, month: number | null) => {
    // Choosing a date exits full-library text search but retains other filters.
    const qs = writeArchiveQuery({ ...filters, q: '' }, year, month, latestYear)
    return `/archive/${qs ? `?${qs}` : ''}`
  }, [filters, latestYear])

  const set = useCallback((patch: Partial<Filters>) => {
    // 范围一变，挂在旧范围上的月内标签筛选就没有意义了——清掉，别让上一批的标签压着新结果。
    setTagSelection(EMPTY_TAG_SELECTION)
    setGridExpandedId(null)
    // 地址在事件里写，不写进 setFilters 的更新函数：更新函数在渲染阶段执行，而 history.replaceState
    // 会让 Next 的路由跟着更新，React 因此报「渲染 Timeline 时更新了 Router」。
    // 调用方都按当前 filters 算补丁、每次事件只调一次，所以直接在当前值上合并。
    const next = { ...filters, ...patch }
    setFilters(next)
    seekResults.current = true
    writeUrl(next, activeYear, activeMonth)
  }, [activeMonth, activeYear, filters, writeUrl])

  const changeTags = useCallback((next: EntryTagSelection) => {
    setTagSelection(next)
    setGridExpandedId(null)
    writeUrl(filters, activeYear, activeMonth, next)
  }, [activeMonth, activeYear, filters, writeUrl])

  const selectYear = useCallback((year: number) => {
    const nextFilters = filters.q ? { ...filters, q: '' } : filters
    seekResults.current = false
    setActiveYear(year)
    setActiveMonth(null)
    setFilters(nextFilters)
    setExpanded(new Set())
    setTagSelection(EMPTY_TAG_SELECTION)
    setGridExpandedId(null)
    writeUrl(nextFilters, year, null)
    // 手机端年度卡与月份索引相隔较远：选完年份后直接把月份送到视线里。
    if (window.matchMedia('(max-width: 639px)').matches) {
      requestAnimationFrame(() => {
        monthArchiveRef.current?.scrollIntoView({
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
          block: 'start',
        })
      })
    }
  }, [filters, writeUrl])

  const selectMonth = useCallback((month: number | null) => {
    setActiveMonth(month)
    setExpanded(new Set())
    setTagSelection(EMPTY_TAG_SELECTION)
    setGridExpandedId(null)
    writeUrl(filters, activeYear, month)
  }, [activeYear, filters, writeUrl])

  /** 从月度年表点一个月：选中之后条目列表会出现在年表下方，点击本身不会自动带你去看——这里补上那一步。 */
  const selectMonthAndScroll = useCallback((month: number | null) => {
    selectMonth(month)
    if (month === null) return
    requestAnimationFrame(() => {
      listRef.current?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        block: 'start',
      })
    })
  }, [selectMonth])

  const aliases = gameAliases ?? NO_ALIASES
  // 归一化后的字段每条只算一次；每敲一个字只解析一次查询，再逐条比对。
  // 按条目对象缓存（模块级 WeakMap，见上）：后台每补齐一年，只给新到的那一年算索引。
  const searchIndex = useMemo(() => {
    for (const entry of entries) {
      if (!SEARCH_INDEX_CACHE.has(entry)) SEARCH_INDEX_CACHE.set(entry, buildEntrySearchIndex(entry, aliases))
    }
    return SEARCH_INDEX_CACHE
  }, [entries, aliases])
  const searchQuery = useMemo(() => parseSearchQuery(filters.q), [filters.q])

  const matchesFilters = useCallback((entry: TimelineEntry, includeSearch = true) => {
    if (filters.types.length && !filters.types.includes(entry.type)) return false
    if (filters.platforms.length && !filters.platforms.includes(entry.platform)) return false
    if (filters.games.length && !entry.games.some((game) => filters.games.includes(game.id))) return false
    if (filters.onlyAlive && entry.aliveCount === 0) return false
    if (includeSearch && searchQuery) {
      const index = searchIndex.get(entry)
      if (!index || !matchesSearch(index, searchQuery)) return false
    }
    return true
  }, [filters, searchIndex, searchQuery])

  const filtered = useMemo(() => entries.filter((entry) => matchesFilters(entry)), [entries, matchesFilters])
  const filterOnly = useMemo(() => entries.filter((entry) => matchesFilters(entry, false)), [entries, matchesFilters])
  const searching = filters.q.trim().length > 0
  const dirtyFilters = filters.platforms.length + filters.types.length + filters.games.length + Number(filters.onlyAlive)

  // 当前年份还没取到：立刻单独要这一年（比后台补齐优先）。
  useEffect(() => {
    if (!yearLoaded(activeYear)) need?.year(activeYear)
  }, [activeYear, need, yearLoaded])
  // 搜索与筛选是跨年的：一旦有人用，立刻把剩下的年份全部要齐，不再等后台空闲。
  useEffect(() => {
    if (!complete && (searching || dirtyFilters > 0 || sheetOpen)) need?.all()
  }, [complete, dirtyFilters, need, searching, sheetOpen])
  const activeYearPending = !searching && !yearLoaded(activeYear)
  const resultsPending = searching && !complete
  useEffect(() => {
    if (!landOnMonth.current || activeYearPending || activeMonth === null) return
    landOnMonth.current = false
    // 等这一轮画完再滚；用 setTimeout 而不是 rAF，后台标签页里打开也能落对。
    const timer = window.setTimeout(() => listRef.current?.scrollIntoView({ behavior: 'instant', block: 'start' }), 0)
    return () => window.clearTimeout(timer)
  }, [activeMonth, activeYearPending])

  // 点去别的页面前把位置记在这条历史记录上。返回时列表要等数据到齐才画得出来，浏览器自己恢复不了，由这里放回去。
  useEffect(() => {
    const remember = (event: globalThis.MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = event.target instanceof Element ? event.target.closest('a[href^="/"]') : null
      if (!link || link.getAttribute('target') === '_blank') return
      window.history.replaceState({ ...window.history.state, archiveY: Math.round(window.scrollY) }, '')
    }
    document.addEventListener('click', remember, true)
    return () => document.removeEventListener('click', remember, true)
  }, [])
  useEffect(() => {
    if (activeYearPending || resultsPending) return
    const y = (window.history.state as { archiveY?: unknown } | null)?.archiveY
    if (typeof y !== 'number') return
    const back = () => window.scrollTo({ top: y, behavior: 'instant' })
    const first = window.setTimeout(back, 0)
    // 封面、月份卡片陆续撑开高度，稍后再校准一次
    const settle = window.setTimeout(() => {
      back()
      window.history.replaceState({ ...window.history.state, archiveY: null }, '')
    }, 400)
    return () => { window.clearTimeout(first); window.clearTimeout(settle) }
  }, [activeYearPending, resultsPending])

  const yearCounts = useMemo(() => {
    const counts = new Map<number, number>()
    for (const entry of filterOnly) {
      const year = Number(entry.date.slice(0, 4))
      counts.set(year, (counts.get(year) ?? 0) + 1)
    }
    return counts
  }, [filterOnly])

  /** 筛选之后还有记录的年份，新的在前；没开筛选就是空的。 */
  const matchedYears = useMemo(
    () => dirtyFilters > 0 ? [...yearCounts.keys()].sort((a, b) => b - a) : [],
    [dirtyFilters, yearCounts],
  )

  // 只在筛选刚变时带一次路；之后读者自己点到空的年份就留在那儿，由空白处的年份按钮指路。
  useEffect(() => {
    if (!seekResults.current) return
    if (searching) { seekResults.current = false; return }
    // 带着 ?g= 打开的第一轮，筛选还没读进来；数据没到齐也先等着
    if (dirtyFilters === 0 || !complete) return
    seekResults.current = false
    const inYear = filterOnly.filter((entry) => Number(entry.date.slice(0, 4)) === activeYear)
    if (inYear.length > 0) {
      if (activeMonth === null || inYear.some((entry) => Number(entry.date.slice(5, 7)) === activeMonth)) return
      // 结果要等数据到齐才知道，只能在这里改；每换一次筛选最多跑一回。
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setActiveMonth(null)
      writeUrl(filters, activeYear, null)
      return
    }
    if (matchedYears.length === 0) return
    const nearest = matchedYears.reduce((best, year) => Math.abs(year - activeYear) < Math.abs(best - activeYear) ? year : best)
    setActiveYear(nearest)
    setActiveMonth(null)
    setExpanded(new Set())
    writeUrl(filters, nearest, null)
  }, [activeMonth, activeYear, complete, dirtyFilters, filterOnly, filters, matchedYears, searching, writeUrl])

  const selectEra = useCallback((era: Era) => {
    const candidates = years.filter((year) => year >= era.from && year <= era.to)
    // 开着筛选时落到这个时期里有结果的那一年，而不是一律最后一年。
    const target = candidates.find((year) => matchedYears.includes(year)) ?? candidates[0]
    if (target !== undefined) selectYear(target)
  }, [matchedYears, selectYear, years])

  const visible = useMemo(() => {
    if (searching) return filtered
    return filterOnly.filter((entry) => {
      if (Number(entry.date.slice(0, 4)) !== activeYear) return false
      return activeMonth === null || Number(entry.date.slice(5, 7)) === activeMonth
    })
  }, [activeMonth, activeYear, filterOnly, filtered, searching])

  const platformCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const entry of entries) counts.set(entry.platform, (counts.get(entry.platform) ?? 0) + 1)
    return [...counts.entries()].sort((a, b) => b[1] - a[1])
  }, [entries])
  const gameCounts = useMemo(() => {
    const counts = new Map<string, { id: string; name: string; count: number }>()
    for (const entry of entries) {
      for (const game of entry.games) {
        const current = counts.get(game.id) ?? { ...game, count: 0 }
        current.count++
        counts.set(game.id, current)
      }
    }
    return [...counts.values()].sort((a, b) => b.count - a.count)
  }, [entries])

  const activeEra = ERAS.find((era) => activeYear >= era.from && activeYear <= era.to) ?? ERAS[0]
  const activeEraYears = years
    .filter((year) => year >= activeEra.from && year <= activeEra.to)
    .sort((a, b) => a - b)
  // 条数条的基准：本时期最高的一年。用时期内的峰值而不是全站峰值——
  // 否则视频期那几年在斗鱼期的量级面前会全部压成一条看不见的线。
  const yearSummaries = useMemo(() => {
    const accumulators = new Map<number, { months: Set<number>; titleCounts: Map<string, number>; durationMinutes: number; durationCount: number }>()
    for (const entry of filterOnly) {
      const year = Number(entry.date.slice(0, 4))
      const month = Number(entry.date.slice(5, 7))
      const summary = accumulators.get(year) ?? { months: new Set<number>(), titleCounts: new Map<string, number>(), durationMinutes: 0, durationCount: 0 }
      summary.months.add(month)
      summary.titleCounts.set(entry.title, (summary.titleCounts.get(entry.title) ?? 0) + 1)
      if (entry.duration_min) {
        summary.durationMinutes += entry.duration_min
        summary.durationCount++
      }
      accumulators.set(year, summary)
    }
    const summaries = new Map<number, { months: Set<number>; titles: string[]; durationMinutes: number; durationCount: number }>()
    for (const [year, summary] of accumulators) {
      const titles = [...summary.titleCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([title]) => title)
      summaries.set(year, { months: summary.months, titles, durationMinutes: summary.durationMinutes, durationCount: summary.durationCount })
    }
    return summaries
  }, [filterOnly])

  const monthSummaries = useMemo(() => {
    const accumulators = new Map<number, { count: number; titleStats: Map<string, { count: number; minutes: number }>; durationMinutes: number; durationCount: number }>()
    for (const entry of filterOnly) {
      if (Number(entry.date.slice(0, 4)) !== activeYear) continue
      const month = Number(entry.date.slice(5, 7))
      const summary = accumulators.get(month) ?? { count: 0, titleStats: new Map<string, { count: number; minutes: number }>(), durationMinutes: 0, durationCount: 0 }
      summary.count++
      const stat = summary.titleStats.get(entry.title) ?? { count: 0, minutes: 0 }
      stat.count++
      if (entry.duration_min) stat.minutes += entry.duration_min
      summary.titleStats.set(entry.title, stat)
      if (entry.duration_min) {
        summary.durationMinutes += entry.duration_min
        summary.durationCount++
      }
      accumulators.set(month, summary)
    }
    const summaries = new Map<number, MonthSummary>()
    for (const [month, summary] of accumulators) {
      // 排到前面的是时长占大头的那几条，不是出现次数最多的——这份榜单最终要驱动构成条，两者得是同一个口径。
      const titles = [...summary.titleStats.entries()]
        .sort((a, b) => b[1].minutes - a[1].minutes || b[1].count - a[1].count)
        .slice(0, 3)
        .map(([title, stat]) => ({ title, minutes: stat.minutes }))
      summaries.set(month, { count: summary.count, titles, durationMinutes: summary.durationMinutes, durationCount: summary.durationCount })
    }
    return summaries
  }, [activeYear, filterOnly])

  const dirtyCount = dirtyFilters
  const searchLimit = 300
  // visible 是当前范围（这一月 / 这次搜索）；标签筛选只在这个范围里再切一刀。
  const listed = useMemo(() => applyTagSelection(visible, tagSelection), [tagSelection, visible])
  // 默认旧→新，顺着时间往下读；想倒着翻的人一键切回来。
  const ordered = useMemo(() => {
    const list = [...listed]
    list.sort((a, b) => (order === 'desc' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)))
    return list
  }, [listed, order])
  const rendered = searching ? ordered.slice(0, searchLimit) : ordered
  const gridExpandedEntry = gridExpandedId !== null && rendered.some((entry) => entry.id === gridExpandedId) ? gridExpandedId : null
  const allExpanded = rendered.length > 0 && rendered.every((entry) => expanded.has(entry.id))
  const toggleEntry = (id: string) => {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      /**
       * 「在不在输入框里」必须按**任意可编辑元素**判断，不能只比对页头那一个 input。
       * 页面上的搜索框不止一个：浮动导航胶囊里还有一个（用的是 SearchField 自己的
       * ref，不等于 searchRef），手机端弹层里也有一个。只比对 searchRef 的话，在那
       * 些框里打「/」会被 preventDefault 吞掉字符，再把焦点抢回已经滚出视口的页头
       * 搜索框——页面猛地弹回顶部，字还没打出来。档案里有 55 条标题带斜杠。
       */
      const target = event.target
      const inEditable =
        target instanceof HTMLElement &&
        (target.isContentEditable || target.matches('input, textarea, select'))

      // 筛选面板是模态的，背景里的搜索框此时不可聚焦，「/」不该去抢。
      if (event.key === '/' && !inEditable && !sheetRef.current?.open) {
        event.preventDefault()
        searchRef.current?.focus()
      }
      if (event.key === 'Escape') {
        searchRef.current?.blur()
        setSheetOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const openSheet = useCallback((event: MouseEvent<HTMLElement>) => {
    sheetOpenerRef.current = event.currentTarget
    setSheetOpen(true)
  }, [])

  /**
   * 筛选面板用原生 `<dialog>` 的模态模式（同开播提醒弹窗）：背景自动 inert，
   * Tab / Shift+Tab 和读屏的虚拟光标都出不去，Escape 走 cancel 事件。
   * 这里只补原生不管的三件事：锁背景滚动、初始焦点落在面板上、关掉后焦点回到打开它的按钮。
   */
  useEffect(() => {
    if (!sheetOpen) return
    const dialog = sheetRef.current
    const opener = sheetOpenerRef.current
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    if (dialog && !dialog.open) dialog.showModal()
    // 落在面板本身而不是第一个按钮：读屏先读到面板名称，手机上也不会因为聚焦输入框弹出键盘。
    sheetPanelRef.current?.focus({ preventScroll: true })
    return () => {
      document.body.style.overflow = previousOverflow
      if (dialog?.open) dialog.close()
      // 浮动导航在页面滚回顶部时会收起（inert / aria-hidden），那时退回页头的筛选按钮。
      const back =
        opener && opener.isConnected && !opener.closest('[inert], [aria-hidden="true"]') ? opener : headerFilterRef.current
      back?.focus({ preventScroll: true })
    }
  }, [sheetOpen])

  /** 搜索时年月导航整块收起，这里是回到按年月浏览的出口。按钮随之消失，焦点交给仍在的控件。 */
  const clearSearch = useCallback(() => {
    set({ q: '' })
    requestAnimationFrame(() => {
      const input = searchRef.current
      const target = input && input.getClientRects().length > 0 ? input : timeNavRef.current
      target?.focus({ preventScroll: true })
    })
  }, [set])

  return (
    <>
      <MobileQuickNav
        active="archive"
        tools={
          <>
            <SearchField
              value={filters.q}
              onChange={(v) => set({ q: v })}
              placeholder={t('archive-search-placeholder')}
              ariaLabel="搜索全部记录"
              inputClassName="h-9 w-[clamp(9rem,22vw,16rem)] bg-transparent px-3 pr-8 text-meta text-ink placeholder:text-faint focus:outline-none"
              iconClassName="shrink-0"
            />
            <button
              type="button"
              onClick={openSheet}
              aria-haspopup="dialog"
              aria-label={dirtyCount > 0 ? `筛选记录，已启用 ${dirtyCount} 项` : '筛选记录'}
              className="ui-press relative flex h-11 shrink-0 items-center rounded-control px-3 text-meta text-muted transition-colors hover:bg-raised hover:text-ink sm:h-9"
            >
              筛选{dirtyCount > 0 && <span className="ml-1.5 tnum text-live max-sm:absolute max-sm:-right-1.5 max-sm:-top-1.5 max-sm:ml-0 max-sm:min-w-[1.125rem] max-sm:rounded-sm max-sm:border max-sm:border-live max-sm:bg-base max-sm:px-0.5 max-sm:text-center max-sm:text-[0.6875rem] max-sm:leading-4">{dirtyCount}</span>}
            </button>
          </>
        }
      />

      <header className="ui-slide-down border-b border-line bg-base">
        <div className="site-header-container flex flex-wrap items-center gap-2 px-page py-3 max-[389px]:gap-1.5 sm:flex-nowrap sm:gap-3">
          <div className="contents max-[359px]:flex max-[359px]:w-full"><SiteNav active="archive" /></div>
          {/* 手机端 SearchField 已经塌成一个 44px 圆形图标——原本的 order-3 w-full
              会让 sticky header 白白多出一整行，行里只有那一个小圆圈。 */}
          <div className="archive-search w-auto max-[359px]:ml-auto sm:ml-auto sm:w-full sm:max-w-[360px]">
            <SearchField
              value={filters.q}
              onChange={(v) => set({ q: v })}
              placeholder={t('archive-search-placeholder')}
              ariaLabel="搜索全部记录"
              kbd="/"
              inputRef={searchRef}
              inputClassName="w-full rounded-md border border-line bg-surface py-2.5 pl-3 pr-9 text-control text-ink shadow-transparent transition-[border-color,box-shadow,background-color] duration-300 placeholder:text-faint hover:bg-raised focus:border-live focus:bg-raised focus:shadow-[0_0_0_3px_rgb(var(--c-live)/0.1)] focus:outline-none sm:py-2"
            />
          </div>
          <button
            ref={headerFilterRef}
            type="button"
            onClick={openSheet}
            aria-haspopup="dialog"
            aria-label={dirtyCount > 0 ? `筛选记录，已启用 ${dirtyCount} 项` : '筛选记录'}
            className="ui-press relative flex h-11 shrink-0 items-center rounded-md border border-line bg-surface px-3 text-meta text-muted hover:border-live/60 hover:text-ink max-[389px]:px-2 sm:h-auto sm:py-2"
          >
            筛选{dirtyCount > 0 && <span className="ml-1.5 tnum text-live max-sm:absolute max-sm:-right-1.5 max-sm:-top-1.5 max-sm:ml-0 max-sm:min-w-[1.125rem] max-sm:rounded-sm max-sm:border max-sm:border-live max-sm:bg-base max-sm:px-0.5 max-sm:text-center max-sm:text-[0.6875rem] max-sm:leading-4">{dirtyCount}</span>}
          </button>
        </div>
      </header>

      <main className="ui-page-in site-container-wide px-page pb-16">
        {/* 录播室是最容易「上次看到哪儿了」的一页。它是浮层，不占文档流。 */}
        <ResumeStrip />
        <ArchiveHead />
        {isDemo && (
          <p className="mt-5 rounded border border-video/40 bg-video/5 px-3 py-2 text-meta text-video">
            当前展示演示数据，不是真实记录。
          </p>
        )}

        {/* 有搜索词时结果是跨全部年份的，时期卡和年度卡帮不上忙，还会把结果推到一屏多以下——
            整块换成一行提示；清空搜索词后原样回来，选中的年份不变。 */}
        {searching ? (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border border-line bg-surface/45 px-4 py-2 text-meta text-muted">
            <span><SiteText id="archive-year-searching" /></span>
            <button type="button" onClick={clearSearch} className="ui-press py-2 text-live underline underline-offset-4">
              清空搜索，按年月浏览
            </button>
          </div>
        ) : (
        <section ref={timeNavRef} tabIndex={-1} aria-label="时间定位" className="focus:outline-none">
          <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
            {ERAS.map((era) => {
              const active = era.id === activeEra.id && !searching
              return (
                <button
                  key={era.id}
                  onClick={() => selectEra(era)}
                  aria-pressed={active}
                  className={`${ARCHIVE_ERA_CLASS} ${active ? 'bg-raised text-ink' : 'border-line bg-surface text-muted hover:bg-raised hover:text-ink'}`}
                  style={{ borderColor: active ? era.color : undefined }}
                >
                  <ArchiveEraLabel label={era.label} detail={era.detail} />
                </button>
              )
            })}
          </div>

          <div className="mt-7">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-meta text-faint"><SiteText id="archive-year-clues" /></h2>
              <span className="text-meta text-faint">
                <SiteText id="archive-year-pick" vars={{ era: activeEra.label }} />
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
              {activeEraYears.map((year) => {
                const active = year === activeYear && !searching
                const summary = yearSummaries.get(year)
                const pending = !yearLoaded(year)
                const indexed = indexByYear.get(year)
                // 只在读者开着筛选时报「几条符合」；还没取到的年份老实说「还在算」。
                const matched = dirtyFilters > 0 ? <>{pending ? '…' : (yearCounts.get(year) ?? 0).toLocaleString()} 条</> : undefined
                const cardTitles = pending ? indexed?.titles : summary?.titles
                return (
                  <a
                    key={year}
                    href={hrefFor(year, null)}
                    onClick={(event) => {
                      event.preventDefault()
                      selectYear(year)
                    }}
                    aria-current={active ? 'true' : undefined}
                    className={`${ARCHIVE_YEAR_CLASS} ${active ? '!bg-raised' : ''}`}
                    style={active ? ({ '--frame': 'var(--facade-video)' } as CSSProperties) : undefined}
                  >
                    <ArchiveYearCard
                      year={year}
                      color={active ? activeEra.color : undefined}
                      count={matched}
                      titles={cardTitles}
                      empty={!pending && !summary?.titles.length}
                    />
                  </a>
                )
              })}
            </div>
          </div>
        </section>
        )}

        <section ref={monthArchiveRef} className={`ui-reveal ui-delay-2 scroll-mt-24 ${searching ? 'mt-5' : 'mt-7'}`}>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
            <div>
              <p className="text-meta tnum" style={{ color: activeEra.color }}>
                {searching ? '全库搜索结果' : `${activeEra.label} / ${activeYear}`}
              </p>
              <h2 className="mt-1 text-h2">
                {searching ? `“${filters.q.trim()}”` : `${activeYear} 全年`}
              </h2>
            </div>
            <div className="flex items-center gap-3 text-meta text-faint tnum">
              {/* 只有搜索和筛选的结果才报条数：那是在告诉你找到了几条，不是在给这一年结账。 */}
              {(searching || dirtyFilters > 0) && <span>
                <span className="font-mono text-[1.125rem] font-semibold text-ink">
                  {(searching
                    ? visible.length
                    : yearLoaded(activeYear) ? yearCounts.get(activeYear) ?? 0 : indexByYear.get(activeYear)?.count ?? 0
                  ).toLocaleString()}
                </span>{' '}
                条
              </span>}
              {(filters.platforms.length > 0 || filters.types.length > 0 || filters.games.length > 0 || filters.onlyAlive) && (
                <button onClick={() => set({ ...EMPTY_FILTERS, q: filters.q })} className="py-2 text-live underline underline-offset-4 sm:py-0">清除筛选</button>
              )}
            </div>
          </div>

          {activeYearPending || (resultsPending && visible.length === 0) ? (
            // 这一年（或搜索范围）的数据还在路上：不能显示「没有记录」，那会把还没到的说成没有。
            <div role="status" className="rounded-xl border border-dashed border-line py-20 text-center">
              <p className="text-body text-muted">
                {activeYearPending ? <SiteText id="archive-year-loading" vars={{ year: activeYear }} /> : <SiteText id="archive-all-loading" />}
              </p>
              {loadState?.failed && (
                <p className="mt-2 text-meta text-faint">
                  <SiteText id="archive-load-slow-hint" />
                  {need && <RetryLoad onClick={() => need.retry(activeYear)} />}
                </p>
              )}
            </div>
          ) : visible.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line py-20 text-center">
              <p className="text-body text-muted"><SiteText id="archive-empty" /></p>
              {searching && <p className="measure-note mx-auto mt-2 px-4 text-meta text-faint"><SiteText id="archive-empty-search-hint" /></p>}
              {!searching && matchedYears.length > 0 && (
                <div className="mt-4 px-4">
                  <p className="text-meta text-faint"><SiteText id="archive-empty-other-years" /></p>
                  <div className="mt-2 flex flex-wrap justify-center gap-2">
                    {matchedYears.map((year) => (
                      <button key={year} type="button" onClick={() => selectYear(year)} className="px-btn px-btn--quiet tnum">{year}</button>
                    ))}
                  </div>
                </div>
              )}
              <button onClick={() => set(EMPTY_FILTERS)} className="mt-3 text-meta text-live underline underline-offset-4">清除搜索与筛选</button>
            </div>
          ) : (
            <>
              {/* 月度年表常驻：展开某个月时它不再消失，而是留在上面继续当索引用。 */}
              {!searching && (
                <MonthArchive
                  summaries={monthSummaries}
                  selected={activeMonth}
                  onSelect={selectMonthAndScroll}
                  hrefFor={(month) => hrefFor(activeYear, month)}
                  color={activeEra.color}
                />
              )}

              {(searching || activeMonth !== null) && (
                <div ref={listRef} className={searching ? '' : 'mt-10 scroll-mt-24 border-t border-line pt-6'}>
                  {/* 先看这一批里都有什么，再决定看哪几条——所以标签条排在条目列表前面。 */}
                  <EntryTagFilter
                    entries={visible}
                    selection={tagSelection}
                    onChange={changeTags}
                    color={activeEra.color}
                    matched={listed.length}
                    title={searching ? t('archive-tags-title-search') : t('archive-tags-title-month')}
                    foldOnPhone={searching}
                  />

                  {resultsPending && (
                    <p role="status" className="mt-4 rounded-md border border-line bg-surface/45 px-3 py-2 text-meta text-muted">
                      <SiteText id="archive-results-partial" />
                      {loadState?.failed && <SiteText id="archive-results-partial-failed" />}
                      {loadState?.failed && need && <RetryLoad onClick={() => need.retry(activeYear)} />}
                    </p>
                  )}
                  <div className="mb-4 mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                    <h3 className="text-h3 font-semibold tracking-tight text-ink">
                      {searching ? '搜索结果' : `${activeYear} 年 ${MONTH_CN[activeMonth! - 1]}`}
                      <span className="ml-3 text-meta font-normal text-faint tnum">
                        <span className="font-mono text-[0.9375rem] font-semibold text-ink">{listed.length.toLocaleString()}</span> 条
                        {hasTagSelection(tagSelection) && <span className="text-faint">（共 {visible.length.toLocaleString()} 条）</span>}
                      </span>
                    </h3>
                    <div className="flex flex-wrap items-center gap-2">
                      <EntryViewToggle view={view} setView={setView} compact={compact} />
                      {/* 排序：图标即状态，不再写「日期 新 → 旧」这行字——按钮本身够小够勤，不需要一直挂着文案。 */}
                      <button
                        type="button"
                        onClick={() => setOrder(order === 'desc' ? 'asc' : 'desc')}
                        aria-label={order === 'desc' ? '当前新到旧，点击切换为旧到新' : '当前旧到新，点击切换为新到旧'}
                        title={order === 'desc' ? '日期：新 → 旧' : '日期：旧 → 新'}
                        className="ui-press flex h-9 w-9 items-center justify-center rounded-control border border-line text-muted transition-colors hover:border-muted hover:text-ink"
                      >
                        <span aria-hidden className="font-mono text-[0.9375rem]">{order === 'desc' ? '↓' : '↑'}</span>
                      </button>
                      {/* 网格视图一次只开一条，「全部展开」在那边没有对应动作，所以只在列表视图出现。 */}
                      {view === 'list' && (
                        <button
                          type="button"
                          onClick={() => setExpanded(allExpanded ? new Set() : new Set(rendered.map((entry) => entry.id)))}
                          aria-expanded={allExpanded}
                          className={`ui-press rounded-control border px-4 py-2 text-meta transition-colors sm:px-3 sm:py-1.5 ${
                            allExpanded
                              ? 'border-line text-muted hover:border-muted hover:text-ink'
                              : 'border-live/50 bg-live/5 text-live hover:border-live hover:bg-live/10'
                          }`}
                        >
                          {allExpanded ? '全部折叠' : '全部展开'}
                        </button>
                      )}
                    </div>
                  </div>

                  {rendered.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-line py-16 text-center">
                      <p className="text-body text-muted"><SiteText id="archive-tags-empty" /></p>
                      <button
                        onClick={() => changeTags(EMPTY_TAG_SELECTION)}
                        className="mt-3 text-meta text-live underline underline-offset-4"
                      >
                        清除标签筛选
                      </button>
                    </div>
                  ) : view === 'grid' ? (
                    <div key={searching ? 'search-results' : `${activeYear}-${activeMonth}`} className="ui-content-swap">
                      <EntryGrid
                        entries={rendered}
                        expandedId={gridExpandedEntry}
                        onToggle={(id) => setGridExpandedId(gridExpandedEntry === id ? null : id)}
                        showFullDate={searching}
                      />
                      {searching && visible.length > searchLimit && (
                        <p className="py-6 text-center text-meta text-faint tnum"><SiteText id="archive-search-limit" vars={{ count: searchLimit }} /></p>
                      )}
                    </div>
                  ) : (
                  <div
                    key={searching ? 'search-results' : `${activeYear}-${activeMonth}`}
                    className={`ui-content-swap divide-y divide-line/50 ${searching ? '' : 'ui-stagger'}`}
                  >
                    {rendered.map((entry, index) => {
                      const year = entry.date.slice(0, 4)
                      const previousYear = rendered[index - 1]?.date.slice(0, 4)
                      return (
                        <div key={entry.id}>
                          {searching && year !== previousYear && (
                            <h4 className="border-b border-line bg-surface/35 px-3 py-2 text-meta text-live tnum">
                              {year} 年
                            </h4>
                          )}
                          <EntryRow
                            entry={entry}
                            expanded={expanded.has(entry.id)}
                            onToggle={() => toggleEntry(entry.id)}
                          />
                        </div>
                      )
                    })}
                    {searching && visible.length > searchLimit && (
                      <p className="py-6 text-center text-meta text-faint tnum"><SiteText id="archive-search-limit" vars={{ count: searchLimit }} /></p>
                    )}
                  </div>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      </main>

      {sheetOpen && (
        <dialog
          ref={sheetRef}
          aria-labelledby={sheetTitleId}
          aria-describedby={sheetDescriptionId}
          onCancel={(event) => {
            event.preventDefault()
            setSheetOpen(false)
          }}
          // 浏览器在没有新的用户操作时可能跳过可取消的 cancel、直接关掉对话框；状态要跟上，否则滚动锁不会解开。
          onClose={() => setSheetOpen(false)}
          className="fixed inset-0 z-50 m-0 h-full max-h-none w-full max-w-none overflow-hidden border-0 bg-transparent p-0 text-ink backdrop:bg-transparent"
        >
          {/* 遮罩点了就关；键盘上有 Escape 和「完成」，所以它不进 Tab 顺序。 */}
          <button type="button" tabIndex={-1} aria-label="关闭筛选" onClick={() => setSheetOpen(false)} className="ui-backdrop-in absolute inset-0 bg-base" />
          <div
            ref={sheetPanelRef}
            tabIndex={-1}
            className="ui-sheet-in absolute inset-x-0 bottom-0 max-h-[86vh] overflow-y-auto overscroll-contain rounded-t-xl border-t border-line bg-surface p-5 shadow-hard focus:outline-none sm:inset-x-auto sm:bottom-auto sm:right-6 sm:top-16 sm:w-[360px] sm:origin-top-right sm:rounded-xl sm:border sm:shadow-hard"
          >
            <div className="mb-5 flex items-center justify-between border-b border-line pb-3">
              <div>
                <h2 id={sheetTitleId} className="text-sm font-medium text-ink">筛选记录</h2>
                <p id={sheetDescriptionId} className="mt-0.5 text-meta text-faint">
                  搜索词会跨全部年份生效{!complete && <SiteText id="archive-sheet-partial" />}
                </p>
              </div>
              <button type="button" onClick={() => setSheetOpen(false)} className="ui-press rounded px-2 py-2 text-meta text-live hover:bg-live/10 sm:py-1">完成</button>
            </div>
            <FilterRail filters={filters} set={set} platformCounts={platformCounts} gameCounts={gameCounts} gameAliases={aliases} total={entries.length} matched={filtered.length} />
          </div>
        </dialog>
      )}
    </>
  )
}

/**
 * 月度年表：一个月一格，写月份和那个月真实的标题。不写条数、不标哪个月最多——
 * 十二个数字并排，读起来是在比哪个月干得多。月份下面那条是「这个月都在录什么」的构成条：按时长占比分段上色，段色和下面每条标题前的圆点对应。
 * 构成条固定卡在表头正下方，不再挂在卡片底部——内容行数不一样长的卡片，条也永远对得齐。
 */
function MonthArchive({
  summaries,
  selected,
  onSelect,
  hrefFor,
  color,
}: {
  summaries: Map<number, MonthSummary>
  /** 当前展开的月份；这张表不会因为展开而消失，选中的那一格会亮起来。 */
  selected: number | null
  onSelect: (month: number | null) => void
  hrefFor: (month: number) => string
  color: string
}) {
  return (
    <div>
      <p className="measure-body mb-4 text-body text-muted">
        <SiteText id="archive-month-pick" />
      </p>
      <div className="ui-stagger grid grid-cols-3 gap-2 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
        {Array.from({ length: 12 }, (_, index) => index + 1).map((month) => {
          const summary = summaries.get(month)
          if (!summary) {
            // 空月份不再是「一张一样的卡，只是淡一点」：抽掉卡面，让有记录的月份自己浮出来。
            return (
              <div
                key={month}
                className="flex min-h-[82px] min-w-0 flex-col rounded-lg m-1 border-2 border-dashed border-line/60 p-3 sm:min-h-[148px] sm:p-4"
              >
                <span className="font-sign text-[1.5rem] leading-tight text-faint">{MONTH_CN[month - 1]}</span>
                <span className="mt-2 block text-meta text-faint/70 sm:mt-3">无记录</span>
              </div>
            )
          }
          const isSelected = selected === month
          const segments = buildTitleSegments(summary)
          return (
            <a
              key={month}
              href={hrefFor(month)}
              aria-current={isSelected ? 'true' : undefined}
              onClick={(event) => {
                event.preventDefault()
                // 再点一次当前月份＝收起，回到只有年表的状态。
                onSelect(isSelected ? null : month)
              }}
              className={`px-panel px-pick ui-press flex min-h-[82px] min-w-0 flex-col p-3 text-left sm:min-h-[148px] sm:p-4 ${isSelected ? '!bg-raised' : ''}`}
              style={isSelected ? ({ '--frame': 'var(--facade-video)' } as CSSProperties) : undefined}
            >
              <span className="pb-2.5 font-sign text-[1.5rem] leading-tight text-ink" style={isSelected ? { color } : undefined}>{MONTH_CN[month - 1]}</span>
              <span aria-hidden className="flex h-2 w-full gap-0.5 overflow-hidden">
                {segments.length > 0 ? (
                  segments.map((segment) => (
                    <span key={segment.key} className="h-full first:rounded-l-lamp last:rounded-r-lamp" style={{ width: `${segment.pct}%`, background: segment.color }} />
                  ))
                ) : (
                  <span className="h-full w-full" />
                )}
              </span>
              {/* 月份格原本在标题上面压一行「已录 N 小时 · 8/12 条有时长」。
                  后半截是覆盖率，纯校对口径；前半截在这个粒度上也没有用——
                  这一格要回答的是「这个月她在播什么」，标题自己就说清楚了。 */}
              <span className="mt-3 hidden space-y-1.5 sm:block">
                {summary.titles.map((title, index) => (
                  <span key={title.title} className="flex items-center gap-1.5 text-meta leading-snug text-muted">
                    <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-lamp" style={{ background: segments[index]?.color ?? OTHER_SEGMENT_COLOR }} />
                    <span className="min-w-0 flex-1 truncate">{title.title}</span>
                  </span>
                ))}
              </span>
            </a>
          )
        })}
      </div>
    </div>
  )
}
