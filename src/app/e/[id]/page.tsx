import Link from 'next/link'
import { GameTimelineChapters } from '@/components/GameTimelineChapters'
import { chapterClock, gameChapters } from '@/lib/game-chapters'
import { seriesDisplayName } from '@/lib/series'
import { recordedSec, gameSessionSpans } from '@/lib/game-time'
import { notFound } from 'next/navigation'
import { buildSourceGroups, getPublicDataset } from '@/lib/data'
import { visibleGameIds } from '@/lib/games'
import { groupSources } from '@/lib/source-groups'
import { PLATFORM_META } from '@/lib/platforms'
import { formatClock, gameColor } from '@/lib/ui'
import { actColorForDate } from '@/lib/narrative'
import { toSeconds, type Platform } from '@/lib/schema'
import { buildEntryRails } from '@/lib/relations'
import { photosOnDate } from '@/lib/gallery-day-entries'
import { entryDescription } from '@/lib/entry-description'
import { galleryThumbSources } from '@/lib/gallery-photos'
import { pageMetadata, SITE_DESCRIPTION } from '@/lib/page-metadata'
import { coverShareImage } from '@/lib/share-image'
import { InlineTagCalibration } from '@/components/InlineTagCalibration'
import { EntryClue } from '@/components/EntryClue'
import { TrailRecorder } from '@/components/Trail'
import { SiteNav } from '@/components/SiteNav'
import { BackToTop, MobileQuickNav } from '@/components/ScrollAffordances'
import { RelatedRail } from '@/components/RelatedRail'
import { PresenceIndicator } from '@/components/PresenceIndicator'
import { Eyebrow, SiteFooter } from '@/components/primitives'
import { EntryWatch, type WatchSegment, type WatchSource } from '@/components/EntryWatch'
import { SiteText } from '@/components/SiteText'
import { LiveCopySeed } from '@/components/LiveCopySeed'
import { fetchBakedPageCopy } from '@/lib/baked-content'
import { eraColors, palette } from '@/config/site'

/**
 * 一条记录的详情页。
 *
 * 结构 = 这是哪一场（Hero，纯文字）→ 在哪儿看 + 这场里在打什么（观看台）→ 前后两场 → 相关的路。
 * 封面不再是 Hero 里一张静态图——它挂在观看台的来源面板顶部，跟着选中的来源换，
 * 点它就是打开那个来源，而不是一张只能看的装饰图。
 * 三个端的差别只在观看台那一段：
 * - 手机：单列，先来源+封面后时间轴（先决定去哪儿看，再挑时间点）；封面和其余内容
 *   共用同一层 px-page 安全边距，不再出血到屏幕边缘。
 * - 平板（md+）/桌面（lg+）：来源面板（含封面）吸附在右侧，时间轴在左，
 *   20 段的长列表也不用滚回去换来源。
 *
 * 页面外壳与 /series/[id]、/games/[id] 对齐（site-container + px-page + SiteFooter），
 * 不再用写死的 max-w 把正文钉在 740px、让顶栏和内容差出 190px 的左边界。
 */

export const dynamicParams = false

/** 无游戏分段的备用配色：只为在色带上彼此分得开，与 gameColor 的语义无关。 */
const SEGMENT_FALLBACK = [eraColors.live, palette.today, eraColors.video, '#9B8AFB', '#72C7A5']

export function generateStaticParams() {
  return getPublicDataset().entries.map((e) => ({ id: e.id }))
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ds = getPublicDataset()
  const entry = ds.entries.find((e) => e.id === id)
  // 站名由根 layout 的 title template 补，这里只给这一场自己的名字。
  return pageMetadata({
    // 这一场自己的封面：只有站内托管、尺寸够大的那批会被采用，其余回落到全站默认图。
    // 原平台地址（hdslb / ykimg）带防盗链，爬虫取不到，绝不能直接塞进 og:image。
    cover: await coverShareImage(entry?.cover),
    path: `/e/${id}/`,
    title: entry ? `${entry.date} ${entry.title}` : '记录',
    description: entry
      ? entryDescription(
          entry,
          visibleGameIds(entry.games).map((g) => ds.games.get(g)?.name ?? g),
          PLATFORM_META[entry.platform as Platform]?.name,
        )
      : SITE_DESCRIPTION,
  })
}

