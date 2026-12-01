import type { Metadata, Viewport } from 'next'
import { siteName, themeColor } from '@/config/site'
import { getGameTimelines } from '@/lib/data'
import localFont from 'next/font/local'
import './fonts/fallback-metrics.css'
import './globals.css'
import { LiveContentProvider, LiveDocumentMeta } from '@/components/LiveContentProvider'
import { BgmPlayer } from '@/components/BgmPlayer'
import { LiveStatusIndicator } from '@/components/LiveStatusIndicator'
import { LiveAlertHost } from '@/components/LiveAlertHost'
import { UpdateNotice } from '@/components/UpdateNotice'
import { SiteAnalytics } from '@/components/SiteAnalytics'
import { RouteIntentPrefetch } from '@/components/RouteIntentPrefetch'
import { fetchBakedNavShell } from '@/lib/baked-content'
import { CONTENT_PATHS, EDITORIAL_ROUTES, NARRATIVE_ROUTES } from '@/lib/live-content'
import { siteOrigin, siteUrl } from '@/lib/site-url'
import { CURRENT_HOME_OG_IMAGE, CURRENT_SITE_DESCRIPTION, SITE_DESCRIPTION, SITE_NAME } from '@/lib/page-metadata'
import { IMAGE_PROXY_ORIGIN } from '@/lib/platforms'

/**
 * 两套字体都随仓库自带（`src/app/fonts/`，OFL 许可证在同目录），构建时不再联网。
 *
 * 之前用 `next/font/google` 在构建时实时拉取，偶发 `Cannot read properties of null`：
 * 加载器从 Google 返回的 CSS 里取到的字体地址认不出扩展名，就直接抛错，整次构建失败，
 * 和改动内容无关。
 *
 * 文件就是 Google Fonts 对 `latin` 子集下发的那几份 woff2，字节未改，所以渲染不变。
 * 原先 Google 的 CSS 还会带上 latin-ext / vietnamese / cyrillic 等子集的 @font-face，
 * 但那些从不预载、只在页面出现对应字符时才下载；站内内容没有这些字符，这里只留 latin。
 * 以后真出现了，那些字符会逐字回退到 tailwind 里声明的后续字体。
 *
 * 两处 unicode-range 都照抄 Google 下发的 latin 子集，保持原来「哪些字符归这套字体」的划分。
 * 字体加载器只接受字面量参数，所以两处各写一遍，改时要一起改。
 *
 * Archivo 的 latin 文件是可变字体（wght 100–900，宽度轴已固定在 100%）。
 * 原先声明 400/500/600/700/800 五档，Google 给的是同一个文件；这里写成 400–800 的
 * 字重区间，整数百位的字重渲染结果相同：低于 400 取 400，`font-black`（900）取 800。
 */
