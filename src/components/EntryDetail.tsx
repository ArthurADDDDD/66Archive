'use client'

import { tone } from '@/lib/tone'
import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'
import { EntryArchiveCover } from './EntryArchiveCover'
import { EntryClue } from './EntryClue'
import { useGameGenres } from './GameGenresContext'
import { GenreChips } from './GenreChips'
import { getGameFootageCopy } from '@/lib/game-footage-copy'
import { labelPartRange, sourceStartHref } from '@/lib/source-links'
import type { TimelineEntry, TimelineSource } from '@/lib/data'
import { getBilibiliVideoMeta } from '@/lib/bilibili'
import { buildJump } from '@/lib/game-time'
import { detectPlatform, PLATFORM_META, proxyImage, SOURCE_KIND_LABEL } from '@/lib/platforms'
import { formatDuration, gameColor } from '@/lib/ui'
import type { Platform } from '@/lib/schema'
import { analyticsSourceTarget } from '@/lib/site-analytics'
import { sourceCaption } from '@/lib/source-caption'
import { SiteText } from './SiteText'
import { ShareMomentButton } from './ShareMomentButton'
import { chapterAnchors, clockSeconds, sourceAnchors } from '@/lib/share-moment'
import { groupSources } from '@/lib/source-groups'
import { SourceVersions } from './SourceVersions'
import { eraTone } from '@/config/site'

/**
 * 投票校准只在读者展开某一条之后才会出现（EntryDetailBody 本身就是展开后才挂载），
 * 却带着一整套投票接口客户端。静态引入会让它落进 /archive/ 与首页共用的 chunk，
 * 没有展开任何条目的读者也要下载。改成动态引入后，它在展开时才单独取一次。
 * 不预渲染、也不放占位：展开时本来就是水合之后才有的内容，占位只会多一次布局跳动。
 */
const InlineTagCalibration = dynamic(
  () => import('./InlineTagCalibration').then((module) => module.InlineTagCalibration),
  { ssr: false },
)

/**
 * 展开后那一整块「来源 / 分 P / 标签 / 校准」的内容，连同它的来源切换状态。
 *
 * 抽出来是因为现在有两种容器要用同一份内容：时间轴列表里就地展开的一行（EntryRow），
 * 以及封面网格里插在整行下方的详情面板（EntryGrid）。两边共用同一个组件，
 * 才不会出现「网格里点开的信息比列表里少一截」这种两套实现各长各的情况。
 *
 * 手机上它总是插在一行记录下面，而那一行已经写着标题、日期、平台和时长——
 * 所以窄屏上凡是和那一行重复的都先收起来，分 P 也只露前几段，
 * 免得点开一条就是一整屏，翻不到下一条。
 */

/** 手机上分 P 先露几段；再多就折叠成「展开全部」。 */
const PHONE_PART_PREVIEW = 3

/**
 * 选中来源 + 该来源的封面。
 * 数据里没存封面时，按 B 站公开接口现查一次（同 BV 全站共用一个请求，见 lib/bilibili）；
 * 明确标了 coverUnreliable 的来源不查——那种封面属于整支视频，套到这个来源上就是错的。
 */
export function useEntrySource(entry: TimelineEntry) {
  const defaultSourceIndex = Math.max(0, entry.sources.findIndex((source) => source.url === entry.primaryUrl))
  const [sourceIndex, setSourceIndex] = useState(defaultSourceIndex)
  const selectedSource = entry.sources[sourceIndex] ?? entry.sources[0]
  const selectedCover = proxyImage(selectedSource?.cover ?? selectedSource?.partDetails?.[0]?.cover ?? entry.cover ?? undefined, 640)
  const coverUnreliable = Boolean(selectedSource?.coverUnreliable)
  const [sourceFallbackCover, setSourceFallbackCover] = useState<{ url: string; cover: string | null } | null>(null)
  const selectedSourceUrl = selectedSource?.url

  useEffect(() => {
    if (selectedCover || !selectedSourceUrl || coverUnreliable) return
    let cancelled = false
    getBilibiliVideoMeta(selectedSourceUrl).then((meta) => {
      if (!cancelled) setSourceFallbackCover({ url: selectedSourceUrl, cover: meta?.cover ?? null })
    })
    return () => { cancelled = true }
  }, [selectedCover, selectedSourceUrl, coverUnreliable])

  const displayCover =
    selectedCover ??
    // `sourceFallbackCover` 为 null 且这一条没有任何来源时，两边都是 undefined，
    // `undefined === undefined` 会让这个分支意外成立，再取 `.cover` 就炸在 null 上。
    // 先要求 fallback 真的存在，再比对 URL。
    (coverUnreliable || !sourceFallbackCover || !selectedSourceUrl
      ? null
      : sourceFallbackCover.url === selectedSourceUrl
        ? sourceFallbackCover.cover
        : null)

  return { sourceIndex, setSourceIndex, selectedSource, displayCover }
}

