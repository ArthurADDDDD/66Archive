import { LiveCopySeed } from '@/components/LiveCopySeed'
import { SiteText } from '@/components/SiteText'
import type { Metadata } from 'next'
import { beijingToday } from '@/lib/beijing-date'
import { pageMetadata, SITE_DESCRIPTION } from '@/lib/page-metadata'
import Link from 'next/link'
import { SiteNav } from '@/components/SiteNav'
import { BackToTop, MobileQuickNav } from '@/components/ScrollAffordances'
import { HomeHero } from '@/components/HomeHero'
import { BACK_SCRIPT } from '@/lib/walk-progress'
import { ResumeStrip } from '@/components/Trail'
import { HomeSectionRail, type HomeSectionRailItem } from '@/components/HomeSectionRail'
import { TimelineProgress } from '@/components/TimelineProgress'
import { HomeTv } from '@/components/HomeTv'
import { HighlightStrip } from '@/components/HighlightStrip'
import { LiveNarrativeSeed } from '@/components/LiveNarrativeSeed'
import { fetchBakedContent, fetchBakedHomeNarrative, pickTexts } from '@/lib/baked-content'
import { HomeStats } from '@/components/HomeStats'
import { GameCard } from '@/components/GameCard'
import type { GameCardData } from '@/lib/games'
import { RandomMemory, type MemoryCandidate } from '@/components/RandomMemory'
import { TodayInHistoryCard } from '@/components/TodayInHistoryCard'
import { todayHistoryWindow } from '@/lib/today-history'
import { SiteFooter } from '@/components/primitives'
import { homeTripStops, homeWalkStops } from '@/lib/home-walk'
import { LiveRooms, LiveSectionGate, LiveSectionHeading } from '@/components/LiveSection'
import { getPublicDataset, toTimelineEntries } from '@/lib/data'
import { allGameIds, getGameProfile, resolveHomepage, resolveStoryActs, type ResolvedBeat } from '@/lib/narrative'
import { CHRONICLE_ERAS, eraOfYear } from '@/lib/chronicle-eras'
import { eraTone } from '@/config/site'

/** 首页不覆盖标题（保持站名本身），只补 canonical 与社交卡片。 */
export const metadata: Metadata = pageMetadata({
  path: '/',
  description: SITE_DESCRIPTION,
  shareId: 'home',
})

/**
 * 首页 = 三幕 + 幕间 + 高光 + 记忆（随机一晚 / 历史上的今天）+ 游戏预告 + 四个房间入口。
 * 第一屏只有人，没有数字（数字在第二屏「这一切加起来」）；
 * 一切计数来自 resolveHomepage 的构建期派生，文案不硬编码数字。
 * 「历史上的今天」以构建日期为准（静态站约束），同月同日、一年一条。
 */
