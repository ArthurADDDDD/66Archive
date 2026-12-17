import Link from 'next/link'
import { encodeArchiveEntry } from '@/lib/archive-payload'
import { GenreChips } from '@/components/GenreChips'
import { notFound, permanentRedirect } from 'next/navigation'
import { SiteNav } from '@/components/SiteNav'
import { BackToTop, MobileQuickNav } from '@/components/ScrollAffordances'
import { RelatedRail } from '@/components/RelatedRail'
import { GameSessions } from '@/components/GameSessions'
import { EntryFilterProvider, YearBars } from '@/components/EntryFilters'
import { SiteFooter } from '@/components/primitives'
import { SiteText } from '@/components/SiteText'
import { LiveCopySeed } from '@/components/LiveCopySeed'
import { fetchBakedPageCopy } from '@/lib/baked-content'
import { getPublicDataset, toTimelineEntries } from '@/lib/data'
import { pageMetadata, SITE_DESCRIPTION } from '@/lib/page-metadata'
import { proxyImageSrcSet } from '@/lib/platforms'
import { actColorForDate, allGameIds, getGameProfile } from '@/lib/narrative'
import { buildGameRails } from '@/lib/relations'
import { coverShareImage } from '@/lib/share-image'
import { recordingsForGame } from '@/lib/game-recordings'
import { gameFootageEntry } from '@/lib/game-footage'
import { sharedSourceIds } from '@/lib/source-scope'
import { gameDescription } from '@/lib/entry-description'
import { eraColors } from '@/config/site'
import { RETIRED_GAME_PAGES } from '@/lib/games'

/**
 * 游戏详情（Slice B 核心）。
 * 第一屏先问「这款游戏和女流之间发生过什么？」，数据在第二屏。
 * 注册游戏走 games 字段统计；策展游戏（CURATED_GAMES）走标题匹配——
 * 只有策展名单里的 id 允许标题匹配，禁止全库猜标题。
 */
export const dynamicParams = false

export function generateStaticParams() {
  const ds = getPublicDataset()
  // 拿掉的游戏页旧地址也要生成一页，只做跳转（见 RETIRED_GAME_PAGES）。
  return [...new Set([...allGameIds(ds), ...Object.keys(RETIRED_GAME_PAGES)])].map((id) => ({ id }))
}

/**
 * 社交卡片用的一句话。只说档案里数得出来的东西——场次与首末日期，
 * 不提时长：时长只能以「相关录像」区间加覆盖说明的形式出现（docs/game-time.md §4），
 * 社交卡片放不下那些说明，单写一个小时数会被读成游玩时长。
 */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const retiredTarget = RETIRED_GAME_PAGES[id]
  if (retiredTarget) return pageMetadata({ path: retiredTarget, title: '游戏', description: SITE_DESCRIPTION })
  const profileId = id === 'maplestory-classic' ? 'maplestory' : id
  const profile = getGameProfile(getPublicDataset(), toTimelineEntries(getPublicDataset()), profileId)
  return pageMetadata({
    // 游戏自己的封面：只有站内托管、尺寸够大的那批会被采用，其余回落到全站默认图。
    cover: await coverShareImage(profile?.cover),
    // `maplestory-classic` 会 permanentRedirect 到 `/games/maplestory/`，
    // 所以它的 canonical 要指向跳转目标，而不是自己这个会 301 的地址。
    path: `/games/${profileId}/`,
    // 站名由根 layout 的 title template 补，这里只给这一款自己的名字。
    title: profile ? `${profile.name} · 游戏收藏架` : '游戏',
    description: profile ? gameDescription(profile) : SITE_DESCRIPTION,
  })
}

