'use client'

import Link from 'next/link'
import { SiteText } from '@/components/SiteText'

/** 某一页在读者的浏览器里出错了：留一句话和两条路，不给白屏。 */
export default function PageError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="site-container min-h-screen px-page py-24 sm:py-32">
      <h1 className="measure-hero text-h1"><SiteText id="site-error-title" /></h1>
      <p className="measure-body mt-4 text-body text-muted"><SiteText id="site-error-body" /></p>
      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" className="px-btn" onClick={reset}><SiteText id="site-error-retry" /></button>
        <Link href="/archive/" prefetch={false} className="px-btn px-btn--quiet"><SiteText id="site-404-archive" /></Link>
      </div>
    </main>
  )
}
