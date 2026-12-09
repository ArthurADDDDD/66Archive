/**
 * 站点身份配置：换一个主播建站时，改这个文件里的值即可（含义见各字段注释）。
 *
 * 纯常量，客户端可用：不得 import node:fs 或任何服务端模块。
 *
 * 每个字段都是独立的具名常量（而不是只导出一个大对象），用到哪个就 import 哪个。
 * 改成读这份配置后，女流站读者可见的 HTML 与改造前逐字一致；JS 包因为多了一个共享
 * 模块，文件切分和模块编号有变化，但取到的值相同。
 * `scripts/icons/generate-site-icons.mjs` 是纯 Node 脚本、不能 import .ts，它按行读取
 * 下面的 siteName / manifestDescription / themeColor 三行，所以这三行请保持单行字符串写法。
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
/** PWA manifest 的 description */
export const manifestDescription = '女流66 的网络生涯档案与开播提醒。'
/** 浏览器主题色与 PWA 背景色 */
export const themeColor = '#12141C'
/** 站点默认分享图 */
export const ogImage = '/images/og/site.jpg'
/** 头像轮换的三张图与 alt 文字 */
export const avatars = [
  { src: '/images/avatars/v1_2015.jpg', alt: '女流头像 · 2015' },
  { src: '/images/avatars/v2_201712.jpg', alt: '女流头像 · 2017' },
  { src: '/images/avatars/v3_202204.jpg', alt: '女流头像 · 2022' },
] as const
/** tailwind 的 video / live 时期色与抖音时代色（类名不变，只换色值） */
export const eraColors = { video: '#E0A244', live: '#5BC8E8', douyin: '#FF6B75' } as const

export type SiteEraId = 'video' | 'douyu' | 'douyin'

export type SiteEra = {
  id: SiteEraId
  label: string
  /** 手机底部胶囊放不下全名时用的简称 */
  shortLabel: string
  /** 年份范围（含）；to 为 null 表示一直到现在 */
  from: number
  to: number | null
  color: string
}

/** 编年史三段：id / 名称 / 简称 / 年份范围 / 色 */
export const eras = [
  { id: 'video', label: '视频时代', shortLabel: '视频', from: 0, to: 2014, color: eraColors.video },
  { id: 'douyu', label: '斗鱼156277', shortLabel: '斗鱼', from: 2015, to: 2023, color: eraColors.live },
  { id: 'douyin', label: '抖音时代', shortLabel: '抖音', from: 2024, to: null, color: eraColors.douyin },
] as const satisfies readonly SiteEra[]

/** 汇总视图（给测试与文档用；业务代码请直接用上面的具名常量，便于内联）。 */
export const SITE_CONFIG = {
  siteName, streamerName, streamerShortName, searchAliases, fanName, douyuRoomId,
  fallbackOrigin, siteHost, manifestDescription, themeColor, ogImage, avatars, eraColors, eras,
}
