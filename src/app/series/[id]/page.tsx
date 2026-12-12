import Link from 'next/link'
import { fetchBakedPageCopy } from '@/lib/baked-content'
import { LiveCopySeed } from '@/components/LiveCopySeed'
import { SiteText } from '@/components/SiteText'
import { encodeArchiveEntry } from '@/lib/archive-payload'
import { notFound } from 'next/navigation'
import { SiteNav } from '@/components/SiteNav'
import { BackToTop, MobileQuickNav } from '@/components/ScrollAffordances'
import { ActivityStrip } from '@/components/ActivityStrip'
import { RelatedRail } from '@/components/RelatedRail'
import { SeriesEpisodes } from '@/components/SeriesEpisodes'
import { SeriesKindEyebrow, SeriesNote, SeriesSectionEyebrow } from '@/components/SeriesDetailCopy'
import { EntryFilterProvider, YearChips } from '@/components/EntryFilters'
import { SiteFooter } from '@/components/primitives'
import { getPublicDataset, toTimelineEntries } from '@/lib/data'
import { pageMetadata, SITE_DESCRIPTION } from '@/lib/page-metadata'
import { recordingsForSeries } from '@/lib/game-recordings'
import { buildSeries, seriesDisplayName } from '@/lib/series'
import { coverShareImage } from '@/lib/share-image'
import { formatDuration } from '@/lib/ui'
import { KeepDates } from '@/components/KeepDates'
import { eraColors } from '@/config/site'

export const dynamicParams = false

export function generateStaticParams() {
  return [...getPublicDataset().series.keys()].map((id) => ({ id }))
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ds = getPublicDataset()
  const s = ds.series.get(id)
  // 节目自己的封面：只有站内托管、尺寸够大的那批会被采用，其余回落到全站默认图。
  const cover = s ? await coverShareImage(buildSeries(ds, toTimelineEntries(ds), id, s.name, s.description ?? '').cover) : null
  return pageMetadata({
    cover,
    path: `/series/${id}/`,
    // 站名由根 layout 的 title template 补，这里只给这个节目自己的名字。
    // 用展示名，和页面正文的 h1 保持一致（`night-talk` 在正文里叫「夜话 / 聊天」）。
    title: s ? `${seriesDisplayName(id, s.name)} · 节目单` : '节目',
    // series.yaml 的 description 就是这个节目的人话简介，直接当社交卡片文案用。
    description: s?.description ?? SITE_DESCRIPTION,
  })
}

/**
 * 这一页会渲染的后台文案：分类小标、两个区块小标、列表提示与一起See 的归档说明。
 * 根 layout 只烤 {site, nav}（见 baked-content.ts 的 fetchBakedNavShell），
 * 所以这里把自己那几块补回来——站内有两千多个页面，整份烤进根 layout 的代价见那边的注释。
 */
const SERIES_DETAIL_COPY_IDS = [
  'series-detail-kind-live',
  'series-detail-kind-themed',
  'series-detail-kind-video',
  'series-detail-years',
  'series-detail-episodes',
  'series-detail-episodes-hint',
  'series-detail-sessions-hint',
  'series-detail-together-see',
] as const

/**
 * 节目详情：固定结构 = Hero → 代表性一句 → 活动纹理 → 年份 → 全部期数（档案列表）→ 相关。
 * 心灵砒霜的「夜 / 周日 / 长期陪伴」气质靠深色区块 + 字排 + 留白完成，不做任何拟物。
 */