export default async function EntryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ds = getPublicDataset()
  const idx = ds.entries.findIndex((e) => e.id === id)
  if (idx === -1) notFound()

  const entry = ds.entries[idx]
  const representative=(buildSourceGroups(ds.entries).get(entry.id) ?? [entry])[0]
  const reviewedTimeline=ds.timelines.get(representative.id)
  const platform = PLATFORM_META[entry.platform as Platform]
  const accent = actColorForDate(entry.date)
  const totalSec = reviewedTimeline ? recordedSec(reviewedTimeline) : (entry.duration_min ?? 0) * 60
  const newer = ds.entries[idx - 1]
  const older = ds.entries[idx + 1]

  const year = entry.date.slice(0, 4)
  const month = Number(entry.date.slice(5, 7))
  const backHref = `/archive/?y=${year}&m=${month}`

  // 同场的不同录像被数据审校标成一组；来源合并去重后一起展示，条目不重复出现。
  const sourceGroup = buildSourceGroups(ds.entries).get(entry.id) ?? [entry]
  const sources: WatchSource[] = sourceGroup
    .flatMap((item) =>
      item.sources.map((source) => ({
        url: source.url,
        cover: source.cover,
        kind: source.kind,
        status: source.status,
        parts: source.parts,
        partDetails: source.part_details,
        coverUnreliable: source.cover_unreliable,
        label: source.label,
        accountName: source.account ? ds.accounts.get(source.account)?.name : undefined,
        entryTitle: item.title,
      })),
    )
    .filter((source, index, all) => all.findIndex((candidate) => candidate.url === source.url) === index)

  // 整场都没标游戏时（分段其实是录像的分 P / 章节），灰色会把色带糊成一条——
  // 这时按序号发一组可区分的颜色，只为分得开，不代表任何游戏。
  const isGameTimeline = entry.segments.some((s) => s.game)
  let segments: WatchSegment[] = entry.segments.map((s, i) => {
    const from = toSeconds(s.at)
    const next = entry.segments[i + 1]
    const to = next ? toSeconds(next.at) : totalSec || from
    return {
      at: s.at,
      atSec: from,
      endSec: to,
      name: s.game ? (ds.games.get(s.game)?.name ?? '未命名游戏') : (s.label || '未归类片段'),
      label: s.label,
      gameId: s.game ?? null,
      color: s.game ? gameColor(s.game) : isGameTimeline ? gameColor(null) : SEGMENT_FALLBACK[i % SEGMENT_FALLBACK.length],
      dim: isGameTimeline && !s.game,
      // 与 lib/data.ts 的同一段数学保持一致：两端都夹紧，且 to 不小于 from。
      // 只夹 to 会让「at 越过 duration_min」的分段得到负宽度，色带上直接消失。
      from: totalSec ? Math.min(from / totalSec, 1) : i / entry.segments.length,
      to: totalSec
        ? Math.max(Math.min(from / totalSec, 1), Math.min(to / totalSec, 1))
        : (i + 1) / entry.segments.length,
    }
  })

  if (reviewedTimeline) {
    segments = gameSessionSpans(reviewedTimeline).map(r => ({
      at:chapterClock(r.startSec),atSec:r.startSec,endSec:r.endSec,
      name:r.span.game ? (ds.games.get(r.span.game)?.name ?? '未命名游戏') : r.span.kind==='break' ? (r.span.note ?? '聊天与休息') : (r.span.note && r.span.note !== '未归类片段' ? `未归类片段（${r.span.note}）` : '未归类片段'),
      label:`P${r.span.page} ${r.span.at}`,gameId:r.span.game ?? null,color:gameColor(r.span.game ?? null),dim:!r.span.game,
      from:totalSec?r.startSec/totalSec:0,to:totalSec?r.endSec/totalSec:0,
    }))
    sources.sort((a,b)=>Number(b.url===reviewedTimeline.basis)-Number(a.url===reviewedTimeline.basis))
  }

  const games = visibleGameIds(entry.games).map((g) => ({ id: g, name: ds.games.get(g)?.name ?? g, known: ds.games.has(g) }))
  const seriesDef = entry.series ? ds.series.get(entry.series) : undefined
  const rails = buildEntryRails(entry, ds)
  // 画廊里画面日期就是这一天的照片（纪念版在前），最多摆六张，点进去在画廊里打开那一张。
  const dayPhotos = photosOnDate(entry.date).slice(0, 6)

  // 两千多个条目页共用同一份：只带条目页自己的固定文字（`entry-`），几百字节。
  const bakedCopy = await fetchBakedPageCopy([], { texts: ['entry-'] })

  return (
    <LiveCopySeed copy={bakedCopy}>
    <main className="ui-page-in min-h-screen overflow-x-clip">
      <MobileQuickNav active="entry" />
      <BackToTop />
      {/* 记一笔足迹（纯本地，见 lib/trail.ts）。没有可见输出。 */}
      <TrailRecorder id={entry.id} title={entry.title} date={entry.date} />
      <header className="ui-slide-down relative z-20 site-header-container flex items-center justify-between px-page py-5">
        <SiteNav active="entry" />
        <Link href={backHref} prefetch={false} className="ui-press hidden whitespace-nowrap rounded-sm text-meta text-live lg:block">
          ← <SiteText id="entry-back" vars={{ year, month }} />
        </Link>
      </header>

      {/* 这是哪一场 */}
      <section className="site-container px-page pb-10 pt-6 sm:pb-14 sm:pt-10">
        <Link
          href={backHref}
          prefetch={false}
          className="ui-press -my-2 inline-block rounded-sm py-2 text-meta text-muted underline underline-offset-4 transition-colors hover:text-live tnum lg:hidden"
        >
          ← <SiteText id="entry-back" vars={{ year, month }} />
        </Link>

        <div className="mt-4 lg:mt-0">
          <div className="min-w-0">
            <Eyebrow color={accent} dot>
              {platform?.name ?? entry.platform} · {entry.type === 'live' ? '直播录像' : '视频'}
            </Eyebrow>
            <h1 className="measure-hero mt-4 text-h1 font-semibold text-ink">{entry.title}</h1>

            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-meta text-muted tnum">
              <span className="font-mono text-ink">{entry.date}</span>
              {entry.time && <span>{entry.time} 开播</span>}
              {entry.confidence !== 'high' && (
                <span className="rounded-sm border border-line px-1.5 py-0.5 text-faint">
                  {entry.confidence === 'low' ? '待考证' : '部分待核实'}
                </span>
              )}
              <PresenceIndicator pageKey={`entry:${entry.id}`} mode="page" />
            </div>

            {/*
              关键数字。「分段」为 0 时不画——大多数条目都没有录分段，
              于是首屏三格里有一格常年摆着一个大大的 0，看起来像缺了什么东西。
              没有分段是常态，不是缺陷，那就干脆不提。
            */}
            <dl className={`mt-6 grid max-w-md gap-4 border-y border-line/60 py-4 ${segments.length > 0 ? 'grid-cols-3' : 'grid-cols-2'}`}>
              <Fact
                value={formatClock(entry.duration_min)}
                label={entry.duration_min ? '时长 时:分:秒' : '时长未知'}
                accent={entry.duration_min ? accent : undefined}
              />
              {segments.length > 0 && <Fact value={String(segments.length)} label="分段" />}
              <Fact value={String(groupSources(sources).length)} label="来源" />
            </dl>

            {(games.length > 0 || seriesDef || entry.tags.length > 0) && (
              <div className="mt-5 flex flex-wrap gap-2">
                {games.map((g) =>
                  g.known ? (
                    <Chip key={g.id} href={`/games/${g.id}/`} color={gameColor(g.id)}>
                      {g.name}
                    </Chip>
                  ) : (
                    <Chip key={g.id} color={gameColor(g.id)}>
                      {g.name}
                    </Chip>
                  ),
                )}
                {seriesDef && <Chip href={`/series/${seriesDef.id}/`}>{seriesDef.name}</Chip>}
                {entry.tags.map((tag) => (
                  <Chip key={tag} href={`/archive/?q=${encodeURIComponent(tag)}`}>
                    {tag}
                  </Chip>
                ))}
              </div>
            )}

            {sources.length === 0 && entry.no_public_replay && (
              // 查过之后确实没有公开录像。说清楚这是结论而不是「还没录入」，
              // 否则读者会以为档案漏了。
              <p className="measure-note mt-5 text-meta leading-relaxed text-live">
                <SiteText id="entry-detail-no-replay" />
              </p>
            )}
            {entry.note && <p className="measure-note mt-5 text-meta leading-relaxed text-faint">{entry.note}</p>}
            {/* 一个能打开的链接都没有：被分享出去的恰恰是这一页，问「谁见过这场」就在这里。 */}
            {(!sources.some((source) => source.status === 'alive') || entry.missing_footage) && (
              <EntryClue
                entry={{
                  id: entry.id,
                  date: entry.date,
                  title: entry.title,
                  sourceCount: sources.length,
                  aliveCount: sources.filter((source) => source.status === 'alive').length,
                  missingFootage: entry.missing_footage,
                }}
                className="measure-body mt-5"
              />
            )}
            {sourceGroup.length > 1 && (
              <p className="measure-note mt-2 text-meta leading-relaxed text-faint">
                <SiteText id="entry-same-session" vars={{ count: sourceGroup.length - 1 }} />
              </p>
            )}
          </div>
        </div>
      </section>

      {reviewedTimeline && <GameTimelineChapters chapters={gameChapters(reviewedTimeline)} names={Object.fromEntries([...ds.games].map(([id,g])=>[id,g.name]))} seriesNames={Object.fromEntries([...ds.series].map(([id,s])=>[id,seriesDisplayName(id,s.name)]))} reviewed={reviewedTimeline.reviewed} coverage={reviewedTimeline.coverage} entryId={entry.id} />}

      {/* 在哪儿看 + 这场里在打什么 */}
      <section className="border-y border-line bg-surface/20 py-12 sm:py-16">
        <div className="site-container px-page">
          <EntryWatch
            entryId={entry.id}
            chapterBasis={reviewedTimeline?.basis}
            sources={sources}
            segments={segments}
            totalSec={totalSec}
            accent={accent}
            gameNames={games.map((g) => g.name)}
            entryCover={entry.cover ?? null}
            entryTitle={entry.title}
            entryDate={entry.date}
          />
          {/*
            校对入口以前只挂在录播室里展开的那一行（EntryDetailBody），
            条目页——也就是被分享出去、被搜索引擎收到、从游戏厅点进来的那一个入口——
            反而一个都没有。发现游戏标错的那一刻正好发生在这一页，却只能自己想到去
            「联系我们」，绝大多数人不会绕这一趟。

            位置放在观看台**下面**：组件文案是「打开上面的录像看一眼」，
            看过再判断才是这个功能想要的顺序。它不在挂载时请求任何接口，
            展开才拉任务与词库，所以两千多张静态页不会因此多出一次请求。
          */}
          <div className="mt-10">
            <InlineTagCalibration entryId={entry.id} games={games} tags={entry.tags} />
          </div>
        </div>
      </section>

      {/* 前后两场 */}
      <nav aria-label="相邻记录" className="site-container grid gap-3 px-page py-10 sm:grid-cols-2 sm:py-14">
        <NeighborLink entry={older} direction="prev" />
        <NeighborLink entry={newer} direction="next" />
      </nav>

      {dayPhotos.length > 0 && (
        <section aria-labelledby="entry-day-photos" className="border-t border-line py-12 sm:py-16">
          <div className="site-container px-page">
            <Eyebrow>Gallery · 画廊</Eyebrow>
            <h2 id="entry-day-photos" className="mt-2 text-h3 font-semibold text-ink">
              <SiteText id="entry-day-photos-title" />
            </h2>
            <div className="mt-6 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
              {dayPhotos.map((photo) => {
                const sources = galleryThumbSources(photo.thumb)
                return (
                  <Link
                    key={photo.id}
                    prefetch={false}
                    href={`/gallery/?photo=${encodeURIComponent(photo.id)}`}
                    className="ui-press block aspect-square overflow-hidden rounded-[4px] bg-raised"
                  >
                    <picture className="block h-full w-full">
                      {sources ? <source type="image/avif" srcSet={sources.avif} sizes="(min-width: 640px) 160px, 33vw" /> : null}
                      {sources ? <source type="image/webp" srcSet={sources.webp} sizes="(min-width: 640px) 160px, 33vw" /> : null}
                      <img
                        src={photo.thumb}
                        alt={photo.title ?? photo.caption ?? `${entry.date} 的照片`}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                    </picture>
                  </Link>
                )
              })}
            </div>
          </div>
        </section>
      )}

      <RelatedRail rails={rails} />

      <SiteFooter />
    </main>
    </LiveCopySeed>
  )
}