export default async function GamePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (id === 'maplestory-classic') permanentRedirect('/games/maplestory/')
  if (RETIRED_GAME_PAGES[id]) permanentRedirect(RETIRED_GAME_PAGES[id])

  const ds = getPublicDataset()
  const timeline = toTimelineEntries(ds)
  const originalProfile = getGameProfile(ds, timeline, id)
  if (!originalProfile) notFound()
  const shared = sharedSourceIds(timeline)
  const entries = originalProfile.entries.map(entry => gameFootageEntry(entry, id, shared))
  const coverEntry = originalProfile.entries.find(entry => entry.cover)
  const coverWasFiltered = !originalProfile.heroHref && coverEntry
    && entries.find(entry => entry.id === coverEntry.id)?.cover !== coverEntry.cover
  const profile = {
    ...originalProfile,
    entries,
    cover: !coverWasFiltered && entries.some(entry => entry.sources.length > 0) ? originalProfile.cover : null,
  }

  const rails = buildGameRails(profile, ds)
  const yearCounts = new Map<string, { count: number; anchorDate: string }>()
  for (const e of profile.entries) {
    const y = e.date.slice(0, 4)
    const row = yearCounts.get(y)
    if (row) {
      row.count += 1
      if (e.date > row.anchorDate) row.anchorDate = e.date
    } else {
      yearCounts.set(y, { count: 1, anchorDate: e.date })
    }
  }
  const sortedYears = [...yearCounts.entries()].sort()
  const maxYearCount = Math.max(1, ...sortedYears.map(([, r]) => r.count))
  // 条形图整行就是筛选按钮，颜色仍按该年最后一场的时期色走
  const yearRows = sortedYears.map(([year, row]) => ({
    year: Number(year),
    count: row.count,
    pct: (row.count / maxYearCount) * 100,
    color: actColorForDate(row.anchorDate),
  }))

  const ctaHref = profile.curated
    ? `/archive/?q=${encodeURIComponent(profile.name)}`
    : `/archive/?g=${profile.id}`

  // 稀疏游戏（场次 <= 1）：紧凑 hero——只留下一个晚上，不硬凑 4 个指标和年份分布。
  const sparse = profile.sessions <= 1

  // 根 layout 只烤全站通用的那几句；这一页的固定文字（`game-`）在这里补上。
  const bakedCopy = await fetchBakedPageCopy([], { texts: ['game-'] })

  return (
    <LiveCopySeed copy={bakedCopy}>
    <main className="ui-page-in min-h-screen overflow-x-clip">
      <MobileQuickNav active="games" />
      <BackToTop />
      <header className="ui-slide-down relative z-20 site-header-container flex items-center justify-between px-page py-5">
        <SiteNav active="games" />
        <Link prefetch={false} href="/games/" className="ui-press hidden whitespace-nowrap rounded-sm text-meta text-live lg:block">
          <SiteText id="game-back" />
        </Link>
      </header>

      {/* 第一屏：先问发生过什么，数据在后面 */}
      <section className="relative site-container px-page pb-16 pt-14 sm:pb-24 sm:pt-20">
        {sparse ? (
          <SparseHero profile={profile} />
        ) : (
          <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_.9fr] lg:gap-16">
            <div>
              <p className="text-meta uppercase tracking-[0.16em] text-video"><SiteText id="game-eyebrow" vars={{ name: profile.name }} /></p>
              <h1 className="measure-hero mt-4 text-h1 font-semibold"><SiteText id="game-question" /></h1>
              {profile.oneLiner ? (
                <p className="measure-body mt-5 text-body text-muted">{profile.oneLiner}</p>
              ) : (
                <p className="measure-body mt-5 text-body text-muted">
                  {profile.sessions > 0
                    ? <SiteText id="game-summary-sessions" vars={{ first: profile.firstDate ?? '', last: profile.lastDate ?? '', sessions: profile.sessions }} />
                    : <SiteText id="game-summary-empty" vars={{ name: profile.name }} />}
                </p>
              )}
              <GenreChips genres={profile.genres} className="mt-5" />
              {profile.curated?.note && (
                <p className="mt-4 text-meta text-faint">ⓘ {profile.curated.note}</p>
              )}
            </div>

            <HeroMedia profile={profile} />
          </div>
        )}
      </section>

      {/* 年份分布点一下就筛下面的场次列表——两块隔着服务端渲染的内容，用 context 串 */}
      <EntryFilterProvider anchorId="game-sessions" defaultOrder="asc">
        {/* 第二屏：指标（在问题之后，而非之前）；稀疏游戏跳过 */}
        {!sparse && profile.sessions > 0 && (
          <section className="border-t border-line bg-surface/25 py-14 sm:py-20">
            <div className="site-container px-page">
              <p className="text-meta uppercase tracking-[0.16em] text-faint"><SiteText id="game-together-title" /></p>
              <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
                <Stat value={profile.footageLabel} label={<SiteText id="game-stat-footage" />} />
                <Stat value={profile.sessions.toLocaleString()} label={<SiteText id="game-stat-sessions" />} />
                <Stat value={profile.firstDate ?? '—'} label={<SiteText id="game-stat-first" />} />
                <Stat value={profile.lastDate ?? '—'} label={<SiteText id="game-stat-last" />} />
              </dl>
              <p className="measure-body mt-4 text-meta text-faint"><SiteText id="game-time-hint" /></p>
              <div className="mt-10 max-w-xl">
                <p className="text-meta uppercase tracking-[0.16em] text-faint"><SiteText id="game-years-title" /></p>
                <YearBars rows={yearRows} />
              </div>
            </div>
          </section>
        )}

        {/* 这些晚上：整行就地展开播放预览，底部 CTA 才负责前往编年史 */}
        {profile.entries.length > 0 && (
          <section id="game-sessions" className="scroll-mt-6 border-t border-line py-14 sm:py-20">
            <div className="site-container px-page">
              <GameSessions entries={profile.entries.map(encodeArchiveEntry)} game={{ id: profile.id, name: profile.name }}
                recordings={Object.fromEntries(profile.entries.map(entry => [entry.id, recordingsForGame(entry, profile, ds.timelines.get(entry.id))]))} color={eraColors.video} />
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href={ctaHref}
                  prefetch={false}
                  className="ui-press group inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-control font-medium text-on-light hover:shadow-[0_16px_50px_rgba(230,228,239,0.12)]"
                >
                  <SiteText id="game-chronicle-cta" />
                  <span className="font-mono text-meta transition-transform group-hover:translate-x-1">→</span>
                </Link>
                {/* 场次列表降序，最后一条就是最早的一场；只有一场时没有「第一」可言 */}
                {profile.entries.length > 1 && (
                  <Link
                    href={`/e/${profile.entries[profile.entries.length - 1].id}/`}
                    prefetch={false}
                    className="ui-press inline-flex min-h-10 items-center rounded-full border border-line px-5 text-control text-muted hover:border-muted hover:text-ink"
                  >
                    <SiteText id="game-first-session" />
                  </Link>
                )}
              </div>
            </div>
          </section>
        )}
      </EntryFilterProvider>

      <RelatedRail rails={rails} />

      <SiteFooter />
    </main>
    </LiveCopySeed>
  )
}

