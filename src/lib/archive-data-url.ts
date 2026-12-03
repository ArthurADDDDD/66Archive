import { createHash } from 'node:crypto'
import { getPublicDataset, toTimelineEntries } from './data'
import { encodeArchivePayload, type EncodedArchivePayload } from './archive-payload'
import { searchAliasesFor } from './archive-search'
import { shardPath, splitArchivePayload, type ArchiveManifest, type ArchiveShard } from './archive-shards'

/**
 * 录播室载荷的**构建期身份**。
 *
 * 这份载荷不和 HTML / JS 一起原子切换：`/archive-data.json` 由边缘按 `s-maxage=600`
 * 独立缓存，HTML 只有 `s-maxage=60`。两条时钟各走各的，于是发布之后新的 HTML 都可能
 * 配着上一版的载荷——2026-09-09 实测抓到过一次：`/archive/` 已经是新发布，
 * `/archive-data.json` 还是 4.6 小时前那版。表现有两种，都很难查：新条目在录播室里
 * 看不见（HTML 里的年月计数却已经加一），以及 `f6e89ca` 那次的整页失败
 * （新解码器拿到旧格式）。
 *
 * 边缘的后台再验证**要有人请求才会发生**，冷门 PoP 可以一直发旧的；而请求侧的
 * `Cache-Control: no-cache` 顶不动它（实测仍然 HIT），所以「让用户硬刷新」不是解法。
 *
 * ⚠️ 2026-09-20：这两处原本还各带一个 `stale-while-revalidate`（载荷 86400、HTML 300），
 * 已经去掉。那个指令不只对边缘生效，**浏览器自己的缓存也照此行事**：实测普通刷新时
 * `/archive-data.json?v=…` 的 `transferSize` 是 0——上一版字节被直接交给页面，
 * 一次网络都不发。于是发布之后普通刷新既纠正不了、也没有任何请求可查，只有
 * Ctrl+F5 或无痕能绕开，而 86400 让这个状态最长挂满 24 小时。去掉之后两者都改为
 * 每次带 etag 再验证：命中是 304 空体，1.8MB 不会重下，边缘 s-maxage 原样保留。
 * 策略写在 nginx vhost 里（宿主机那份才生效，部署流程不会同步它）。
 *
 * 修法是给 URL 带一个由**载荷字节本身**算出来的版本号。这样：
 *
 * - 新发布 = 新 URL，边缘没见过 → 必然回源，第一个客户端就拿到对的那份；
 * - 老 URL 仍然指向同一个文件路径（query 不参与 nginx 的 `location =` 匹配，
 *   也不参与 `try_files $uri`），所以**任何旧 HTML 都不会 404**——回滚、
 *   两次连续发布、爬虫渲染、开着不动的标签页全都照常拿到当前那份，
 *   这也是有意不改成 `/archive-data-<hash>.json` 的原因：那种写法在这套 nginx 下
 *   落不进 `location = /archive-data.json`，会掉进兜底 404，且丢掉边缘 TTL。
 * - 缓存策略一个字都不用改，CDN 命中率不降；`d90853b` 去掉 `cache: 'no-cache'`
 *   拿到的回访收益也保住了——浏览器缓存按完整 URL 建键，旧条目命不中新版本。
 *
 * 版本号取**编码后载荷**的哈希，不是数据集的：只改编码格式、数据没动的那种发布
 * 同样必须换 URL，否则边缘会把旧格式喂给新解码器。反过来，只改代码、载荷字节没变
 * 的发布版本号不变，边缘缓存照常复用。
 *
 * ⚠️ 版本号只是让**错位可被发现并绕开**，不替代 `archive-payload.ts` 里的旧格式兼容：
 * 发布后头几分钟仍然可能是「旧 HTML/JS + 新载荷」（HTML 的窗口更短），解码器必须
 * 照旧能读上一版。
 */

/**
 * 按年分片（`archive-shards.ts`）沿用同一套身份规则：分片地址 `/archive-data/<年>.json?v=<分片字节的哈希>`。
 * 路径是真实文件（静态导出），query 不参与 nginx 的 `try_files $uri`，所以旧 HTML 指向的旧版本号
 * 永远不会 404，只会拿到当前那份——而页面端会校验年份与条数，对不上就回退整份载荷。
 * 哈希只由该分片自己的字节决定：只有数据变动的那一年换 URL，其余年份的缓存照常复用。
 */
type Built = {
  payload: EncodedArchivePayload
  url: string
  shards: Map<number, ArchiveShard>
  manifest: ArchiveManifest
}
let cached: Built | null = null

function build(): Built {
  if (cached) return cached

  const ds = getPublicDataset()
  const allEntries = toTimelineEntries(ds)
  const entries =
    process.env.NODE_ENV === 'development' && !ds.isDemo
      ? allEntries.filter((entry) => entry.uncheckedCount === 0)
      : allEntries

  // 只收录播室里真的出现过、且已有类型的游戏。
  const gameGenres: Record<string, string[]> = {}
  // 别名同理只收出现过的游戏，并且只带显示名覆盖不到的那几条（见 searchAliasesFor）。
  const gameAliases: Record<string, string[]> = {}
  for (const entry of entries) {
    for (const game of entry.games) {
      const known = ds.games.get(game.id)
      const genres = known?.genres
      if (genres && genres.length > 0) gameGenres[game.id] = genres
      if (known && !(game.id in gameAliases)) {
        const aliases = searchAliasesFor(game.name, known.aliases)
        if (aliases.length > 0) gameAliases[game.id] = aliases
      }
    }
  }

  const payload = encodeArchivePayload({
    entries,
    isDemo: ds.isDemo,
    hiddenUnreviewed: allEntries.length - entries.length,
    gameGenres,
    gameAliases,
  })

  // 与 route handler 实际发出去的字节一致：`Response.json` 用的就是 JSON.stringify。
  const version = createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0, 12)
  const url = `/archive-data.json?v=${version}`

  const shards = new Map<number, ArchiveShard>()
  const manifest: ArchiveManifest = { shards: [], wholeUrl: url }
  for (const shard of splitArchivePayload(payload)) {
    shards.set(shard.year, shard)
    const shardVersion = createHash('sha256').update(JSON.stringify(shard)).digest('hex').slice(0, 12)
    manifest.shards.push({ year: shard.year, url: `${shardPath(shard.year)}?v=${shardVersion}`, count: shard.entries.length })
  }

  cached = { payload, url, shards, manifest }
  return cached
}

/** 录播室载荷本体。只有 `app/archive-data.json/route.ts` 该用它。 */
export function archivePayload(): EncodedArchivePayload {
  return build().payload
}

/**
 * 带版本号的载荷地址。**服务端专用**——这个模块会拉起整个数据集，
 * 被客户端组件 import 会把 2.6 MB 数据打进 chunk。要在客户端用，从服务端当 prop 传下去。
 */
export function archiveDataUrl(): string {
  return build().url
}

/** 分片清单：年份、带版本号的地址、条数。**服务端专用**，要在客户端用就当 prop 传下去（只有几百字节）。 */
export function archiveManifest(): ArchiveManifest {
  return build().manifest
}

/** 某一年的分片本体，只有 `app/archive-data/[year]/route.ts` 该用它。没有这一年返回 undefined。 */
export function archiveShard(year: number): ArchiveShard | undefined {
  return build().shards.get(year)
}
