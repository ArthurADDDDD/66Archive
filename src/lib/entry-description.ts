import type { Entry } from './schema'
import { formatDuration } from './ui'

/**
 * 条目页的 meta description，也是搜索引擎结果下面那行摘要。
 *
 * 以前只有「日期 · 时长 · 只索引，不搬运。」：没有她的名字，没有游戏，也没有平台。
 * 在百度、必应搜「女流 某游戏」的人，从摘要里看不出这一页是不是他要找的那一场。
 * 这里只写数据里直接读得出来的事实：谁、哪天、在哪个平台、直播还是视频、玩了什么、多长；
 * 没有公开录像的，就直说没有。不写推测，也不写考据口径。
 */
export function entryDescription(
  entry: Pick<Entry, 'date' | 'time' | 'type' | 'duration_min' | 'no_public_replay'>,
  gameNames: string[],
  platformName: string | undefined,
): string {
  const when = entry.time ? `${entry.date} ${entry.time}` : entry.date
  const kind = entry.type === 'live' ? '直播' : '视频'
  const games = gameNames.length > 0 ? `：${gameNames.slice(0, 4).join('、')}${gameNames.length > 4 ? '等' : ''}` : ''
  const tail = entry.no_public_replay ? '，暂无公开录像' : entry.duration_min ? `，${formatDuration(entry.duration_min)}` : ''
  return `女流66 ${when} 的${platformName ?? ''}${kind}${games}${tail}。只索引，不搬运。`
}
