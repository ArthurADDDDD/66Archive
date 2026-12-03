import type { EncodedArchivePayload, EncodedEntry, GameGenreMap, ArchiveGameAliasMap } from './archive-payload'

/**
 * 录播室载荷的**按年分片**。
 *
 * 整份 `/archive-data.json`（线上 br 约 320 KB）要到齐才能画出录播室，而默认视图只用得到
 * 最新一年。分片把同一份载荷按条目日期的年份切开：首屏只取默认那一年，其余年份在首屏
 * 画完之后后台补齐。整份 `/archive-data.json` 原样保留（游戏页、系列页还在用它），分片是**新增**的。
 *
 * 分片是传输格式，不是数据模型：条目仍是 `archive-payload.ts` 的 `EncodedEntry`，
 * 解码走同一个 `decodeArchiveEntry`（旧格式兼容也就原样继承）。
 *
 * 每个分片自带三份顶层小表：`isDemo` / `hiddenUnreviewed`（每片一样）、以及**只含本年出现过的
 * 游戏**的 `gameGenres` / `gameAliases`。这样一片就是自洽的，首屏不必再多一个 meta 请求；
 * 各片的小表取并集，恰好等于整份载荷的那两张表（整份里本来就只收「条目里出现过」的游戏，
 * 且每个游戏的类型与别名只取决于游戏本身，与出现在哪一年无关）。
 */
export type ArchiveShard = {
  year: number
  entries: EncodedEntry[]
  isDemo: boolean
  hiddenUnreviewed: number
  gameGenres?: GameGenreMap
  gameAliases?: ArchiveGameAliasMap
}

/** 条目所在的分片年份：日期的前四位。与 Timeline 里按年分组的口径完全一致。 */
export function shardYearOf(entry: Pick<EncodedEntry, 'date'>): number {
  return Number(entry.date.slice(0, 4))
}

/**
 * 切分。返回的顺序即整份载荷里各年**首次出现**的顺序，这也是合并时拼回去的顺序——
 * 条目在整份里按日期排序，所以每年是连续一段，按这个顺序拼回去与原载荷逐项相同。
 */
export function splitArchivePayload(payload: EncodedArchivePayload): ArchiveShard[] {
  const byYear = new Map<number, EncodedEntry[]>()
  for (const entry of payload.entries) {
    const year = shardYearOf(entry)
    const bucket = byYear.get(year)
    if (bucket) bucket.push(entry)
    else byYear.set(year, [entry])
  }

  const shards: ArchiveShard[] = []
  for (const [year, entries] of byYear) {
    const shard: ArchiveShard = {
      year,
      entries,
      isDemo: payload.isDemo,
      hiddenUnreviewed: payload.hiddenUnreviewed,
    }
    const genres = pickByGames(payload.gameGenres, entries)
    const aliases = pickByGames(payload.gameAliases, entries)
    if (genres) shard.gameGenres = genres
    if (aliases) shard.gameAliases = aliases
    shards.push(shard)
  }
  return shards
}

function pickByGames<T>(table: Record<string, T> | undefined, entries: EncodedEntry[]): Record<string, T> | undefined {
  if (!table) return undefined
  const picked: Record<string, T> = {}
  for (const entry of entries) {
    for (const game of entry.games) {
      if (game.id in table) picked[game.id] = table[game.id]
    }
  }
  return picked
}

/**
 * 合并：与 `splitArchivePayload` 互逆。`shards` 的顺序决定条目顺序，调用方按清单顺序给。
 * 只有一方带了小表时（边缘上的上一版载荷没有它）结果也不带，与整份载荷的可选语义一致。
 */
export function mergeArchiveShards(shards: ArchiveShard[]): EncodedArchivePayload {
  const merged: EncodedArchivePayload = {
    entries: shards.flatMap((shard) => shard.entries),
    isDemo: shards[0]?.isDemo ?? false,
    hiddenUnreviewed: shards[0]?.hiddenUnreviewed ?? 0,
  }
  if (shards.some((shard) => shard.gameGenres)) {
    merged.gameGenres = Object.assign({}, ...shards.map((shard) => shard.gameGenres ?? {}))
  }
  if (shards.some((shard) => shard.gameAliases)) {
    merged.gameAliases = Object.assign({}, ...shards.map((shard) => shard.gameAliases ?? {}))
  }
  return merged
}

/** 页面持有的分片清单：由服务端在构建期算好，写进 HTML。`url` 带由分片字节算出的 `?v=`。 */
export type ArchiveShardRef = { year: number; url: string; count: number }

export type ArchiveManifest = {
  /** 与整份载荷里各年首次出现的顺序一致（即合并顺序）。 */
  shards: ArchiveShardRef[]
  /** 整份载荷的带版本地址：分片拿不到时的回退，也是 `?q=` 深链的直取目标。 */
  wholeUrl: string
}

/** 分片在静态导出里的文件名（路由参数）与相对路径，路由与清单必须共用这一个出处。 */
export const ARCHIVE_SHARD_DIR = '/archive-data'
export function shardFileName(year: number): string {
  return `${year}.json`
}
export function shardPath(year: number): string {
  return `${ARCHIVE_SHARD_DIR}/${shardFileName(year)}`
}

/** 一个分片是否与清单对得上：年份与条数都一致才算（防止拿到别的年份、或半截的旧文件）。 */
export function shardMatchesRef(value: unknown, ref: ArchiveShardRef): value is ArchiveShard {
  const shard = value as Partial<ArchiveShard> | null
  return !!shard && shard.year === ref.year && Array.isArray(shard.entries) && shard.entries.length === ref.count
}
