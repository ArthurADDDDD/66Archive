import { fetchBakedPageCopy } from '@/lib/baked-content'
import { LiveCopySeed } from '@/components/LiveCopySeed'
import { SiteText, SiteTextParagraphs } from '@/components/SiteText'
import type { Metadata } from 'next'
import { pageMetadata } from '@/lib/page-metadata'
import Link from 'next/link'
import { SiteNav } from '@/components/SiteNav'
import { BackToTop, MobileQuickNav } from '@/components/ScrollAffordances'
import { SiteFooter } from '@/components/primitives'
import { LivePageHeading } from '@/components/LiveSection'
import { GalleryLiveBoard } from '@/components/GalleryLiveBoard'
import { GalleryFeatureVideo } from '@/components/GalleryFeatureVideo'
import { getGalleryCollections } from '@/lib/gallery-photos-manifest'
import { getLiveWallSummary } from '@/lib/gallery-live-wall'
import { galleryAllPhotosUrl } from '@/lib/gallery-all-data'
import { withDayEntries } from '@/lib/gallery-day-entries'
import { palette } from '@/config/site'

/** 标题、简介、canonical 与社交卡片都由 `pageMetadata()` 一次给齐（见该文件注释）。 */
export const metadata: Metadata = pageMetadata({
  path: '/gallery/',
  title: '纪念画廊',
  description: '从屏风时代到现在，直播间里那些值得纪念的画面。',
  shareId: 'gallery',
})

/** 画廊：精选节点与全量年份底片架共用一套发布版浏览体验。 */
export default async function GalleryPage() {
  // 根 layout 只烤 {site, nav}（见 baked-content.ts 的 fetchBakedNavShell）。
  // 这一页真的会渲染后台文案，所以在这里把它需要的那份补回来。
  const bakedCopy = await fetchBakedPageCopy(['gallery'], { texts: ['gallery-'] })

  const collections = getGalleryCollections()
  const liveWall = getLiveWallSummary()
  const years = [...new Set(collections.all.map((p) => p.year).filter((y): y is string => y !== null))].sort()

  return (
    <LiveCopySeed copy={bakedCopy}>
      <main className="ui-page-in min-h-screen overflow-x-clip">
        <MobileQuickNav active="gallery" />
        <BackToTop />
        <header className="ui-slide-down relative z-20 site-header-container flex items-center justify-between px-page py-5">
          <SiteNav active="gallery" />
          <Link prefetch={false} href="/chronicle/" className="ui-press hidden whitespace-nowrap rounded-sm text-meta text-live lg:block">
            <SiteText id="gallery-chronicle-link" />
          </Link>
        </header>

        <section className="relative site-container-wide px-page pb-10 pt-10 sm:pt-16">
          <div className="pointer-events-none absolute -right-20 -top-24 h-[220px] w-[220px] rounded-full bg-today/10 blur-[60px] sm:h-[380px] sm:w-[380px] sm:blur-[110px]" />
          <div className="relative measure-body">
            <LivePageHeading pageId="gallery" eyebrowColor={palette.today} className="ui-reveal" />
            {collections.all.length > 0 && (
              <p className="ui-reveal mt-6 text-body text-muted tnum">
                <SiteText
                  id="gallery-summary"
                  vars={{ featured: collections.featured.length, all: collections.all.length, live: liveWall?.count ?? 0, from: years[0], to: years[years.length - 1] }}
                />
              </p>
            )}
            {/* 底部那份「还在找这些」的征集说明很详细，但要翻完两三百张图才看得到——
                这页流量最大的地方是这里，先给一句短的，愿意细看的人再去底部。 */}
            <p className="ui-reveal mt-3 text-control text-faint">
              <Link
                prefetch={false}
                href="/contact/?intent=photo"
                className="ui-press rounded-sm text-live underline decoration-live/40 underline-offset-4 hover:text-ink"
              >
                <SiteText id="gallery-submit-teaser" />
              </Link>
            </p>
          </div>
        </section>

        <GalleryFeatureVideo />

        {collections.all.length > 0 && (
          <section className="site-container-wide px-page pb-20">
            <GalleryLiveBoard
              featuredPhotos={withDayEntries(collections.featured)}
              allSource={{ url: galleryAllPhotosUrl(), count: collections.all.length }}
              liveWall={liveWall}
            />
          </section>
        )}

        {/* 征集：素材没收齐这件事本身要说清楚，不能因为上面有图了就藏起来。 */}
        <section className="site-container px-page pb-24 sm:pb-32">
          <div className="measure-body border-t border-line/70 pt-10">
            <h2 className="text-h3 font-semibold text-ink"><SiteText id="gallery-wanted-title" /></h2>
            <div className="mt-5 space-y-4 text-body leading-relaxed text-muted">
              <SiteTextParagraphs id="gallery-wanted-body" />
            </div>
            <p className="mt-6 border-l-2 border-today/70 py-1 pl-5 text-body font-medium text-ink">
              <SiteText id="gallery-wanted-note" />
            </p>
            <Link prefetch={false} href="/contact/?intent=photo" className="ui-press tap-area relative mt-6 inline-block rounded-sm text-body font-medium text-today underline decoration-today/50 underline-offset-8 hover:text-ink">
              <SiteText id="gallery-wanted-cta" />
            </Link>
          </div>
        </section>

        <SiteFooter />
      </main>
    </LiveCopySeed>
  )
}
