import type { TimelineEntry, TimelineSource } from './data'

/**
 * `/archive-data.json` 的线上编码。
 *
 * **只是传输格式，不是新的数据模型。** 构建期的 `TimelineEntry` 一个字段都没变，
 * 所以 /chronicle/、/e/*、/games/*、首页、节目页这些构建期消费者完全不受影响；
 * 变的只有「这份 JSON 怎么写下来」和「浏览器怎么读回来」。
 *
 * 为什么值得做：这是全站最大的一个资源（原始 2.6 MB，线上 br 约 323 KB）。
 * 实测三处冗余合计占 br 后的 19.2%：
 *
 * | 冗余                        | br q4 省下 |
 * |-----------------------------|-----------:|
 * | `bands` 的 `to` / `name`    |    20,740 B |
 * | `sources[].entryTitle`      |    18,774 B |
 * | 五个可从 `sources` 重算的字段 |    15,780 B |
 *
 * 三处都是**构造上无损**的：`decode(encode(x))` 与 `x` 深度相等，
 * `scripts/test-archive-payload.ts` 会拿真实数据集逐条比对。
 * 有意**没有**动 `mergedEntryCount` 和 `confidence`——它们推不出来，
 * 省的那 847 B 不值得在载荷里写一个编出来的值。
 */

/**
 * 一条色带，按「能推出来的就不写」编码。长度即形态：
 *
 * - `[game, from]`             —— `to` 与 `name` 都能推出来（有 gameId 的色带）
 * - `[game, from, name]`       —— `to` 能推，`name` 要写（5,609 段无 gameId 的标签色带走这条）
 * - `[game, from, name, to]`   —— `to` 推不出来（实测只有 5 段：segment 的 `at` 越过了标称时长）；
 *                                 `name` 为 null 表示仍然按推导取
 *
 * 实测 7,345 段里 7,340 段的 `to` 可推、但只有 1,736 段的 `name` 可推——
 * 所以这两件事必须分开判断。早先版本要求两者同时可推才压缩，结果 5,611 段退回全写。
 */
type EncodedBand =
  | [game: string | null, from: number]
  | [game: string | null, from: number, name: string]
  | [game: string | null, from: number, name: string | null, to: number]

type EncodedSource = Omit<TimelineSource, 'entryTitle'> & { entryTitle?: string }

export type EncodedEntry = Omit<
  TimelineEntry,
  'bands' | 'sources' | 'primaryUrl' | 'sourceCount' | 'aliveCount' | 'uncheckedCount' | 'deadCount'
> & { bands: EncodedBand[]; sources: EncodedSource[] }

/**
 * 游戏 id → 游戏类型（受控词表 id，见 genres.ts）。只收有类型的游戏。
 *
 * 放在载荷顶层、而不是塞进每条 `entries[].games`：同一个游戏会出现在几十上百条档案里，
 * 顶层一份表只写一次。**可选字段**——边缘上还可能是没有它的上一版载荷，缺了就当空表，
 * 录播室只是不显示类型，不会因此出错；旧 JS 拿到新载荷则直接忽略这个键。
 */
export type GameGenreMap = Record<string, string[]>

/**
 * 游戏 id → 搜索用别名，供「搜索全部记录」和「在游戏列表中查找」使用（见 archive-search.ts）。
 *
 * 和 `gameGenres` 一样放在顶层、只写一次，也是**可选字段**：边缘上的上一版载荷没有它时，
 * 搜索退回只认显示名，不会出错；旧 JS 拿到新载荷则直接忽略这个键。
 * 只收被显示名或其他别名覆盖不到的那几条，所以比 games.yaml 里的别名少。
 */
export type ArchiveGameAliasMap = Record<string, string[]>

export type ArchivePayload = {
  entries: TimelineEntry[]
  isDemo: boolean
  hiddenUnreviewed: number
  gameGenres?: GameGenreMap
  gameAliases?: ArchiveGameAliasMap
}

export type EncodedArchivePayload = {
  entries: EncodedEntry[]
  isDemo: boolean
  hiddenUnreviewed: number
  gameGenres?: GameGenreMap
  gameAliases?: ArchiveGameAliasMap
}

/**
 * 色带的 `name`：有 gameId 时通常等于该条目 `games` 里同 id 的名字。
 * 「通常」不等于「总是」，所以对不上就照写——推导只在能精确还原时才省。
 */
function derivedBandName(entry: Pick<TimelineEntry, 'games'>, game: string | null): string | null {
  if (game === null) return null
  return entry.games.find((g) => g.id === game)?.name ?? null
}