/** 本地 hero 保留原图：高 DPR 需要 840–960px，现有派生图最大 720px，不能为省流量降清晰度。 */
/** 游戏页首屏封面：site-container（最宽 87.5rem）里 lg:grid-cols-[1.1fr_.9fr] 的右列。 */
const HERO_WIDTHS = [480, 960] as const
const HERO_SIZES = '(min-width: 1024px) 42vw, 92vw'

function HeroMedia({ profile }: { profile: NonNullable<ReturnType<typeof getGameProfile>> }) {
  const media = (
    <>
      {profile.cover ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={profile.cover}
          data-cover-original="full-size"
          /*
           * 753 个游戏页的 LCP 元素。它在 lg:grid-cols-[1.1fr_.9fr] 的右列里，
           * 1440 屏上约 585 CSS px，此前固定请求 w=900：DPR 1 下多了一半像素，
           * DPR 2 下反而不够。两档各自对上，并按 LCP 元素该有的优先级请求
           * （eager 只保证「不延后发」，浏览器给图片的默认优先级仍是 low）。
           */
          srcSet={proxyImageSrcSet(profile.cover, HERO_WIDTHS) ?? undefined}
          sizes={HERO_SIZES}
          alt={profile.heroCoverAlt ?? `${profile.name} 封面`}
          fetchPriority="high"
          decoding="async"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.02]"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-video/15 via-raised to-live/10 p-8">
          <span className="text-center text-h2 font-bold text-ink/85">{profile.name}</span>
        </div>
      )}
      <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-base/55 via-transparent to-transparent" />
      {profile.entries.length > 0 && (
        <span className="absolute bottom-3 left-3 hidden rounded-sm bg-base/70 px-2 py-1 text-meta text-ink/90 tnum backdrop-blur-sm sm:inline-flex">
          {profile.sessions} 场 · 相关录像 {profile.footageLabel}
        </span>
      )}
      {profile.heroLinkLabel && (
        <span className="absolute bottom-3 right-3 rounded-sm bg-base/70 px-2 py-1 text-meta text-live backdrop-blur-sm">
          <span className="sm:hidden"><SiteText id="game-clip-link" /> ↗</span>
          <span className="hidden sm:inline">{profile.heroLinkLabel} ↗</span>
        </span>
      )}
    </>
  )

  const className = 'group relative block aspect-video overflow-hidden rounded-xl border border-line/80 bg-surface/40'
  return profile.heroHref ? (
    <a
      href={profile.heroHref}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={profile.heroLinkLabel ?? `观看${profile.name}相关视频`}
      className={`${className} ui-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-live`}
    >
      {media}
    </a>
  ) : (
    <div className={className}>{media}</div>
  )
}