export default async function SeriesDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ds = getPublicDataset()
  const def = ds.series.get(id)
  if (!def) notFound()

  const bakedCopy = await fetchBakedPageCopy(SERIES_DETAIL_COPY_IDS, { texts: ['series-'] })
  const timeline = toTimelineEntries(ds)
  const s = buildSeries(ds, timeline, id, def.name, def.description ?? '')
  const isPishuang = id === 'xinling-pishuang'
  const isTogetherSee = id === 'together-see'
  const unit = id === 'together-see' ? '场' : '期'
  const color = s.category === 'video' ? eraColors.video : s.category === 'themed' ? eraColors.live : '#A78BFA'
  const dark = isPishuang

  // 时间轴里标了本节目的场次：本页只展示那几段（没有标的场次保持整场）。计数仍按场次，上面的 s.count 不变。
  const seriesRecordings = Object.fromEntries(s.entries.flatMap((entry) => {
    const found = recordingsForSeries(entry, { id, name: s.name }, ds.timelines.get(entry.id))
    return found.clips.length ? [[entry.id, found] as const] : []
  }))

  // 相关：档案检索 + 同年编年史 + 相关游戏（视频时代 games 未登记，留空即跳过）
  const gameIdByName = new Map([...ds.games.values()].map((g) => [g.name, g.id]))
  const gameRails = [...new Set(s.games)].map((name) => {
    const gid = gameIdByName.get(name)
    return gid ? { label: name, href: `/games/${gid}/` } : null
  }).filter((x): x is NonNullable<typeof x> => x !== null)

  const rails = [
    {
      title: '档案检索',
      /**
       * 搜索词必须用 `def.name`（series.yaml 里的名字，也是 entries 的 tag 字符串），
       * 不能用 `s.name`——后者是 buildSeries 换过的**展示名**。录播室的搜索是在
       * title / 来源标题 / 游戏名 / tags / seriesName 上做子串匹配，展示名在任何一条
       * 记录里都不存在：实测搜「夜话 / 聊天」命中 0 条（该节目实际 144 条），
       * 搜「户外直播」命中 2 条（实际 130 条，那 2 条只是标题里恰好有这四个字）。
       * 标签仍然用展示名，读者看到的还是页面上那个名字。
       */
      items: [{ label: `搜索「${s.name}」的全部记录`, href: `/archive/?q=${encodeURIComponent(def.name)}` }],
    },
    {
      title: '同期录播',
      // 一年内播完的节目（戏说封神、吃鸡佳缘…）首末同年，去重后只留一条，
      // 否则并排出现两个一模一样的「2019 年」
      items: [...new Set([s.firstDate.slice(0, 4), s.lastDate.slice(0, 4)])]
        .filter(Boolean)
        .map((year) => ({ label: `${year} 年`, href: `/archive/?y=${year}` })),
    },
  ]
  if (gameRails.length && !isTogetherSee) rails.push({ title: '节目里的游戏', items: gameRails })

  const longest = s.entries.reduce<(typeof s.entries)[number] | null>(
    (acc, e) => (e.duration_min && (acc === null || e.duration_min > (acc.duration_min ?? 0)) ? e : acc),
    null,
  )

  return (
    <LiveCopySeed copy={bakedCopy}>
      <main className={`ui-page-in min-h-screen overflow-x-clip ${dark ? 'bg-[#0C0E15]' : ''}`}>
        <MobileQuickNav active="series" />
        <BackToTop />
        <header className={`ui-slide-down relative z-20 site-header-container flex items-center justify-between px-page py-5 ${dark ? 'sticky top-0 border-b border-line/60 bg-[#0C0E15]/95 backdrop-blur' : ''}`}>
          <SiteNav active="series" />
          <Link prefetch={false} href="/series/" className="ui-press hidden whitespace-nowrap rounded-sm text-meta text-live lg:block">
            <SiteText id="series-detail-back" />
          </Link>
        </header>

        {/* Hero */}
        <section className="site-container px-page pb-10 pt-12 sm:pb-14 sm:pt-16">
          <SeriesKindEyebrow kind={s.category === 'video' ? 'video' : s.category === 'themed' ? 'themed' : 'live'} color={color} />
          <h1 className="measure-hero mt-4 text-h1 font-bold tracking-[-0.01em] text-ink">{s.name}</h1>
          <div className="mt-6 flex flex-wrap items-baseline gap-x-6 gap-y-2 text-meta text-muted tnum">
            <span className="text-body text-ink">{s.count} {unit}</span>
            <span>
              {s.firstDate.slice(0, 4)}.{s.firstDate.slice(5, 7)} — {s.lastDate.slice(0, 4)}.{s.lastDate.slice(5, 7)}
            </span>
            {!isTogetherSee && longest?.duration_min && <span><SiteText id="series-detail-longest" vars={{ unit, duration: formatDuration(longest.duration_min) }} /></span>}
          </div>
          <p className="measure-body mt-6 text-body text-muted"><KeepDates text={s.description} /></p>
        </section>

        {/* 代表性一句：第一期标题，原文照录 */}
        {s.firstTitle && (
          <section className="site-container px-page pb-10 sm:pb-14">
            <blockquote className="measure-body border-l-2 pl-5" style={{ borderColor: color }}>
              <p className="text-h3 font-medium leading-relaxed text-ink">
                {isTogetherSee
                  ? <SiteText id="series-detail-first-together" vars={{ title: s.firstTitle }} />
                  : <SiteText id="series-detail-first" vars={{ unit, title: s.firstTitle }} />}
              </p>
              <p className="mt-3 text-meta text-muted tnum">{s.firstDate}</p>
            </blockquote>
          </section>
        )}

        {/* 年份筛选与正倒序共享一份内存状态，横跨下面两个区块 */}
        <EntryFilterProvider anchorId="series-episodes" defaultOrder="asc">
          {/* 活跃年份：统一使用摘要条，不再绘制容易误读的迷你柱状图。 */}
          <section className="site-container px-page pb-10 sm:pb-14">
            <SeriesSectionEyebrow pageId="series-detail-years" />
            <div className="mt-4 w-full">
              <ActivityStrip perYear={s.perYear} color={color} />
              <YearChips perYear={s.perYear} color={color} unit={unit} />
            </div>
          </section>

          {/* 全部期数（档案列表，一条不省） */}
          <section id="series-episodes" className="scroll-mt-6 site-container px-page pb-16 sm:pb-24">
            <div className="border-b border-line/60 pb-3">
              <SeriesSectionEyebrow pageId="series-detail-episodes" />
              <h2 className="mt-2 text-h3 font-semibold text-ink">
                <SiteText id="series-detail-archive-count" vars={{ name: s.name, count: s.count, unit }} />
              </h2>
            </div>
            <div className="mt-3">
              {isTogetherSee && (
                <SeriesNote pageId="series-detail-together-see" className="mb-4 max-w-3xl text-meta leading-relaxed text-faint" />
              )}
              <SeriesEpisodes entries={s.entries.map(encodeArchiveEntry)} color={color} count={s.count} unit={unit} recordings={seriesRecordings} />
            </div>
          </section>
        </EntryFilterProvider>

        <RelatedRail rails={rails} />

        <SiteFooter />
      </main>
    </LiveCopySeed>
  )
}
