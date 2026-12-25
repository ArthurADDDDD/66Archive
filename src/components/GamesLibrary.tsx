'use client'

import { tint, tone } from '@/lib/tone'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { GENRES, genreLabel } from '@/lib/genres'
import { LIBRARY_COLUMNS, libraryTimeView, type LibraryColumns, type LibraryGame } from '@/lib/games'
import { footageApproxLabel } from '@/lib/game-time-view'
import { buildTextSearchIndex, matchesSearch, parseSearchQuery } from '@/lib/archive-search'
import { UNCLASSIFIED_GENRE, filterGamesByGenres, readGameListQuery, writeGameListQuery } from '@/lib/game-list-filter'
import { actColorForDate } from '@/lib/narrative'
import { ResponsiveCover } from './ResponsiveCover'
import { trackSiteEvent } from '@/lib/site-analytics'
import { SearchField } from './SearchField'
import { SiteText } from './SiteText'
import { useSiteText } from './LiveContentProvider'

/**
 * 游戏库封面墙（v2 设计）。
 *
 * 封面优先用她第一次播它那天的直播截图（face），不是商店页宣传图；如果数据角色补回
 * games.yaml 的 cover，getGameProfile 会把它作为没有截图时的后备。默认按「从新到旧」排，
 * 每页只渲染 60 个游戏，避免 700 多张卡片变成一条过长的页面。
 *
 * 保留下来的能力：名称/别名搜索 · 四种排序 · 分页 · 计数与提示行。
 */
/** 把列存载荷装回组件内部一直在用的对象数组。 */
function toLibraryGames(columns: LibraryColumns): LibraryGame[] {
  const count = columns[0]?.length ?? 0
  const games: LibraryGame[] = new Array(count)
  for (let row = 0; row < count; row += 1) {
    const game = {} as Record<string, unknown>
    for (let col = 0; col < LIBRARY_COLUMNS.length; col += 1) {
      game[LIBRARY_COLUMNS[col]] = columns[col]?.[row]
    }
    games[row] = game as LibraryGame
  }
  return games
}

type SortKey = 'newest' | 'oldest' | 'duration' | 'sessions'

const SORTS: { id: SortKey; label: string; hint: string }[] = [
  { id: 'newest', label: '从新到旧', hint: '按最近一次游玩的日期排，最近在前' },
  { id: 'oldest', label: '从旧到新', hint: '按第一次游玩的日期排，最早在前' },
  // 不叫「玩得最久」：多游戏直播大量未拆分之前，这只是「已知录像」的排序（docs/game-time.md §4）
  { id: 'duration', label: '相关录像', hint: '按相关录像的大致时长排，包含聊天与休息' },
  { id: 'sessions', label: '播得最多', hint: '按出场场次排' },
]

const DEFAULT_SORT: SortKey = 'newest'

export type { LibraryColumns, LibraryGame } from '@/lib/games'

const PAGE_SIZE = 60

/**
 * 封面墙的列宽：grid-cols-2 → sm:3 → lg:4 → xl:5，版心最宽 87.5rem。
 *
 * `sizes` 写成视口比例而不是固定像素，是因为固定值只在一个视口宽度上是对的：
 * 实测 1280 视口下瓦片是 211 CSS px，写死 260px 会让 DPR 1 的浏览器判断 240w 不够、
 * 直接跳到 480w——正好把这次优化抵消掉。按列数折算成 vw 就能一路跟着版心走。
 */
const TILE_WIDTHS = [240, 480] as const
const TILE_SIZES = '(min-width: 1280px) 17vw, (min-width: 1024px) 22vw, (min-width: 640px) 30vw, 45vw'

