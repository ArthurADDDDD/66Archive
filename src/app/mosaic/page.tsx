import type { Metadata } from 'next'
import { streamerName } from '@/config/site'
import { pageMetadata } from '@/lib/page-metadata'
import { SiteNav } from '@/components/SiteNav'
import { SiteFooter } from '@/components/primitives'
import { MosaicStage } from '@/components/mosaic/MosaicStage'

const TITLE = `${streamerName} 照片拼贴`

/** 不进 sitemap、导航与首页；也不让搜索引擎收录。 */
export const metadata: Metadata = {
  ...pageMetadata({ path: '/mosaic/', title: TITLE, description: TITLE }),
  robots: { index: false, follow: false },
}

export default function MosaicPage() {
  return (
    <main className="ui-page-in min-h-screen overflow-x-clip">
      <header className="ui-slide-down relative z-20 site-header-container flex items-center justify-between px-page py-5">
        <SiteNav active="home" />
      </header>
      {/* 与全站同一条左右安全线：字形左右端、预览卡都夹在 px-page 以内 */}
      <section className="site-container-wide px-page pb-10">
        <MosaicStage label={TITLE} />
      </section>
      <SiteFooter />
    </main>
  )
}
