import { streamerName } from '@/config/site'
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
  return `${streamerName} ${when} 的${platformName ?? ''}${kind}${games}${tail}。只索引，不搬运。`
}

const CJK = /[\u3400-\u9fff]/

/** 换一种文字的别名：中文名配一个英文名，英文名配一个中文名。没有就不写。 */
function crossScriptAlias(name: string, aliases: readonly string[]): string | undefined {
  const wantCjk = !CJK.test(name)
  return aliases.find((alias) => alias.trim() !== '' && CJK.test(alias) === wantCjk)
}

/**
 * 游戏页的 meta description，同样是搜索结果摘要和分享卡片的文字。
 *
 * 带上她的名字和一个另一种文字的叫法，「女流 星露谷」和「女流 Stardew Valley」都对得上这一页。
 * 场次只是档案收录了多少，不是她玩了多久的结算。
 */
export function gameDescription(profile: { name: string; aliases: readonly string[]; sessions: number; firstDate?: string | null; lastDate?: string | null }): string {
  const span =
    profile.firstDate && profile.lastDate
      ? profile.firstDate === profile.lastDate
        ? profile.firstDate
        : `${profile.firstDate} 至 ${profile.lastDate}`
      : null
  const counted = `档案收录 ${profile.sessions} 场`
  const alias = crossScriptAlias(profile.name, profile.aliases)
  return `${streamerName} 玩《${profile.name}》${alias ? `（${alias}）` : ''}的录像：${span ? `${counted}，${span}` : counted}。只索引，不搬运。`
}