export function GamesLibrary({ columns }: { columns: LibraryColumns }) {
  const [q, setQ] = useState('')
  const [selectedGenres, setSelectedGenres] = useState<string[]>([])
  const [sort, setSort] = useState<SortKey>(DEFAULT_SORT)
  const [page, setPage] = useState(1)
  const searchPlaceholder = useSiteText('games-search-placeholder')
  const reportedZero = useRef(false)

  // 装回对象数组一次，下面的筛选 / 排序 / 渲染完全不用改。
  const games = useMemo(() => toLibraryGames(columns), [columns])

  // 筛选、排序、搜索词和页码都跟着地址走：点进一款游戏再返回，还是刚才那一页；分享出去也是同一个样子。
  // 从游戏页 / 录播室点类型标签过来（`/games/?genre=<id>`）也走这里。
  // 放在挂载后读，页面仍是静态导出、服务端渲染出来的是不筛选的版本。
  useEffect(() => {
    const restored = readGameListQuery(window.location.search, SORTS.map((item) => item.id), GENRES.map((item) => item.id))
    // 网址参数只在浏览器里有，挂载后同步一次是有意的（同 SiteNav 的 portalReady）。
    /* eslint-disable react-hooks/set-state-in-effect */
    setQ(restored.q)
    setSelectedGenres(restored.genres)
    setSort((restored.sort as SortKey | null) ?? DEFAULT_SORT)
    setPage(restored.page)
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [])

  // 读者动过之后才写地址：挂载时就写，会和路由水合时写回的初始地址打架。
  const touched = useRef(false)
  useEffect(() => {
    if (!touched.current) return
    const qs = writeGameListQuery({ q, genres: selectedGenres, sort: sort === DEFAULT_SORT ? null : sort, page })
    const next = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`
    if (next !== `${window.location.pathname}${window.location.search}${window.location.hash}`) window.history.replaceState(null, '', next)
  }, [q, selectedGenres, sort, page])

  // 每个类型有多少游戏：只列出至少有一款的类型；一款都没分类时整排筛选不出现。
  const genreOptions = useMemo(() => {
    const counts = new Map<string, number>()
    let unclassified = 0
    for (const g of games) {
      if (g.genres.length === 0) unclassified += 1
      for (const id of g.genres) counts.set(id, (counts.get(id) ?? 0) + 1)
    }
    return {
      genres: GENRES.filter((genre) => counts.has(genre.id)).map((genre) => ({ ...genre, count: counts.get(genre.id) ?? 0 })),
      unclassified,
    }
  }, [games])

  // 和录播室「搜索全部记录」同一套规则：空格、标点、全半角都不影响，「GTA6」「塞尔达 王国之泪」都搜得到。
  const searchIndex = useMemo(
    () => new Map(games.map((g) => [g, buildTextSearchIndex([g.name, ...g.aliases], null)])),
    [games],
  )

  const filtered = useMemo(() => {
    const query = parseSearchQuery(q)
    // 多选取并集：属于任一所选类型即显示，「视觉小说 + 橙光」= 两类合起来。
    let list = filterGamesByGenres(games, selectedGenres)
    if (query) {
      list = list.filter((g) => {
        const index = searchIndex.get(g)
        return index ? matchesSearch(index, query) : false
      })
    }
    const sorted = [...list]
    const byName = (a: LibraryGame, b: LibraryGame) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)
    const byLastDate = (a: LibraryGame, b: LibraryGame) => (b.lastDate ?? '').localeCompare(a.lastDate ?? '')
    const byFirstDate = (a: LibraryGame, b: LibraryGame) => (a.firstDate ?? '').localeCompare(b.firstDate ?? '')

    if (sort === 'duration') sorted.sort((a, b) => b.associatedMinutes - a.associatedMinutes || b.upperMinutes - a.upperMinutes || byLastDate(a, b) || byName(a, b))
    else if (sort === 'sessions') sorted.sort((a, b) => b.sessions - a.sessions || byLastDate(a, b) || byName(a, b))
    else if (sort === 'oldest') sorted.sort((a, b) => byFirstDate(a, b) || byLastDate(a, b) || byName(a, b))
    else sorted.sort((a, b) => byLastDate(a, b) || byFirstDate(a, b) || byName(a, b))
    return sorted
  }, [games, q, searchIndex, sort, selectedGenres])

  useEffect(() => {
    const isZeroSearch = q.trim().length > 0 && filtered.length === 0
    if (isZeroSearch && !reportedZero.current) trackSiteEvent('search.zero')
    reportedZero.current = isZeroSearch
  }, [filtered.length, q])

  const activeSort = SORTS.find((s) => s.id === sort)
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const startIndex = filtered.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE
  const endIndex = Math.min(startIndex + PAGE_SIZE, filtered.length)
  const visible = filtered.slice(startIndex, endIndex)

  // 换页、换排序之后回到列表开头。等新的一页画出来再跳，而且直接到位：
  // 先滚再换列表的话，Safari 会把滚到一半的动画取消，人就停在新一页的末尾。
  const [jumps, setJumps] = useState(0)
  useEffect(() => {
    if (jumps > 0) document.getElementById('games-library')?.scrollIntoView({ behavior: 'instant', block: 'start' })
  }, [jumps])
  const scrollToLibrary = () => setJumps((count) => count + 1)

  const changePage = (nextPage: number) => {
    const bounded = Math.max(1, Math.min(pageCount, nextPage))
    if (bounded === currentPage) return
    touched.current = true
    setPage(bounded)
    scrollToLibrary()
  }

  const changeSearch = (value: string) => {
    touched.current = true
    setQ(value)
    setPage(1)
  }

  const toggleGenre = (id: string) => {
    touched.current = true
    setSelectedGenres((current) => {
      if (id === UNCLASSIFIED_GENRE) return current.includes(UNCLASSIFIED_GENRE) ? [] : [UNCLASSIFIED_GENRE]
      const rest = current.filter((item) => item !== UNCLASSIFIED_GENRE)
      return rest.includes(id) ? rest.filter((item) => item !== id) : [...rest, id]
    })
    setPage(1)
  }

  const changeSort = (nextSort: SortKey) => {
    touched.current = true
    setSort(nextSort)
    setPage(1)
    scrollToLibrary()
  }

  return (
    // 往回跳时左上角会浮出导航胶囊，给它留出位置，别压住搜索框
    <div id="games-library" className="scroll-mt-20">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {/* 手机上直接给一整条输入框：八百多款里找一款，搜索是这一页的第一件事，不收成一个图标 */}
        <input
          type="search"
          value={q}
          onChange={(event) => changeSearch(event.target.value)}
          placeholder={searchPlaceholder}
          aria-label="搜索游戏"
          className="h-11 w-full border border-line bg-surface px-4 text-[1rem] text-ink outline-none placeholder:text-faint focus:border-ink sm:hidden"
        />
        <div className="max-sm:hidden">
        <SearchField
          value={q}
          onChange={changeSearch}
          placeholder={searchPlaceholder}
          ariaLabel="搜索游戏"
          iconClassName="sm:max-w-xs"
          inputClassName="h-11 w-full max-w-xs rounded-control border border-line bg-surface px-4 text-control text-ink outline-none transition-colors placeholder:text-faint focus:border-ink sm:w-72"
        />
        </div>
        <div className="no-scrollbar -mx-2 flex items-center max-sm:w-[calc(100%+1rem)] max-sm:justify-between max-sm:overflow-x-auto sm:mx-0 sm:flex-wrap">
          {SORTS.map((s) => (
            <button
              key={s.id}
              data-analytics-event="filter.use"
              data-analytics-target="sort"
              onClick={() => changeSort(s.id)}
              aria-pressed={sort === s.id}
              className={`tab-door ui-press h-11 shrink-0 whitespace-nowrap px-2 text-control sm:px-3 transition-colors ${
                sort === s.id ? 'text-ink' : 'text-muted hover:text-ink'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <span className="ml-auto text-meta text-faint tnum max-sm:hidden">
          {filtered.length} / {games.length} · 第 {currentPage} / {pageCount} 页
        </span>
      </div>

      {genreOptions.genres.length > 0 && (
        /* 手机上 29 个类型会排成十几行、把游戏挤到第二屏以下：窄屏改成一行横向滑动
           （同画廊年份标签的写法），sm 起照常换行。 */
        <div
          role="group"
          aria-label="按游戏类型筛选"
          className="bleed-page no-scrollbar mt-3 overflow-x-auto sm:mt-5 sm:overflow-visible"
        >
          <div className="bleed-inset flex w-max gap-1.5 sm:w-auto sm:flex-wrap">
          {genreOptions.genres.map((genre) => (
            <GenreChip
              key={genre.id}
              label={genre.label}
              count={genre.count}
              active={selectedGenres.includes(genre.id)}
              onClick={() => toggleGenre(genre.id)}
            />
          ))}
          {genreOptions.unclassified > 0 && (
            <GenreChip
              label="未分类"
              count={genreOptions.unclassified}
              active={selectedGenres.includes(UNCLASSIFIED_GENRE)}
              onClick={() => toggleGenre(UNCLASSIFIED_GENRE)}
            />
          )}
          {selectedGenres.length > 0 && (
            <button
              type="button"
              onClick={() => {
                touched.current = true
                setSelectedGenres([])
                setPage(1)
              }}
              className="ui-press shrink-0 whitespace-nowrap rounded-control px-2.5 py-2 text-meta text-faint underline-offset-2 hover:text-ink hover:underline sm:py-1.5"
            >
              清除
            </button>
          )}
          </div>
        </div>
      )}

      <p className="mt-5 flex flex-wrap items-baseline justify-between gap-x-6 text-meta text-faint tnum">
        <span>{activeSort?.hint}</span>
        <span>{filtered.length === 0 ? '没有结果' : `第 ${startIndex + 1}–${endIndex} 个`}</span>
      </p>

      {filtered.length === 0 ? (
        q.trim() ? (
          <p className="mt-12 text-body text-muted"><SiteText id="games-search-empty" vars={{ q }} /></p>
        ) : (
          <p className="mt-12 text-body text-muted">没有属于这些类型的游戏。</p>
        )
      ) : (
        <ul
          key={`${sort}:${q.trim().toLowerCase()}:${selectedGenres.join(',')}:${currentPage}`}
          className="mt-6 grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-10 lg:grid-cols-4 xl:grid-cols-5"
        >
          {visible.map((g) => (
            <LibraryTile key={g.id} game={g} sort={sort} />
          ))}
        </ul>
      )}

      {filtered.length > 0 && (
        <div className="mt-12 flex justify-center">
          <Pagination page={currentPage} pageCount={pageCount} onChange={changePage} />
        </div>
      )}
    </div>
  )
}

function GenreChip({
  label,
  count,
  active,
  onClick,
}: {
  label: string
  count: number
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      data-analytics-event="filter.use"
      data-analytics-target="genre"
      onClick={onClick}
      aria-pressed={active}
      className={`ui-press min-h-10 shrink-0 whitespace-nowrap rounded-control px-3 text-control transition-colors [@media(any-pointer:coarse)]:min-h-11 ${
        active ? 'bg-lamp text-on-lamp' : 'bg-surface text-muted hover:bg-raised hover:text-ink'
      }`}
    >
      {label}
      <span className={`ml-1.5 text-meta tnum ${active ? '' : 'text-faint'}`}>{count}</span>
    </button>
  )
}

function Pagination({
  page,
  pageCount,
  onChange,
}: {
  page: number
  pageCount: number
  onChange: (page: number) => void
}) {
  if (pageCount <= 1) return null

  const pages = new Set([1, pageCount, page - 1, page, page + 1])
  const ordered = [...pages].filter((item) => item >= 1 && item <= pageCount).sort((a, b) => a - b)
  const items: (number | 'ellipsis')[] = []
  ordered.forEach((item, index) => {
    if (index > 0 && item - ordered[index - 1] > 1) items.push('ellipsis')
    items.push(item)
  })

  return (
    <nav aria-label="游戏分页" className="flex flex-wrap items-center justify-center gap-1.5">
      <PageButton page={page - 1} disabled={page === 1} onChange={onChange} label="上一页">‹</PageButton>
      {items.map((item, index) => item === 'ellipsis' ? (
        <span key={`ellipsis-${index}`} aria-hidden className="px-1 text-faint">…</span>
      ) : (
        <PageButton key={item} page={item} active={item === page} onChange={onChange} label={`第 ${item} 页`}>
          {item}
        </PageButton>
      ))}
      <PageButton page={page + 1} disabled={page === pageCount} onChange={onChange} label="下一页">›</PageButton>
    </nav>
  )
}

function PageButton({
  page,
  active = false,
  disabled = false,
  onChange,
  label,
  children,
}: {
  page: number
  active?: boolean
  disabled?: boolean
  onChange: (page: number) => void
  label: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(page)}
      disabled={disabled}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      className={`ui-press h-11 min-w-11 rounded-control px-2.5 text-control tnum transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
        active ? 'bg-lamp text-on-lamp' : 'bg-surface text-muted hover:bg-raised hover:text-ink'
      }`}
    >
      {children}
    </button>
  )
}

function LibraryTile({ game: g, sort }: { game: LibraryGame; sort: SortKey }) {
  // 封面来自首播那天，所以角标的时期色也跟着首播年份走；同页内仍保留这条年代线索。
  const eraColor = g.firstDate ? tone(actColorForDate(g.firstDate)) : 'var(--era-unknown)'
  const time = libraryTimeView(g)

  return (
    <li>
      <Link
        href={`/games/${g.id}/`}
        prefetch={false}
        data-analytics-event="content.open"
        data-analytics-target={`game:${g.id}`}
        className="ui-press group block"
      >
        <div className="relative aspect-video overflow-hidden rounded-sm bg-raised">
          {g.face ? (
            <ResponsiveCover
              src={g.face}
              /* 瓦片实际显示 180–260 CSS px，此前无论屏幕如何都下 w=480。
                 给两档让浏览器按 DPR 挑：DPR 1 拿 240（实测约为 480 的 36%），DPR 2 仍拿 480。 */
              widths={TILE_WIDTHS}
              sizes={TILE_SIZES}
              alt=""
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover opacity-90 transition-opacity duration-300 group-hover:opacity-100"
            />
          ) : (
            /* 无封面：只写游戏名，绝不用假图；底色是首播那年的时期色 */
            <div className="flex h-full w-full items-center justify-center px-4" style={{ background: tint(eraColor, 14) }}>
              <span className="max-w-full text-center font-sign text-[1.375rem] leading-tight" style={{ color: eraColor }}>{g.name}</span>
            </div>
          )}
        </div>

        <p className="mt-2.5 line-clamp-2 text-body font-medium leading-snug text-ink">{g.name}</p>
        {g.genres.length > 0 && (
          <p className="mt-0.5 truncate text-meta text-muted" title={g.genres.map(genreLabel).join(' · ')}>
            {g.genres.map(genreLabel).join(' · ')}
          </p>
        )}
        {/* 场次和时长只在读者自己按它们排序时才写：那时是在回答他的问题，平时列出来就成了给每款游戏记工时。 */}
        {sort === 'sessions' && <p className="mt-1.5 text-meta text-muted tnum">{g.sessions} 场</p>}
        {/* 读者只看大致时长；核实量、归属覆盖属于内部校对口径（docs/game-time.md §4） */}
        {sort === 'duration' && <p className="mt-1.5 text-meta text-muted tnum">相关录像 {footageApproxLabel(time)}</p>}
        {/* 日期是不能断的整体：一行放不下时整个换到下一行，不从连字符中间断开。 */}
        <p className="text-meta text-faint tnum">
          {g.firstDate ? <span className="whitespace-nowrap">{g.firstDate}</span> : '日期待补'}
          {g.lastDate && g.lastDate !== g.firstDate && <> <span className="whitespace-nowrap">→ {g.lastDate}</span></>}
        </p>
        {g.comebackDays > 0 && <p className="text-meta text-video tnum">隔了 {g.comebackDays.toLocaleString()} 天又打开</p>}
      </Link>
    </li>
  )
}