export default async function HomePage() {
  // 根 layout 只烤 {site, nav}（见 baked-content.ts 的 fetchBakedNavShell）。
  // 这一页真的会渲染后台文案，所以在这里把它需要的那份补回来。
  // 页面文字只带首页用得到的那几组（全站通用的 `site-` 由 pickTexts 自己带上）。
  const { copy: bakedFullCopy, editorial: bakedEditorial } = await fetchBakedContent()
  const bakedCopy = bakedFullCopy ? { ...bakedFullCopy, texts: pickTexts(bakedFullCopy, ['home-', 'trail-', 'form-', 'gallery-mosaic-kind']) } : null

  // 首页渲染的是三幕与高光，不碰编年史那份 storyActs——所以只烤这一半。
  // 其余页面由根 layout 烤入的站点文案与板块编排即可，详见 lib/baked-content.ts。
  const bakedNarrative = await fetchBakedHomeNarrative()
  const ds = getPublicDataset()
  const timeline = toTimelineEntries(ds)
  const data = resolveHomepage(ds, timeline)

  // 随机记忆池：有封面 / 有游戏 / 有栏目 的条目才配进入（宁缺毋滥）。
  // 全时间线等距抽样——不偏向任何时期，构建期确定，无随机数。
  //
  // 抽 60 条而不是 400：这个池整份要序列化进首页的 RSC 载荷，而卡片一次只显示一条。
  // 实测 400 条占首页 flight 的 23.5%（27,042 / 114,871 字符），其中 380 条在渲染出来的
  // DOM 里一次都没出现过；收到 60 条后首页 HTML 少 7,130 B、`index.txt` 少 6,880 B（brotli）。
  // 代价是「随便回到一个晚上」的不同结果从 400 种降到 60 种——按钮可以反复点，
  // 60 种对一个随机入口足够，为剩下 340 种付这份带宽不划算。
  // 文案里的总数由下面的 `total` 单独给，仍然是全部符合条件的条目数。
  const meaningful = timeline.filter((e) => e.cover || e.games.length > 0 || e.seriesName)
  const step = Math.max(1, Math.ceil(meaningful.length / 60))
  const memoryPool: MemoryCandidate[] = meaningful
    .filter((_, i) => i % step === 0)
    .map((e) => ({ id: e.id, date: e.date, title: e.title }))

  // 历史上的今天：同月同日、一年一条。「今天」按北京时间算（见 beijing-date.ts），
  // 并且从构建那天起往后备一周，浏览器按访问当天挑（见 today-history.ts）。
  const today = beijingToday()
  const todayByDate = todayHistoryWindow(timeline)

  // 游戏预告：有场次的游戏按场次取前 8。
  // 不按时长排：多游戏直播大量未拆分之前，按时长排出来的只是「已知录像」的名次（docs/game-time.md §4）。
  const gamePreview: GameCardData[] = allGameIds(ds)
    .map((id) => getGameProfile(ds, timeline, id))
    .filter((p): p is NonNullable<typeof p> => p !== null && p.sessions > 0)
    .sort((a, b) => b.sessions - a.sessions || b.timeView.associatedMinutes - a.timeView.associatedMinutes)
    .slice(0, 8)
    .map((p) => ({
      id: p.id,
      name: p.name,
      cover: p.cover,
      sessions: p.sessions,
      footageLabel: p.footageLabel,
      firstDate: p.firstDate,
      lastDate: p.lastDate,
      curated: Boolean(p.curated),
    }))

  // 首屏那条路：一路遇到的是大事件里具体的几件事，不带任何场次与总数。
  const acts = resolveStoryActs(ds, timeline)
  const eraColor = (beat: Pick<ResolvedBeat, 'date' | 'storyYear'>) => {
    const year = beat.storyYear ?? Number(beat.date.slice(0, 4))
    return CHRONICLE_ERAS.find((era) => era.id === eraOfYear(year))!.color
  }
  const walkStops = homeWalkStops(acts, eraColor)
  const tripStops = homeTripStops(acts, eraColor)

  const homeSections: HomeSectionRailItem[] = [
    { id: 'home-top', label: '首页', meta: 'START', color: 'rgb(var(--c-ink))' },
    { id: 'home-highlights', label: '一些记得住的时刻', meta: 'LIVE MEMES', color: eraTone.live },
    { id: 'home-memory', label: '回到过去，只需要一晚', meta: 'MEMORY', color: 'var(--tone-violet)' },
    ...(gamePreview.length > 0 ? [{ id: 'home-games', label: '陪得最久的几款', meta: 'GAMES', color: eraTone.video }] : []),
    { id: 'home-rooms', label: '四个房间', meta: 'ROOMS', color: eraTone.douyin },
    { id: 'home-stats', label: '三段日子', meta: 'ERAS', color: eraTone.today },
  ]

  return (
    <LiveCopySeed copy={bakedCopy} editorial={bakedEditorial}>
      <LiveNarrativeSeed narrative={bakedNarrative}>
        <HomeSectionRail sections={homeSections} />
        <main className="ui-page-in flex min-h-screen flex-col overflow-x-clip">
        <MobileQuickNav active="home" />
        <BackToTop />
        <TimelineProgress />

        <div className="home-sky relative flex flex-col lg:min-h-[max(100svh,36rem)]">
          <header className="home-head ui-slide-down relative z-20 site-header-container flex items-center justify-between px-page py-5">
            <SiteNav active="home" />
            <div className="relative hidden lg:block">
              {/* 回来的人会看到「接着上次」；第一次来的人什么都不会看到，首屏保持干净。 */}
              <ResumeStrip beside />
              <Link
                href="/archive/"
                prefetch={false}
                className="ui-press tap-area relative block whitespace-nowrap rounded-sm text-meta tnum text-live"
              >
                <SiteText id="home-search-link" />
              </Link>
            </div>
          </header>

          {/* 第一屏：人物，不是数据。PC 端连同导航占满一整个视口，不提前露出 ACT I。 */}
          <script dangerouslySetInnerHTML={{ __html: BACK_SCRIPT }} />
          <HomeHero historyYears={data.totals.years} stops={walkStops} trip={tripStops} />
        </div>

        {/* 第二屏：老电视，放《这么多个日夜》 */}
        <HomeTv />

        {/* 高光：一些记得住的时刻（用户后续会给新的事件列表替换） */}
        <HighlightStrip beats={data.highlights} emphasisVars={data.emphasisVars} memeMontages={data.memeMontages} />

        {/* 记忆：随机一晚 + 历史上的今天 */}
        <LiveSectionGate sectionId="home-memory">
        <section id="home-memory" className="slab-top scroll-mt-4 bg-surface/50">
          <div className="home-content-container px-page py-14 sm:py-[clamp(4.5rem,8vw,8rem)]">
            <LiveSectionHeading sectionId="home-memory" />
            <div className="memory-cards mt-8 grid gap-5 lg:grid-cols-2">
              <RandomMemory pool={memoryPool} total={meaningful.length} />
              <TodayInHistoryCard byDate={todayByDate} buildDate={`${today.year}-${today.md}`} />
            </div>
          </div>
        </section>

        </LiveSectionGate>

        {/* 游戏预告 */}
        {gamePreview.length > 0 && (
          <LiveSectionGate sectionId="home-games">
          <section id="home-games" className="slab-top scroll-mt-4">
            <div className="home-content-container px-page py-14 sm:py-[clamp(4.5rem,8vw,8rem)]">
              <LiveSectionHeading sectionId="home-games" eyebrowColor={eraTone.video} />
              <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-8 lg:grid-cols-4">
                {gamePreview.map((p) => (
                  <GameCard key={p.id} profile={p} />
                ))}
              </div>
              <Link prefetch={false} href="/games/" className="ui-press mt-6 inline-flex min-h-11 items-center rounded-sm text-control text-live underline decoration-live/40 underline-offset-4 hover:decoration-live">
                <SiteText id="home-games-all" />
              </Link>
            </div>
          </section>
          </LiveSectionGate>
        )}

        {/* 四个房间 */}
        <LiveSectionGate sectionId="home-rooms">
        <section id="home-rooms" className="slab-top scroll-mt-4">
          <div className="home-content-container px-page py-14 sm:py-[clamp(4.5rem,8vw,8rem)]">
            <LiveSectionHeading sectionId="home-rooms" />
            <LiveRooms />
          </div>
        </section>
        </LiveSectionGate>

        <HomeStats data={data} />

        <div className="mt-auto w-full">
          <SiteFooter />
        </div>
        </main>
      </LiveNarrativeSeed>
    </LiveCopySeed>
  )
}

/** 四个房间的入口瓦片 */
