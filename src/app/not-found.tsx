import Link from 'next/link'
import { SiteText } from '@/components/SiteText'
import { ENTRY_DAY_DATE_ID, ENTRY_DAY_LINK_ID, ENTRY_DAY_LINK_SCRIPT } from '@/lib/entry-day-link'

/**
 * 站内 404。
 *
 * 刻意**不引入重的客户端组件**（不放 SiteNav / SiteFooter）：没有这个文件时 Next 会把
 * 自带的默认 404 组件树序列化进每一个页面的 RSC 载荷，而换上的这一份同样是每页都要付。
 * 实测带 SiteNav 的版本在 /archive/ 上反而 +248 B——落地页做得越全，全站每页越贵。
 * 所以这里只有静态标签和两个链接；文字走 `SiteText`（页脚本来就在每页加载它，
 * 这里多出来的只是四个引用），这样后台能改。
 *
 * 「看这一天的录像」只在路径形如 `/e/YYYY-MM-DD-…/` 时出现。静态导出的 404 页拿不到请求路径，
 * 而加一个客户端组件要让全站每页的载荷都多一条引用，所以用一段内联脚本：链接先带 `hidden`
 * 随页面发出，脚本在解析到它的那一刻（首次绘制之前）填好地址和日期（写在 `data-d` 属性里，由 CSS 显示）、取消隐藏，没匹配就保持隐藏，
 * 页面与从前完全一样，没有占位再消失的跳动。逻辑见 `lib/entry-day-link.ts`。
 */
export default function NotFound() {
  return (
    <main className="ui-page-in site-container min-h-screen px-page py-24 sm:py-32">
      <p className="font-mono text-meta uppercase tracking-[0.16em] text-live tnum">404</p>
      <h1 className="measure-hero mt-3 text-h1 font-semibold"><SiteText id="site-404-title" /></h1>
      <p className="measure-body mt-4 text-body text-muted">
        <SiteText id="site-404-body" />
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        {/* 脚本会改这个元素（href / hidden / 日期文字），水合时不要拿服务端那份去比 */}
        <a
          id={ENTRY_DAY_LINK_ID}
          href="/archive/"
          hidden
          suppressHydrationWarning
          className="ui-press rounded-full border border-live/60 bg-live/5 px-5 py-2.5 text-control text-live hover:bg-live/10"
        >
          <SiteText id="site-404-day-link" vars={{ date: <span id={ENTRY_DAY_DATE_ID} suppressHydrationWarning className="after:content-[attr(data-d)]" /> }} />
        </a>
        <script dangerouslySetInnerHTML={{ __html: ENTRY_DAY_LINK_SCRIPT }} />
        <Link href="/archive/" prefetch={false} className="ui-press rounded-full border border-live/60 bg-live/5 px-5 py-2.5 text-control text-live hover:bg-live/10">
          <SiteText id="site-404-archive" />
        </Link>
        <Link href="/" prefetch={false} className="ui-press rounded-full border border-line px-5 py-2.5 text-control text-muted hover:border-muted hover:text-ink">
          <SiteText id="site-404-home" />
        </Link>
      </div>
    </main>
  )
}