function Fact({ value, label, accent }: { value: string; label: string; accent?: string }) {
  return (
    <div>
      <dt className={`font-mono text-h3 font-bold tnum ${accent ? '' : 'text-ink'}`} style={accent ? { color: accent } : undefined}>
        {value}
      </dt>
      <dd className="mt-1 text-meta uppercase tracking-[0.16em] text-faint">{label}</dd>
    </div>
  )
}

function Chip({ href, color, children }: { href?: string; color?: string; children: React.ReactNode }) {
  const inner = (
    <>
      {color && <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-sm" style={{ background: color }} />}
      {children}
      {href && (
        <span aria-hidden className="font-mono text-meta text-faint/70 transition-transform group-hover:translate-x-0.5">
          →
        </span>
      )}
    </>
  )
  const shell =
    'inline-flex min-h-[2.25rem] items-center gap-2 rounded-full border border-line bg-surface/50 px-3 py-1.5 text-meta text-muted'
  if (!href) return <span className={shell}>{inner}</span>
  return (
    <Link
      href={href}
      prefetch={false}
      className={`ui-press group ${shell} transition-colors hover:border-muted hover:text-ink`}
    >
      {inner}
    </Link>
  )
}

/** 前后两场：整块可点（原来只有一行会被 truncate 到 45% 的窄链接）。 */
function NeighborLink({
  entry,
  direction,
}: {
  entry: { id: string; date: string; title: string } | undefined
  direction: 'prev' | 'next'
}) {
  if (!entry) return <span aria-hidden className="hidden sm:block" />
  const isPrev = direction === 'prev'
  return (
    <Link
      href={`/e/${entry.id}/`}
      prefetch={false}
      className={`ui-press group flex min-h-[4rem] flex-col justify-center rounded-xl border border-line bg-surface/30 px-4 py-3 transition-colors hover:border-muted hover:bg-surface/60 ${
        isPrev ? '' : 'sm:items-end sm:text-right'
      }`}
    >
      <span className="text-meta text-faint">{isPrev ? '← 更早一场' : '更晚一场 →'}</span>
      <span className="mt-1 line-clamp-2 text-body text-muted transition-colors group-hover:text-ink">
        <span className="font-mono text-meta text-faint tnum">{entry.date}</span> {entry.title}
      </span>
    </Link>
  )
}
