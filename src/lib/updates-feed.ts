import type { UpdateHistoryItem } from './update-notice'
import { resolveUpdateCopy, updateCopyId, type UpdateCategory } from './update-copy'

/**
 * 更新记录的 Atom 订阅源（构建期生成，见 `app/updates/feed.xml/route.ts`）。
 *
 * 这里只有纯函数：数据源是 `/updates/` 页面用的同一份 `getUpdateHistory()`，
 * 站名、页头文字、每条更新的标题与说明由调用方传进来（那边负责用构建期烤入的
 * 后台文案覆盖基线），所以这个文件不碰网络、不读环境，输出只取决于入参。
 */

/** 页面上的日期按北京时间整理，订阅源里的时间也按北京日 0 点写，RFC 3339 带偏移。 */
const DATE_SUFFIX = 'T00:00:00+08:00'

function categoryOf(item: Pick<UpdateHistoryItem, 'category'>): UpdateCategory {
  return item.category === '功能' ? 'feature' : 'archive'
}

/** `/updates/` 页上这一条的锚点，也是订阅源条目 id 的一部分；沿用文案 id 的永久标识。 */
export function updateAnchor(item: Pick<UpdateHistoryItem, 'date' | 'source' | 'title' | 'text' | 'category'>): string {
  return updateCopyId(categoryOf(item), item, 'title').replace(/-title$/, '')
}

/** XML 转义；同时去掉 XML 1.0 不允许出现的控制字符。 */
export function escapeXml(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/** 个别历史条目只记到月（`2026-08`），按当月 1 日写；其余必须是完整日期。 */
export function feedTimestamp(date: string): string {
  const day = /^\d{4}-\d{2}$/.test(date) ? `${date}-01` : date
  return `${day}${DATE_SUFFIX}`
}

export type FeedTextOverrides = ReadonlyMap<string, string>

export type UpdatesFeedInput = {
  /** 站名（后台 site.title 构建期冻结值）。 */
  siteName: string
  /** 订阅源标题的后半，如页面标题「这些日子，我们更新了什么」。 */
  title: string
  subtitle: string
  /** 站点公开地址，末尾不带斜杠。 */
  origin: string
  items: readonly UpdateHistoryItem[]
  /** 后台改过的文字（id → 文字）；没有的用代码里的基线。 */
  overrides?: FeedTextOverrides
}

export function buildUpdatesFeed(input: UpdatesFeedInput): string {
  const { siteName, origin, items, overrides = new Map<string, string>() } = input
  const host = new URL(origin).hostname
  const pageUrl = `${origin}/updates/`
  const feedUrl = `${origin}/updates/feed.xml`
  const text = (item: UpdateHistoryItem, field: 'title' | 'text') => {
    const edited = overrides.get(updateCopyId(categoryOf(item), item, field))?.trim()
    return resolveUpdateCopy(categoryOf(item), item, field, edited)
  }
  const newest = items.map((item) => feedTimestamp(item.date)).reduce((max, stamp) => (stamp > max ? stamp : max), '')

  const entries = items.map((item) => {
    const anchor = updateAnchor(item)
    const terms = [item.category, ...(item.tags ?? [])]
    return [
      '  <entry>',
      `    <id>tag:${escapeXml(host)},${item.date}:${escapeXml(anchor)}</id>`,
      `    <title>${escapeXml(text(item, 'title'))}</title>`,
      `    <link rel="alternate" type="text/html" href="${escapeXml(`${pageUrl}#${anchor}`)}"/>`,
      `    <updated>${feedTimestamp(item.date)}</updated>`,
      ...terms.map((term) => `    <category term="${escapeXml(term)}"/>`),
      `    <content type="text">${escapeXml(text(item, 'text'))}</content>`,
      '  </entry>',
    ].join('\n')
  })

  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="zh-CN">',
    `  <id>tag:${escapeXml(host)},2026:updates</id>`,
    `  <title>${escapeXml(`${siteName} · ${input.title}`)}</title>`,
    `  <subtitle>${escapeXml(input.subtitle)}</subtitle>`,
    `  <updated>${newest || feedTimestamp('1970-01-01')}</updated>`,
    `  <link rel="self" type="application/atom+xml" href="${escapeXml(feedUrl)}"/>`,
    `  <link rel="alternate" type="text/html" href="${escapeXml(pageUrl)}"/>`,
    `  <author><name>${escapeXml(siteName)}</name></author>`,
    ...entries,
    '</feed>',
    '',
  ].join('\n')
}