const archivo = localFont({
  src: './fonts/archivo-latin-wght.woff2',
  weight: '400 800',
  style: 'normal',
  variable: '--font-display',
  display: 'swap',
  // 度量回退字面见 fonts/fallback-metrics.css（数值沿用原 Google 版，不让 Next 按子集文件重算）。
  adjustFontFallback: false,
  fallback: ['Archivo Fallback'],
  declarations: [
    { prop: 'font-stretch', value: '100%' },
    { prop: 'unicode-range', value: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD' },
  ],
})

/**
 * 只留 400 / 600。
 *
 * 每多声明一档字重就多预载一个 woff2，而这几个文件是 `<link rel=preload>` 里
 * 优先级最高的一批、且已经是压缩格式（不会再被 brotli 压掉）。实测三档合计
 * 30,232 B，在 `/archive/` 这种页面上是整页 HTML（8,775 B br）的 3.4 倍。
 *
 * 500 这一档全站只有一个用法（`GalleryBoard.tsx` 里 10px 的日期标签的
 * `font-mono ... font-medium`），少它一档，CSS 字体匹配会退到 400——
 * 10px 的等宽数字上这一步几乎看不出来，省下 10,060 B。
 *
 * **600 不能删**：站内 `font-mono` 绝大多数配的是 `font-bold`（700），
 * 而这里没有 700 的字面，CSS Fonts 4 的匹配会向下取最接近的 600。
 * 删掉 600，那些数字会一路退到 400，是肉眼可见的变化。
 */
const ibmPlexMono = localFont({
  src: [
    { path: './fonts/ibm-plex-mono-latin-400.woff2', weight: '400', style: 'normal' },
    { path: './fonts/ibm-plex-mono-latin-600.woff2', weight: '600', style: 'normal' },
  ],
  variable: '--font-mono',
  display: 'swap',
  adjustFontFallback: false,
  fallback: ['IBM Plex Mono Fallback'],
  declarations: [{ prop: 'unicode-range', value: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD' }],
})

/**
 * 这里刻意保持静态，**不要**改成 `generateMetadata` 去读烤入的后台值。
 *
 * 实测：给根 layout 加 `generateMetadata` 会让 `/e/[id]`（两千多个页面）在预渲染时
 * 非确定性地失败——每次报错的页面都不一样，且只有这条高页数路由中招。
 * 换回静态 `metadata` 后构建稳定。
 *
 * 放弃它的代价很小：后台的站点标题与基线这里完全一致，简介也只是略短，
 * 为一个几乎相同的字符串去换一条 2695 页路由的构建失败，不划算。
 * 页面正文的烤入不受影响——那条路径走的是 `LiveContentProvider` 的初始值。
 */
export const metadata: Metadata = {
  /**
   * 让各页 `alternates.canonical` 能写成相对路径（`'/archive/'`），由 Next 解析成绝对地址。
   *
   * **这里刻意不写 `alternates`。** Next 的 metadata 是父到子浅合并，根 layout 写下
   * `canonical: '/'` 会被每一个没有显式覆盖的页面继承——`/archive/`、`/chronicle/`、
   * 两千多个 `/e/[id]/` 会全部 canonical 到首页，等于告诉搜索引擎「这些页面都是首页的副本」。
   * canonical 只能各页自己声明。
   */
  metadataBase: new URL(siteOrigin()),
  /**
   * `template` 让子页只写短名（「录播室」）就能得到「录播室 · 站名」。
   * 站名取发布时冻结的后台站名（`site-name-build.ts`），不是写死的。
   * `/e/[id]` 的标题自带日期与场次名，也走同一条 template，不要再自己拼站名。
   */
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  icons: {
    icon: '/images/avatars/v1_2015.jpg',
    apple: '/icons/site-apple-touch-icon.png',
  },
  /**
   * 浏览器开播通知需要它：iPhone / iPad 只有「添加到主屏幕」后从图标打开，才能接收网页通知。
   * 这里只声明名称、图标和独立窗口显示，不带任何离线缓存（service worker 没有 fetch 处理）。
   */
  manifest: '/manifest.json',
  appleWebApp: { capable: true, title: siteName, statusBarStyle: 'black-translucent' },
  /**
   * 站点级社交卡片兜底。各页用 `pageMetadata()` 覆盖成自己的标题与简介；
   * 没覆盖到的路由（404 等）至少也有图有字，不会渲染成一条裸链。
   */
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    locale: 'zh_CN',
    url: siteUrl('/'),
    title: SITE_NAME,
    description: CURRENT_SITE_DESCRIPTION,
    images: [{ url: CURRENT_HOME_OG_IMAGE, width: 1200, height: 630, alt: SITE_NAME }],
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_NAME,
    description: CURRENT_SITE_DESCRIPTION,
    images: [CURRENT_HOME_OG_IMAGE],
  },
}

/**
 * 首屏预取脚本。
 *
 * 覆盖文案的请求原本排在 React 水合之后（`LiveContentProvider` 的 effect 里），
 * 于是页面先画一遍构建期烤入的旧值，等 JS 跑完才纠正——这就是「刷新时短暂回滚」。
 * 实测线上首页：水合结束 ~400ms，三份内容到齐 ~590ms。
 *
 * 这些 URL 只由当前路由决定，不依赖任何页面状态，所以没有理由等 JS。放进 `<head>`
 * 用 `beforeInteractive` 发出去，请求就和 JS 下载并行，覆盖能赶在首帧附近落地。
 *
 * 脚本刻意写得极小且全程 try/catch + `.catch`：
 * - 它跑在框架之前，出错没有任何人接得住，必须自己兜住；
 * - 每个 promise 都自带 `.catch`，否则预取失败会变成 unhandled rejection
 *   （消费方要等到水合后才来 await，中间这段时间没人挂 handler）。
 *
 * 消费方在 `lib/live-content.ts` 的 `bootedJson`：拿不到就照常走原来的请求加重试，
 * 所以脚本没跑、被 CSP 拦掉、或者浏览器太老，行为都和从前一致。
 */
/**
 * 预取哪几份，和 `LiveContentProvider` 实际会拉哪几份，**必须是同一条界线**。
 * 所以这里不重写一遍判断，而是把 `live-content.ts` 里那两份路由清单原样内联进去：
 * 脚本在浏览器里跑，`location.pathname` 现成可读，判断只剩「在不在这张表里」。
 *
 * 两边错配的后果是静默的——脚本预取了客户端不认（白费一个请求），或者客户端要而
 * 脚本没预取（退回水合后再发，也就是这段脚本本来要消掉的那段延迟）。都不报错，
 * 所以宁可共用数据也不要各写各的 if。
 */
const CONTENT_BOOT_SCRIPT = `(function(){try{var o=${JSON.stringify(
  (process.env.NEXT_PUBLIC_CONTENT_ORIGIN ?? '').replace(/\/$/, ''),
)},P=${JSON.stringify(CONTENT_PATHS)},N=${JSON.stringify(NARRATIVE_ROUTES)},E=${JSON.stringify(
  EDITORIAL_ROUTES,
)},x=location.pathname,q=x.charAt(x.length-1)==='/'?x:x+'/',p=[P.siteCopy];if(N.indexOf(q)>=0)p.push(P.narrative);if(E.indexOf(q)>=0)p.push(P.editorial);var b={};for(var i=0;i<p.length;i++){(function(u){b[u]=fetch(o+u,{cache:'no-store'}).then(function(r){return r.ok?r.json():null}).catch(function(){return null})})(p[i])}window.__i6i6ContentBoot=b}catch(e){}})()`

/** 手机浏览器的地址栏跟着页面走——否则暗色页面顶上会顶着一条亮色浏览器 chrome。 */
export const viewport: Viewport = {
  themeColor: themeColor,
  colorScheme: 'dark',
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const baked = await fetchBakedNavShell()
  return (
    <html lang="zh-CN" className={`${archivo.variable} ${ibmPlexMono.variable}`}>
      <head>
        {/*
          全站的远程封面现在只有一个来源（见 lib/image-proxy-policy.ts），
          3,488 个导出页里有 3,158 个至少加载一张。但第一张图要等 DNS + TCP + TLS
          走完才开始传——实测这段握手约 210–230ms，而条目页和游戏页的封面正是
          那些页面的 LCP 元素。preconnect 让握手和 CSS / JS 的下载并行。

          **不能带 crossorigin**：站内都是普通 `<img src>`（no-CORS 请求），
          带上 crossorigin 会预热到另一个连接池条目，图片照样得自己再握一次手。
        */}
        <link rel="preconnect" href={IMAGE_PROXY_ORIGIN} />
        {/* 更新记录的订阅源，只此一处：阅读器与浏览器靠它在任意页面发现订阅地址。 */}
        <link rel="alternate" type="application/atom+xml" href="/updates/feed.xml" />
      </head>
      <body className="font-sans">
        {process.env.ARCHIVE_TIMELINE_PREVIEW && <aside className="border-b border-live/30 bg-live/10 px-page py-2 text-center text-meta text-live">本地预览 · {getGameTimelines().length} 场已审阅时间轴 · 尚未发布</aside>}
        {/*
          必须是原生 <script>，不能用 next/script 的 beforeInteractive：实测在 App Router
          下它会被序列化进 RSC 载荷，直到 React 处理到那一条才执行——正好回到
          「等 JS」这个要解决的问题上。原生标签由 HTML 解析器就地执行，而框架 chunk
          全是 defer 的，所以这一句稳稳跑在它们前面。
        */}
        <script dangerouslySetInnerHTML={{ __html: CONTENT_BOOT_SCRIPT }} />
        {/* 有了 manifest，Android Chrome 可能自动弹出「安装应用」横幅。本站不推销安装：拦下自动提示，浏览器菜单里的手动安装不受影响。 */}
        <script dangerouslySetInnerHTML={{ __html: "addEventListener('beforeinstallprompt',function(e){e.preventDefault()})" }} />
        <LiveContentProvider initial={baked}>
          <LiveDocumentMeta bakedSiteName={SITE_NAME} />
          <SiteAnalytics />
          {/* 站内链接一律 prefetch={false}，由它按鼠标 / 焦点 / 触摸的指向补回预热。 */}
          <RouteIntentPrefetch />
          {children}
          {/* 直播状态属于全站浮层；挂在 layout 上，站内换页时保持显示与轮询。 */}
          <LiveStatusIndicator />
          {/* 开播提醒订阅弹窗的唯一挂载点：平时只是个事件监听，被页脚 / 直播面板唤起时才加载弹窗（首页与录播室是就地表单，不经弹窗）。 */}
          <LiveAlertHost />
          {/* 访客功能更新：本机每个公告版本只显示一次；与直播浮层、订阅逻辑隔离。 */}
          <UpdateNotice />
          {/* 背景音乐：挂在 layout 上，站内跳页时不会断掉重来 */}
          <BgmPlayer />
        </LiveContentProvider>
      </body>
    </html>
  )
}