function Stat({ value, label }: { value: string; label: React.ReactNode }) {
  return (
    <div>
      <dt className="font-mono text-h3 font-bold text-ink tnum">{value}</dt>
      <dd className="mt-1 text-meta uppercase tracking-[0.16em] text-faint">{label}</dd>
    </div>
  )
}

/** 稀疏游戏首屏封面：`max-w-[26.25rem]` = 420 px 上限，手机上接近整宽。 */
const SPARSE_HERO_WIDTHS = [480, 840] as const
const SPARSE_HERO_SIZES = '(min-width: 640px) 420px, 92vw'

/** 稀疏游戏（场次 <= 1）：紧凑 hero——游戏名 / 日期 / 「只留下一个晚上」/ 封面 / 一场的完整信息。 */
function SparseHero({ profile }: { profile: NonNullable<ReturnType<typeof getGameProfile>> }) {
  const hasEntry = profile.sessions > 0
  return (
    <div className="measure-hero">
      <p className="text-meta uppercase tracking-[0.16em] text-video"><SiteText id="game-eyebrow" vars={{ name: profile.name }} /></p>
      <h1 className="mt-3 text-h1 font-semibold text-ink">{profile.name}</h1>
      <p className="mt-3 text-body text-muted">
        {hasEntry
          ? <SiteText id="game-single-summary-date" vars={{ date: profile.firstDate ?? '' }} />
          : <SiteText id="game-summary-empty" vars={{ name: profile.name }} />}
      </p>
      <GenreChips genres={profile.genres} className="mt-4" />

      <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-start">
        {profile.cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={profile.cover}
            data-cover-original="full-size"
            /*
             * 稀疏游戏页（323 个）的首屏封面：框最宽 26.25rem = 420 px，
             * 却和主 hero 共用同一个 w=900 的 URL。实测 w=900 34,839 B、w=480 16,157 B。
             * 它同样是这些页面的 LCP 元素，所以一并提优先级。
             */
            srcSet={proxyImageSrcSet(profile.cover, SPARSE_HERO_WIDTHS) ?? undefined}
            sizes={SPARSE_HERO_SIZES}
            alt={`${profile.name} 封面`}
            fetchPriority="high"
            decoding="async"
            referrerPolicy="no-referrer"
            className="aspect-video w-full max-w-[26.25rem] rounded-xl border border-line/80 bg-raised object-cover"
          />
        ) : (
          <div className="flex aspect-video w-full max-w-[26.25rem] items-center justify-center rounded-xl border border-line/80 bg-raised p-8">
            <span className="text-center text-h3 font-bold text-ink/85">{profile.name}</span>
          </div>
        )}
        {hasEntry && (
          <dl className="space-y-1.5 text-meta text-faint tnum">
            <div>
              <dt className="inline text-faint">场次 · </dt>
              <dd className="inline text-ink">{profile.sessions} 场</dd>
            </div>
            <div>
              <dt className="inline text-faint">相关录像 · </dt>
              <dd className="inline text-ink">{profile.footageLabel}</dd>
            </div>
            <div>
              <dt className="inline text-faint">日期 · </dt>
              <dd className="inline text-ink">{profile.firstDate}</dd>
            </div>
            <p className="pt-1 text-faint"><SiteText id="game-single-note" /></p>
          </dl>
        )}
      </div>

      {profile.curated?.note && (
        <p className="mt-4 text-meta text-faint">ⓘ {profile.curated.note}</p>
      )}
    </div>
  )
}