/**
 * 详情正文。外面的容器（圆角、边框、缩进、入场动画）由各自的调用方决定，
 * 这里只负责内容本身。
 */
export function EntryDetailBody({ entry }: { entry: TimelineEntry }) {
  if (entry.gameFootageNotice) {
    const copy = getGameFootageCopy(entry)
    return (
      <section className="px-4 py-6 sm:px-6" aria-label="游戏录像状态" data-game-footage={entry.gameFootageNotice}>
        <p className="text-control font-medium text-ink">{entry.games.map(game => game.name).join(' · ')} · {copy.title}</p>
        <p className="mt-2 text-meta leading-relaxed text-muted">{copy.detail}</p>
        <a href={`/e/${entry.id}/`} className="mt-3 inline-block text-meta text-live underline underline-offset-2">查看场次档案</a>
        {copy.relatedLead && (
          <aside className="mt-4 rounded-md border border-line/70 bg-raised px-3 py-2.5">
            <p className="text-meta font-medium text-ink">可能相关的精剪（直播日期未定）</p>
            <a href={copy.relatedLead.url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-meta text-live underline underline-offset-2">
              {copy.relatedLead.label}
            </a>
            <p className="mt-1 text-meta leading-relaxed text-muted">{copy.relatedLead.detail}</p>
          </aside>
        )}
      </section>
    )
  }
  return <AvailableEntryDetailBody entry={entry} />
}

function AvailableEntryDetailBody({ entry }: { entry: TimelineEntry }) {
  const platform = PLATFORM_META[entry.platform as Platform]
  const { sourceIndex, setSourceIndex, selectedSource, displayCover } = useEntrySource(entry)
  // 来源标题和记录标题一样时，手机上不再重复一遍（上面那一行已经写着）。
  const sameTitle = !selectedSource || selectedSource.entryTitle === entry.title
  // 这场里所有游戏的类型（去重）；对照表只有录播室提供，别处为空就不显示。
  const gameGenres = useGameGenres()
  const genres = [...new Set(entry.games.flatMap((game) => gameGenres[game.id] ?? []))]
  const sourceAnchorList = sourceAnchors(entry.sources.map((item) => item.url))
  const sourceGroups = groupSources(entry.sources)

  return (
    <div className="grid items-start sm:grid-cols-[minmax(220px,36%)_1fr]">
      <EntryCover entry={entry} cover={displayCover ?? undefined} title={selectedSource?.entryTitle ?? entry.title} destination={selectedSource ? sourceStartHref(selectedSource) : undefined} />

      <div className="flex min-w-0 flex-col p-4 sm:p-[clamp(1.25rem,1.65vw,2.75rem)]">
        <div className={sameTitle ? 'hidden sm:block' : ''}>
          {selectedSource ? (
            <a
              href={sourceStartHref(selectedSource)}
              target="_blank"
              rel="noopener noreferrer"
              data-analytics-event="source.open"
              data-analytics-target={analyticsSourceTarget(detectPlatform(selectedSource.url))}
              className="block text-control font-medium leading-snug text-ink transition-colors hover:text-live sm:text-h3"
            >
              {selectedSource.entryTitle} <span className="font-mono text-meta text-live">↗</span>
            </a>
          ) : (
            <h3 className="mt-2 text-h3 font-medium leading-snug text-ink">{entry.title}</h3>
          )}

          <div className="mt-2 hidden flex-wrap gap-x-2.5 gap-y-1 text-meta text-faint tnum sm:flex">
            <span style={{ color: platform && tone(platform.color) }}>{platform?.name ?? entry.platform}</span>
            <span>{entry.date}{entry.time ? ` ${entry.time}` : ''}</span>
            <span>{formatDuration(entry.duration_min)}</span>
          </div>
        </div>

        {/* 手机上标题块收起时，下面的色带没有上边距，这里自己留出下间距 */}
        {genres.length > 0 && <GenreChips genres={genres} className="mt-3 mb-3 sm:mb-0" />}

        {entry.chapters && entry.chapterBasis && (
          <div className={sameTitle ? 'sm:mt-4' : 'mt-4'}>
            <ReviewedChapters entry={entry} />
          </div>
        )}

        {!entry.chapters && entry.bands.some((band) => band.game) && (
          <div className={sameTitle ? 'sm:mt-4' : 'mt-4'}>
            <SegmentBar entry={entry} />
          </div>
        )}

        {entry.sources.length === 0 && entry.noPublicReplay && (
          <div className="mt-4 border-t border-line pt-4">
            <p className="text-meta leading-relaxed text-faint">
              <SiteText id="entry-detail-no-replay" />
            </p>
          </div>
        )}

        {entry.sources.length > 0 && (
          <div className="mt-4 border-t border-line pt-4">
            <div className="grid gap-2 sm:grid-cols-2">
              {sourceGroups.map((group, groupIndex) => {
                const index = group.indexes[0]
                const source = entry.sources[index]
                const sourcePlatform = detectPlatform(source.url)
                const sourceMeta = sourcePlatform ? PLATFORM_META[sourcePlatform] : undefined
                const groupName = groupIndex === 0 ? '主链接' : `备选 ${groupIndex}`
                if (group.indexes.length > 1) {
                  return (
                    <div
                      key={group.key}
                      role="group"
                      aria-label={`${source.accountName} 的 ${group.indexes.length} 个版本`}
                      className={`min-w-0 rounded-xl border px-3 py-2 text-control sm:py-2.5 ${group.indexes.includes(sourceIndex) ? 'border-live/55' : 'border-line bg-base/35'}`}
                    >
                      <p>
                        <span className="font-medium" style={{ color: sourceMeta?.color }}>{groupName}</span>
                        <span className="ml-2 text-faint">{sourceMeta?.name ?? '来源'} · {SOURCE_KIND_LABEL[source.kind] ?? source.kind}</span>
                        <span className="ml-2 text-faint">{source.accountName}</span>
                      </p>
                      <SourceVersions
                        sources={entry.sources}
                        indexes={group.indexes}
                        selectedIndex={sourceIndex}
                        onSelect={setSourceIndex}
                        pageTitle={entry.title}
                        entryId={entry.id}
                        anchors={sourceAnchorList}
                      />
                    </div>
                  )
                }
                const active = index === sourceIndex
                return (
                  <div key={source.url} className="group/row flex min-w-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSourceIndex(index)}
                    aria-pressed={active}
                    title={`切换到${groupName}`}
                    className={`ui-press group/source flex min-h-11 min-w-0 w-full items-center justify-between gap-3 overflow-hidden rounded-xl border px-3 py-2 text-left text-control transition-colors sm:min-h-14 sm:py-2.5 ${active ? 'border-live/55 bg-live/10 text-ink' : 'border-line bg-base/35 text-muted hover:border-muted hover:text-ink'}`}
                  >
                    <span className="min-w-0">
                      <span className="font-medium" style={{ color: sourceMeta?.color }}>{groupName}</span>
                      <span className="ml-2 text-faint">{sourceMeta?.name ?? '来源'} · {SOURCE_KIND_LABEL[source.kind] ?? source.kind}</span>
                      {source.accountName && <span className="ml-2 text-faint">{source.accountName}</span>}
                      {(source.parts ?? source.partDetails?.length) && <span className="ml-2 rounded-control border border-line px-1.5 py-0.5 font-mono text-meta text-live">{source.parts ?? source.partDetails?.length}P</span>}
                      {sourceCaption(source, entry.title) && (
                        <span className="mt-0.5 block truncate text-meta text-faint">{sourceCaption(source, entry.title)}</span>
                      )}
                    </span>
                    <span className={`shrink-0 whitespace-nowrap font-mono text-meta ${active ? 'text-live' : 'text-faint'}`}>
                      {active ? (
                        <>
                          <span className="hidden sm:inline">当前来源 </span>✓
                        </>
                      ) : '切换'}
                    </span>
                  </button>
                  <ShareMomentButton entryId={entry.id} anchor={sourceAnchorList[index]} kind="source" />
                  </div>
                )
              })}
            </div>

            <SelectedSourceParts key={selectedSource?.url} source={selectedSource} />
          </div>
        )}

        {/* 没有一个能打开的链接：这一格就是最该问「谁见过这场」的地方。 */}
        {(entry.aliveCount === 0 || entry.missingFootage) && <EntryClue key={entry.id} entry={entry} className="mt-4" />}

        <InlineTagCalibration entryId={entry.id} games={entry.games} tags={entry.tags} />
      </div>
    </div>
  )
}

function SelectedSourceParts({ source }: { source: TimelineSource | undefined }) {
  const [showAll, setShowAll] = useState(false)
  if (!source) return null
  if (!source.partDetails?.length) {
    return source.parts && source.parts > 1 ? (
      <p className="mt-3 rounded-lg border border-line bg-base/30 px-3 py-2 text-meta leading-relaxed text-faint">
        <SiteText id="entry-detail-parts-unverified" vars={{ parts: source.parts }} />
      </p>
    ) : null
  }

  const folded = !showAll && source.partDetails.length > PHONE_PART_PREVIEW
  // 同日合录：label 写明了这场是哪几 P 时，只标记范围内的；范围对不上登记的分 P 时不标记。
  const labelRange = labelPartRange(source.label)
  const inRange = (page: number) => !!labelRange && page >= labelRange.from && page <= labelRange.to
  const marked = !!labelRange
    && source.partDetails.some((part) => inRange(part.page))
    && source.partDetails.some((part) => !inRange(part.page))

  return (
    <section className="ui-content-swap mt-3 rounded-xl border border-line bg-base/30 p-2.5" aria-label="当前来源的分 P">
      <div className="flex flex-wrap items-end justify-between gap-2 px-1 pb-2">
        <div>
          <p className="text-meta text-live"><SiteText id="entry-detail-parts-title" /></p>
          <p className="mt-1 hidden text-meta leading-relaxed text-faint sm:block"><SiteText id="entry-detail-parts-hint" /></p>
        </div>
        <span className="font-mono text-meta text-faint tnum">{source.partDetails.length}P</span>
      </div>
      <ol className="grid gap-1.5 lg:grid-cols-2">
        {source.partDetails.map((part, index) => {
          const partCover = proxyImage(part.cover, 180)
          const mine = marked && inRange(part.page)
          // 手机折叠时：有标记就保留范围内的分 P，否则保留前几个。
          const hiddenOnPhone = folded && (marked ? !mine : index >= PHONE_PART_PREVIEW)
          return (
            <li key={part.page} className={hiddenOnPhone ? 'hidden sm:block' : undefined}>
              <a
                href={sourcePartHref(source.url, part.page)}
                target="_blank"
                rel="noopener noreferrer"
                data-analytics-event="source.open"
                data-analytics-target={analyticsSourceTarget(detectPlatform(source.url))}
                className={`ui-press group/part flex min-h-12 items-center gap-2.5 rounded-lg border border-transparent p-1.5 transition-colors hover:border-live/35 hover:bg-live/8 ${mine ? 'border-l-2 border-l-live bg-live/5' : 'bg-surface/35'}${marked && !mine ? ' opacity-60 hover:opacity-100' : ''}`}
              >
                <span className="relative h-10 w-[4.5rem] shrink-0 overflow-hidden rounded-md bg-raised">
                  {partCover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={partCover} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover transition-transform group-hover/part:scale-105" />
                  ) : <span className="flex h-full items-center justify-center font-mono text-meta text-faint">P{part.page}</span>}
                  <span className="absolute left-1 top-1 rounded bg-black/65 px-1 font-mono text-[10px] font-semibold text-white">P{part.page}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-meta leading-snug text-muted group-hover/part:text-ink">{part.title}</span>
                  {part.duration_sec && <span className="mt-0.5 block font-mono text-[10px] text-faint tnum">{formatPartDuration(part.duration_sec)}</span>}
                </span>
                {mine && <span className="shrink-0 text-[10px] text-live"><SiteText id="entry-detail-parts-this-stream" /></span>}
                <span className="shrink-0 font-mono text-live">↗</span>
              </a>
            </li>
          )
        })}
      </ol>
      {source.partDetails.length > PHONE_PART_PREVIEW && (
        <button
          type="button"
          onClick={() => setShowAll((value) => !value)}
          aria-expanded={!folded}
          className="ui-press mt-2 flex min-h-10 w-full items-center justify-center rounded-lg border border-line text-meta text-muted transition-colors hover:border-muted hover:text-ink sm:hidden"
        >
          {folded ? `展开全部 ${source.partDetails.length}P` : '收起分 P'}
        </button>
      )}
    </section>
  )
}

