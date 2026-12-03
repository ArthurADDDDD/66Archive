/**
 * 「分享这一刻」：条目页里每一段、每个来源都有一个稳定的页内锚点，
 * 复制出去的链接是 `/e/<id>/#<锚点>`，打开后浏览器自己滚到那一行（样式见组件里的 `target:`）。
 *
 * 锚点只由数据本身决定（段落的起始秒数、来源链接里的视频号），
 * 同一份数据每次构建结果一致；两个入口（条目页与录播室里展开的条目）各自按同一规则算，
 * 不需要互相传递。
 */

/** 只留 HTML id / URL 片段里安全的字符。 */
function cleanToken(value: string): string {
  return value.replace(/[^A-Za-z0-9_-]/g, '')
}

/** 重复的锚点依次补 `-2`、`-3`，保证同一页内唯一。 */
function uniqueAnchors(raw: string[]): string[] {
  const seen = new Map<string, number>()
  return raw.map((anchor) => {
    const count = (seen.get(anchor) ?? 0) + 1
    seen.set(anchor, count)
    return count === 1 ? anchor : `${anchor}-${count}`
  })
}

/** 时间轴分段：`t-<起始秒>`。秒数缺失或非法时退回 `t-n<序号>`（序号从 1 起）。 */
export function segmentAnchors(startSecs: (number | null | undefined)[]): string[] {
  return uniqueAnchors(
    startSecs.map((sec, index) =>
      typeof sec === 'number' && Number.isFinite(sec) && sec >= 0 ? `t-${Math.floor(sec)}` : `t-n${index + 1}`,
    ),
  )
}

/** 「HH:MM:SS」「MM:SS」「SS」→ 秒；不是时间码返回 null。 */
export function clockSeconds(clock: string): number | null {
  const parts = clock.trim().split(':')
  if (parts.length < 1 || parts.length > 3 || parts.some((part) => !/^\d+$/.test(part))) return null
  return parts.reduce((total, part) => total * 60 + Number(part), 0)
}

/** 游戏章节：`c-p<分 P>-<分 P 内起始秒>`；多 P 录像里不同分 P 的同一秒不会撞。 */
export function chapterAnchors(
  chapters: { page: number; startSec: number | null | undefined }[],
): string[] {
  return uniqueAnchors(
    chapters.map((chapter, index) => {
      const sec = chapter.startSec
      const page = Number.isFinite(chapter.page) && chapter.page > 0 ? Math.floor(chapter.page) : 1
      return typeof sec === 'number' && Number.isFinite(sec) && sec >= 0
        ? `c-p${page}-${Math.floor(sec)}`
        : `c-n${index + 1}`
    }),
  )
}

/** 从来源链接里取一个能认出它的短标识：B 站 BV 号、A 站 ac 号、优酷视频号。 */
export function sourceToken(url: string): string | null {
  const bv = /\/video\/(BV[0-9A-Za-z]+)/.exec(url)
  if (bv) return bv[1]
  const ac = /\/v\/(ac\d+)/.exec(url)
  if (ac) return ac[1]
  const youku = /\/v_show\/id_([0-9A-Za-z=]+)/.exec(url)
  if (youku) return cleanToken(youku[1])
  return null
}

/** 来源：`src-<视频号>`；认不出视频号的按序号 `src-n<序号>`。 */
export function sourceAnchors(urls: string[]): string[] {
  return uniqueAnchors(
    urls.map((url, index) => {
      const token = sourceToken(url)
      return token ? `src-${token}` : `src-n${index + 1}`
    }),
  )
}

/** 站内路径，不含域名。 */
export function entrySharePath(entryId: string, anchor: string): string {
  return `/e/${entryId}/#${anchor}`
}

/** 完整链接；origin 来自当前页面（`location.origin`），这里不写死域名。 */
export function entryShareUrl(origin: string, entryId: string, anchor: string): string {
  return `${origin.replace(/\/+$/, '')}${entrySharePath(entryId, anchor)}`
}
