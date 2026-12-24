'use client'

import { douyuRoomId, eraColors, palette, streamerName, themeColor } from '@/config/site'
import { OLD_BROWSER_SCRIPT } from '@/lib/old-browser'
import { SiteText } from './SiteText'

/**
 * IE 内核（360 等双核浏览器的「兼容模式」）看到的那一页：叫他切到极速模式，再给几个直接能去的地方。
 * 别的浏览器里永远看不见，也读不到：平时靠内联的 `display: none`，只有 IE 认得的写法才把它放出来，不靠脚本。
 * 每一页的开头都有它：不用标题标签，也标了 `data-nosnippet`，免得搜索结果把这句当成网页的摘要。
 * 必须是 body 里的第一个元素：它一出来，后面的全部收起。IE 不认 CSS 变量，颜色尺寸都写死。
 *
 * `renderer` / `force-rendering` 是 360 一类双核浏览器认的声明：直接用极速内核打开，根本走不到这一页。
 */
const SHOW = '.old-ie{display:block!important}.old-ie~*{display:none!important}'
const LOOK = `.old-ie{max-width:560px;margin:0 auto;padding:80px 24px;font:16px/1.8 "Microsoft YaHei",sans-serif;color:${palette.ink}}.old-ie b{display:block;margin:0 0 16px;font-size:26px;line-height:1.4}.old-ie p{margin:0 0 24px}.old-ie a{display:inline-block;margin:0 20px 12px 0;color:${eraColors.live}}`
const IE_10_11 = `@media all and (-ms-high-contrast:none),(-ms-high-contrast:active){html,body{background:${themeColor}}${SHOW}${LOOK}}`
/** IE 9 和更早连上面那种媒体查询都不认，只认条件注释；别的浏览器当它是普通注释 */
const IE_9 = `<!--[if lte IE 9]><style>html,body{background:${themeColor}}${SHOW}${LOOK}</style><![endif]-->`

/** 放在 head 最前面。这个文件是客户端组件，只为一件事：不然这一大段会在每一页的载荷里再抄一遍 */
export function OldBrowserHead() {
  return (
    <>
      {/* 旧内核缺的东西在这里补上，要赶在框架代码跑起来之前；内容见 lib/old-browser.ts */}
      <script dangerouslySetInnerHTML={{ __html: OLD_BROWSER_SCRIPT }} />
      <meta name="renderer" content="webkit" />
      <meta name="force-rendering" content="webkit" />
      <meta httpEquiv="X-UA-Compatible" content="IE=edge,chrome=1" />
    </>
  )
}

export function OldBrowserNote() {
  return (
    <div className="old-ie" data-nosnippet="" style={{ display: 'none' }}>
      <style dangerouslySetInnerHTML={{ __html: IE_10_11 }} />
      <span dangerouslySetInnerHTML={{ __html: IE_9 }} />
      <b><SiteText id="site-old-ie-title" /></b>
      <p><SiteText id="site-old-ie-body" /></p>
      <a href={`https://search.bilibili.com/all?keyword=${encodeURIComponent(streamerName)}`}><SiteText id="site-old-ie-bilibili" /></a>
      <a href={`https://www.douyu.com/${douyuRoomId}`}><SiteText id="site-old-ie-douyu" /></a>
      <a href="https://www.microsoft.com/zh-cn/edge"><SiteText id="site-old-ie-edge" /></a>
    </div>
  )
}