function sourcePartHref(sourceUrl: string, page: number): string {
  return buildJump(sourceUrl, page, 0, 'part')?.url ?? sourceUrl
}

function ReviewedChapters({ entry }: { entry: TimelineEntry }) {
  const chapters = entry.chapters ?? []
  const basisPlatform = detectPlatform(entry.chapterBasis ?? '')
  // 录像分了好几 P 时按钮上写明是哪一 P，不然每颗都像从头开始
  const manyParts = (entry.chapters ?? []).some((one) => one.page > 1)
  const anchors = chapterAnchors(chapters.map((chapter) => ({ page: chapter.page, startSec: clockSeconds(chapter.at) })))
  const platformName = basisPlatform ? PLATFORM_META[basisPlatform]?.name ?? basisPlatform : '录像'

  // 审阅日期、覆盖程度、核实状态属于内部校对口径，读者这里只看每段是什么、多长、从哪看（docs/game-time.md §4）。
  return (
    <section className="rounded-xl border border-line bg-base/30 p-3 sm:p-4" aria-label="游戏章节">
      <div className="border-b border-line pb-3">
        <p className="text-meta text-live"><SiteText id="entry-detail-game-chapters-heading" /></p>
        <p className="mt-1 text-meta leading-relaxed text-faint">
          <SiteText id="entry-game-chapters-note" vars={{ platform: platformName }} />
        </p>
        <a href={entry.chapterBasis} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-meta text-live underline decoration-live/40 underline-offset-2 hover:decoration-live">
          {platformName}录像 ↗
        </a>
      </div>
      <ol className="divide-y divide-line">
        {chapters.map((chapter, chapterIndex) => {
          const title = chapter.gameName ?? (chapter.kind === 'break'
            ? chapter.seriesName ?? chapter.label ?? <SiteText id="entry-detail-game-kind-rest" />
            : chapter.kind === 'unknown'
              ? chapter.label && chapter.label !== '未归类片段'
                ? <>{chapter.label} · <SiteText id="entry-detail-game-kind-unclassified" /></>
                : <SiteText id="entry-detail-game-kind-unclassified" />
              : chapter.gameId ?? '未命名游戏')
          // unknown 只是「还没可靠归属」，仍保留为潜在游戏时长；不能写成「不计入游戏时长」。
          const kindNote = chapter.kind === 'break'
            ? <SiteText id="entry-detail-game-break-note" />
            : chapter.kind === 'unknown'
              ? <SiteText id="entry-detail-game-unknown-hint" />
              : null
          const jump = chapter.jumpUrl
          const jumpLabel = !manyParts && (basisPlatform === 'acfun' || chapter.precision === 'part')
            ? <SiteText id="entry-detail-game-jump-open" />
            : basisPlatform === 'acfun' || chapter.precision === 'part'
            ? <SiteText id="entry-detail-game-jump-part" vars={{ page: String(chapter.page) }} />
            : <SiteText id="entry-detail-game-jump-time" vars={{ approx: chapter.precision === 'approx' ? '约' : '', at: manyParts ? `P${chapter.page} ${chapter.at}` : chapter.at }} />

          return (
            <li key={chapter.index} className="group/row flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-medium text-ink">{chapter.gameId
                  ? <a href={`/games/${chapter.gameId}/`} className="hover:text-live">{title}</a>
                  : chapter.seriesId ? <a href={`/series/${chapter.seriesId}/`} className="hover:text-live">{title}</a> : title}</p>
                <p className="mt-1 font-mono text-meta text-muted">P{chapter.page} {chapter.at} → P{chapter.endPage} {chapter.endAt}</p>
                <p className="mt-1 text-meta text-faint">约 {formatPartDuration(chapter.durationSec)}{kindNote && <> · {kindNote}</>}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <ShareMomentButton entryId={entry.id} anchor={anchors[chapterIndex]} kind="segment" />
                {jump && (
                  <a href={jump} target="_blank" rel="noopener noreferrer" className="ui-press inline-flex min-h-11 shrink-0 items-center justify-center rounded-control border border-live/40 px-3 py-1.5 text-meta text-live hover:bg-live/10">
                    {jumpLabel} ↗
                  </a>
                )}
              </div>
            </li>
          )
        })}
      </ol>
      {chapters.some((chapter) => chapter.jumpUrl?.includes('acfun.cn/')) && (
        <p className="border-t border-line pt-2 text-meta text-faint"><SiteText id="entry-detail-game-acfun-note" /></p>
      )}
    </section>
  )
}

