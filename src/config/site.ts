/**
 * 站点身份配置：换一个主播建站时，改这个文件里的值即可（含义见各字段注释）。
 *
 * 纯常量，客户端可用：不得 import node:fs 或任何服务端模块。
 *
 * 每个字段都是独立的具名常量（而不是只导出一个大对象），用到哪个就 import 哪个。
 * 改成读这份配置后，女流站读者可见的 HTML 与改造前逐字一致；JS 包因为多了一个共享
 * 模块，文件切分和模块编号有变化，但取到的值相同。
 * `scripts/icons/generate-site-icons.mjs` 是纯 Node 脚本、不能 import .ts，它按行读取
 * 下面的 siteName / manifestDescription / themeColor / roomHost 四行，所以这四行请保持单行字符串写法；
 * 头像图标取 avatars 第一项的 src（也按行读取，保持 `src: '...'` 写法）。
 */

/** 站名：页头、浏览器标题模板、PWA 名称、通知兜底标题 */
export const siteName = '女流档案馆'
/** 主播全名：文案与提示里的称呼 */
export const streamerName = '女流66'
/** 主播简称 */
export const streamerShortName = '女流'
/** 搜索时视为「主播名」的通用词，单独出现不参与收窄结果 */
export const searchAliases = ['女流', '女流66', '66', '六六', 'nvliu', 'nvliu66'] as const
/** 观众群体的称呼 */
export const fanName = '水友'
/** 主直播间房间号 */
export const douyuRoomId = '156277'
/** 谁都没配 SITE_ORIGIN 时的最后兜底地址（不带尾斜杠） */
export const fallbackOrigin = 'https://nvliu.wiki'
/** 站点域名（不含协议），用在读者提示文字里 */
export const siteHost = fallbackOrigin.replace(/^https?:\/\//, '')
/** 2026-12-23 换皮肤之前的样子，停在那一天，页脚「旧版」通向它 */
export const oldSiteUrl = `https://old.${siteHost}`
/** PWA manifest 的 description */
export const manifestDescription = '女流66 的网络生涯档案与开播提醒。'
/** 浏览器主题色与 PWA 背景色 */
export const themeColor = '#161F42'
/** 直播间所在平台的域名（不带协议）：开播提示的跳转地址、sw.js 通知点击白名单。sw.js 由脚本回写，请保持单行字符串写法 */
export const roomHost = 'live.douyin.com'
/** 站点默认分享图 */
export const ogImage = '/images/og/site.jpg'
/** 头像轮换的三张图与 alt 文字 */
export const avatars = [
  { src: '/images/avatars/v1_2015.jpg', alt: '女流头像 · 2015' },
  { src: '/images/avatars/v2_201712.jpg', alt: '女流头像 · 2017' },
  { src: '/images/avatars/v3_202204.jpg', alt: '女流头像 · 2022' },
] as const
/**
 * 色板原值。页面样式不直接读这里：配色写在 globals.css 的
 * `--c-*` 变量里，Tailwind 类名（base / surface / raised / line / ink / muted / faint …）指向那些变量。
 * 这份 hex 只给不能用 CSS 变量的地方：浏览器主题色、PWA、画布取色、分享图。
 * 改这里的值要同步 globals.css，反之亦然。
 */
export const palette = {
  base: themeColor,
  surface: '#1E2951',
  raised: '#293663',
  line: '#3F4E82',
  ink: '#F4EFE2',
  muted: '#BAC2DF',
  faint: '#98A2CA',
  /** 那年今日 · 品红 */
  today: '#FF93BA',
} as const
/**
 * 时期色原值。叙事数据（narrative.ts 与后台「三幕」）里存的就是这几个 hex。
 * 渲染时一律走下面的 eraTone 或 lib/tone.ts 的 tone()，改色只改 globals.css 一处。
 */
export const eraColors = { video: '#FFC061', live: '#74D0F1', douyin: '#FF8F88' } as const

/** 界面上用的语义色：值是 CSS 变量。要半透明用 lib/tone.ts 的 tint()。 */
export const eraTone = {
  video: 'var(--era-video)',
  live: 'var(--era-live)',
  douyin: 'var(--era-douyin)',
  today: 'var(--tone-today)',
  violet: 'var(--tone-violet)',
  mint: 'var(--tone-mint)',
} as const

export type SiteEraId = 'video' | 'douyu' | 'douyin'

export type SiteEra = {
  id: SiteEraId
  label: string
  /** 手机底部胶囊放不下全名时用的简称 */
  shortLabel: string
  /** 写给读者看的年份，全站同一个说法 */
  years: string
  /** 年份范围（含）；to 为 null 表示一直到现在 */
  from: number
  to: number | null
  color: string
}

/** 编年史三段：id / 名称 / 简称 / 年份范围 / 色 */
export const eras = [
  { id: 'video', label: '视频时代', shortLabel: '视频', years: '2010—2014', from: 0, to: 2014, color: eraTone.video },
  { id: 'douyu', label: `斗鱼${douyuRoomId}`, shortLabel: '斗鱼', years: '2015—2023', from: 2015, to: 2023, color: eraTone.live },
  { id: 'douyin', label: '抖音时代', shortLabel: '抖音', years: '2024—现在', from: 2024, to: null, color: eraTone.douyin },
] as const satisfies readonly SiteEra[]

/** 汇总视图（给测试与文档用；业务代码请直接用上面的具名常量，便于内联）。 */
export const SITE_CONFIG = {
  siteName, streamerName, streamerShortName, searchAliases, fanName, douyuRoomId,
  fallbackOrigin, siteHost, manifestDescription, themeColor, roomHost, ogImage, avatars, palette, eraColors, eras,
}