/**
 * 色带的 `to`：绝大多数等于下一条的 `from`，最后一条等于 1。
 *
 * **不能无脑按这个规则解码**：有几场的 segment `at` 超过了标称时长，于是相邻两条并不首尾相接。
 * 所以这里只在真的相等时才省略，对不上就把 `to` 写出来。
 */
function derivedBandTo(bands: TimelineEntry['bands'], index: number): number {
  return index + 1 < bands.length ? bands[index + 1].from : 1
}

export function encodeArchiveEntry(entry: TimelineEntry): EncodedEntry {
  const {
    bands, sources, primaryUrl, sourceCount, aliveCount, uncheckedCount, deadCount, ...rest
  } = entry
  void primaryUrl; void sourceCount; void aliveCount; void uncheckedCount; void deadCount

  return {
    ...rest,
    sources: sources.map((source) => {
      const { entryTitle, ...restSource } = source
      // 5,572 条来源的 entryTitle 目前全都与条目标题逐字相同。仍然按条判断而不是一律删掉：
      // 哪天并入一条标题不同的合并记录，无条件删会把它静默改写成条目标题。
      return entryTitle === entry.title ? restSource : { ...restSource, entryTitle }
    }),
    bands: bands.map((band, index): EncodedBand => {
      const toDerivable = band.to === derivedBandTo(bands, index)
      const name = band.name === derivedBandName(entry, band.game) ? null : band.name
      if (!toDerivable) return [band.game, band.from, name, band.to]
      if (name === null) return [band.game, band.from]
      return [band.game, band.from, name]
    }),
  }
}

/**
 * 这份载荷**没有**和 JS 一起原子切换。
 *
 * HTML 与 chunk 是同一次发布里换掉的，但 `/archive-data.json` 由边缘按
 * `s-maxage=600, stale-while-revalidate=86400` 独立缓存——也就是说发布之后最长 24 小时里，
 * 新的解码器都可能拿到**上一版格式**的载荷。浏览器缓存、Service Worker 同理。
 *
 * 2026-09-08 就这么炸过一次：发布后边缘还在发 9.4 小时前的旧载荷，
 * `const [game, from] = band` 对着旧格式的对象抛 `TypeError: band is not iterable`，
 * 整个 promise reject，录播室直接显示「档案数据暂时没有加载成功」。
 *
 * 所以格式判别是**必须**的，不是防御性编程的锦上添花：任何时候改这份载荷的形状，
 * 解码器都必须能同时读旧的那一版。判据用只存在于旧格式的字段
 * （编码器会删掉 `aliveCount` 等五个可重算字段），比看 `bands[0]` 是不是数组可靠——
 * 没有分段的条目 `bands` 是空数组，看不出来。
 */
function isLegacyEntry(entry: EncodedEntry | TimelineEntry): entry is TimelineEntry {
  return 'aliveCount' in entry
}

export function decodeArchiveEntry(encoded: EncodedEntry | TimelineEntry): TimelineEntry {
  if (isLegacyEntry(encoded)) return encoded
  const sources: TimelineSource[] = encoded.sources.map((source) => ({
    ...source,
    entryTitle: source.entryTitle ?? encoded.title,
  }))

  const bands: TimelineEntry['bands'] = []
  const derivedTo: number[] = []
  encoded.bands.forEach((band, index) => {
    const [game, from] = band
    const name = band.length >= 3 ? band[2] : null
    if (band.length < 4) derivedTo.push(index)
    bands.push({
      game,
      name: name ?? derivedBandName(encoded, game) ?? '',
      from,
      // `to` 要等整份填完才能推：它依赖下一条的 from。
      to: band.length === 4 ? band[3] : 0,
    })
  })
  for (const index of derivedTo) bands[index].to = derivedBandTo(bands, index)

  return {
    ...encoded,
    sources,
    bands,
    primaryUrl: sources.find((source) => source.status === 'alive')?.url ?? sources[0]?.url ?? null,
    sourceCount: sources.length,
    aliveCount: sources.filter((source) => source.status === 'alive').length,
    uncheckedCount: sources.filter((source) => source.status === 'unchecked').length,
    deadCount: sources.filter((source) => source.status === 'dead').length,
  }
}

export function encodeArchivePayload(payload: ArchivePayload): EncodedArchivePayload {
  return { ...payload, entries: payload.entries.map(encodeArchiveEntry) }
}

export function decodeArchivePayload(payload: EncodedArchivePayload | ArchivePayload): ArchivePayload {
  return { ...payload, entries: payload.entries.map(decodeArchiveEntry) }
}