export function formatPartDuration(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
    : `${minutes}:${String(seconds).padStart(2, '0')}`
}

function EntryCover({
  entry,
  cover,
  title,
  destination,
}: {
  entry: TimelineEntry
  cover: string | undefined
  title: string
  destination?: string
}) {
  const content = (
    <>
      {cover ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={cover}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className="h-full w-full object-contain transition duration-500 group-hover/cover:scale-[1.025]"
        />
      ) : (
        <EntryArchiveCover entry={entry} size="detail" />
      )}
      {destination && (
        <span className="absolute bottom-3 right-3 rounded-control bg-base px-2.5 py-1 text-meta text-ink">
          打开当前来源 ↗
        </span>
      )}
    </>
  )

  // 桌面端只保留横向封面视窗；右侧分 P、标签和校准区决定卡片高度，封面在其中垂直居中。
  // 不再用固定高视窗，否则横向视频封面会被拉进纵向容器并裁掉主体。
  const className = 'group/cover relative aspect-video overflow-hidden bg-raised sm:self-center'
  if (!destination) return <div className={className}>{content}</div>
  return (
    <a href={destination} target="_blank" rel="noopener noreferrer" className={className} aria-label={`打开原平台：${title}`}>
      {content}
    </a>
  )
}

/** 分段条：这场的时间里，什么时候在打什么 */
export function SegmentBar({ entry }: { entry: TimelineEntry }) {
  if (!entry.bands.length) {
    return <p className="text-meta text-faint"><SiteText id="entry-detail-segments-empty" /></p>
  }
  const isContentTimeline = entry.bands.some((band) => band.game)
  const fallbackColors = [eraTone.live, eraTone.today, eraTone.video, 'var(--tone-violet)', 'var(--tone-mint)']
  const colorFor = (game: string | null, index: number) => game ? gameColor(game) : fallbackColors[index % fallbackColors.length]
  return (
    <div>
      <div className="group/segments flex h-2 w-full overflow-hidden rounded-lamp bg-raised">
        {entry.bands.map((b, i) => (
          <span
            key={i}
            className="transition-[filter,opacity] duration-300 group-hover/segments:brightness-125"
            style={{ width: `${(b.to - b.from) * 100}%`, background: colorFor(b.game, i), opacity: 0.9 }}
            title={b.name}
          />
        ))}
      </div>
      <ul className="mt-2 space-y-1 text-meta text-muted tnum">
        {entry.bands.map((b, i) => (
          <li key={i} className="flex items-center gap-2">
            <span className="inline-block h-2 w-2 shrink-0 rounded-sm" style={{ background: colorFor(b.game, i) }} />
            {!isContentTimeline && <span className="rounded border border-line px-1 font-mono text-[10px] text-live">P{i + 1}</span>}
            <span className="min-w-0 flex-1 truncate">{b.name}</span>
            {entry.duration_min && <span className="shrink-0 font-mono text-[10px] text-faint">{formatPartDuration(Math.round(entry.duration_min * 60 * b.from))}</span>}
          </li>
        ))}
      </ul>
    </div>
  )
}
