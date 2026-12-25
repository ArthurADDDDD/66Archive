import { decodeArchiveEntry, type ArchiveGameAliasMap, type EncodedArchivePayload, type GameGenreMap } from './archive-payload'
import { takeBoot, ARCHIVE_TIMEOUT_MS, type ArchiveBootHolder } from './archive-loader'
import { shardMatchesRef, shardYearOf, splitArchivePayload, type ArchiveManifest, type ArchiveShard, type ArchiveShardRef } from './archive-shards'
import type { TimelineEntry } from './data'

/**
 * 录播室的分片加载器：首屏只取一年，其余年份之后补齐；任何一片不对劲就退回整份载荷。
 *
 * 状态机里有三条不变量，测试 `scripts/test-archive-shard-store.ts` 逐条钉住：
 *
 * 1. **永远能退回整份。** 分片请求失败、非 2xx、JSON 坏了、年份或条数与清单对不上
 *    （边缘上的旧文件、半截文件），都改取 `manifest.wholeUrl`；整份也失败才算失败。
 * 2. **失败有两种，后果不同。** 首屏那一年（再加整份回退）都失败 → `status: 'failed'`，整页显示重试；
 *    首屏之后后台补齐失败 → 已显示的内容原样保留，只标 `backgroundFailed`，下次需要全量时再试一次。
 * 3. **条目对象身份稳定。** 已加载年份的条目对象在后续合并里是同一个引用，
 *    下游可以按对象缓存（搜索索引），后台每到一片只增量计算新到的那一片。
 */
export type ArchiveStoreSnapshot = {
  status: 'loading' | 'ready' | 'failed'
  /** 已加载年份的条目，顺序同整份载荷。 */
  entries: TimelineEntry[]
  isDemo: boolean
  hiddenUnreviewed: number
  gameGenres: GameGenreMap
  gameAliases: ArchiveGameAliasMap | undefined
  loadedYears: ReadonlySet<number>
  /** 全部年份都到齐。 */
  complete: boolean
  backgroundFailed: boolean
}

type Loaded = { entries: TimelineEntry[]; gameGenres?: GameGenreMap; gameAliases?: ArchiveGameAliasMap }

function isPayload(value: unknown): value is EncodedArchivePayload {
  return !!value && Array.isArray((value as EncodedArchivePayload).entries)
}

export type ArchiveStore = ReturnType<typeof createArchiveShardStore>

export function createArchiveShardStore({
  manifest,
  fetcher = fetch,
  holder,
  timeoutMs = ARCHIVE_TIMEOUT_MS,
  retryDelayMs = (failures) => Math.min(2_000 * 2 ** (failures - 1), 30_000),
}: {
  manifest: ArchiveManifest
  fetcher?: typeof fetch
  holder?: ArchiveBootHolder
  timeoutMs?: number
  /** 同一年连续失败 n 次之后，自动重取前要等多久。 */
  retryDelayMs?: (failures: number) => number
}) {
  const refs = new Map<number, ArchiveShardRef>(manifest.shards.map((ref) => [ref.year, ref]))
  const loaded = new Map<number, Loaded>()
  let order: number[] = []
  let meta = { isDemo: false, hiddenUnreviewed: 0 }
  let whole = false
  let status: ArchiveStoreSnapshot['status'] = 'loading'
  let backgroundFailed = false
  const pending = new Map<number, Promise<void>>()
  const requested = new Map<number, Promise<void>>()
  const failures = new Map<number, number>()
  let wholePromise: Promise<void> | null = null
  let started: Promise<void> | null = null
  const listeners = new Set<() => void>()
  let snapshot = build()

  function build(): ArchiveStoreSnapshot {
    const years = whole ? order : manifest.shards.map((ref) => ref.year).filter((year) => loaded.has(year))
    const entries: TimelineEntry[] = []
    const genres: GameGenreMap = {}
    const aliases: ArchiveGameAliasMap = {}
    let anyAliases = false
    for (const year of years) {
      const part = loaded.get(year)
      if (!part) continue
      for (const entry of part.entries) entries.push(entry)
      Object.assign(genres, part.gameGenres)
      if (part.gameAliases) {
        anyAliases = true
        Object.assign(aliases, part.gameAliases)
      }
    }
    const loadedYears = new Set(loaded.keys())
    return {
      status,
      entries,
      ...meta,
      gameGenres: genres,
      gameAliases: anyAliases ? aliases : undefined,
      loadedYears,
      complete: whole || manifest.shards.every((ref) => loaded.has(ref.year)),
      backgroundFailed,
    }
  }

  function emit() {
    snapshot = build()
    for (const listener of [...listeners]) listener()
  }

  async function fetchJson(url: string): Promise<unknown> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const response = await fetcher(url, { signal: controller.signal })
      if (!response.ok) throw new Error(`archive data returned ${response.status}`)
      return await response.json()
    } finally {
      clearTimeout(timer)
    }
  }

  /** 整份回退：一次只发一个，所有等它的人共用结果。成功后一次性标满所有年份。 */
  function loadWhole(): Promise<void> {
    if (whole) return Promise.resolve()
    if (wholePromise) return wholePromise
    const boot = takeBoot(holder, manifest.wholeUrl)
    const promise = (async () => {
      let payload: EncodedArchivePayload | null = null
      if (boot) {
        try {
          const value = await boot
          if (isPayload(value)) payload = value
        } catch {
          // 预取失败或畸形：改取真正的地址。
        }
      }
      if (!payload) {
        const value = await fetchJson(manifest.wholeUrl)
        if (!isPayload(value)) throw new Error('Invalid archive payload')
        payload = value
      }
      loaded.clear()
      order = []
      for (const shard of splitArchivePayload(payload)) {
        order.push(shard.year)
        loaded.set(shard.year, {
          entries: shard.entries.map(decodeArchiveEntry),
          gameGenres: shard.gameGenres,
          gameAliases: shard.gameAliases,
        })
      }
      // 整份没有的年份（清单比整份新）也算「已知」，否则会一直去请求它。
      for (const year of refs.keys()) if (!loaded.has(year)) loaded.set(year, { entries: [] })
      meta = { isDemo: payload.isDemo, hiddenUnreviewed: payload.hiddenUnreviewed }
      whole = true
      emit()
    })()
    wholePromise = promise
    promise.catch(() => {
      if (wholePromise === promise) wholePromise = null
    })
    return promise
  }

  async function loadShard(ref: ArchiveShardRef): Promise<void> {
    try {
      const boot = takeBoot(holder, ref.url)
      let value: unknown = null
      if (boot) {
        try {
          value = await boot
        } catch {
          value = null
        }
      }
      if (!shardMatchesRef(value, ref)) value = await fetchJson(ref.url)
      if (!shardMatchesRef(value, ref)) throw new Error('archive shard does not match manifest')
      const shard = value as ArchiveShard
      if (shard.entries.some((entry) => shardYearOf(entry) !== ref.year)) throw new Error('archive shard has foreign entries')
      if (whole) return // 整份先到了，分片作废。
      loaded.set(ref.year, {
        entries: shard.entries.map(decodeArchiveEntry),
        gameGenres: shard.gameGenres,
        gameAliases: shard.gameAliases,
      })
      meta = { isDemo: shard.isDemo, hiddenUnreviewed: shard.hiddenUnreviewed }
      emit()
    } catch {
      loaded.delete(ref.year)
      try {
        await loadWhole()
      } catch (error) {
        // 首屏那一年走这里时 `start` 会改成 failed；其余年份失败则标记后台失败，页面据此提示。
        backgroundFailed = true
        emit()
        throw error
      }
    }
  }

  function ensureYear(year: number): Promise<void> {
    const ref = refs.get(year)
    if (!ref || loaded.has(year)) return Promise.resolve()
    const existing = pending.get(year)
    if (existing) return existing
    const promise = loadShard(ref).finally(() => pending.delete(year))
    pending.set(year, promise)
    return promise
  }

  /**
   * 页面正在看这一年时用的入口：第一次立刻取，失败过的按次数退避后再取。
   * 每次失败都会发一份新快照，页面随之重画并再要一次；没有这层间隔，断网或接口报错时
   * 就成了「失败 → 重画 → 立刻再取」的死循环，几秒钟能发出几千个请求。
   */
  function requestYear(year: number): Promise<void> {
    const waiting = requested.get(year)
    if (waiting) return waiting
    const count = failures.get(year) ?? 0
    const promise = (async () => {
      if (count > 0) await new Promise<void>((resolve) => setTimeout(resolve, retryDelayMs(count)))
      try {
        await ensureYear(year)
        failures.delete(year)
        // 还有别的年份没到齐时，「有一部分没载入成功」的提示要留着。
        if (backgroundFailed && build().complete) {
          backgroundFailed = false
          emit()
        }
      } catch (error) {
        failures.set(year, count + 1)
        throw error
      }
    })().finally(() => requested.delete(year))
    requested.set(year, promise)
    return promise
  }

  async function ensureAll(options: { concurrency?: number; nearYear?: number } = {}): Promise<void> {
    const { concurrency = 2, nearYear } = options
    const queue = manifest.shards.map((ref) => ref.year).filter((year) => !loaded.has(year))
    if (nearYear !== undefined) queue.sort((a, b) => Math.abs(a - nearYear) - Math.abs(b - nearYear))
    let failure: unknown = null
    const workers = Array.from({ length: Math.max(1, Math.min(concurrency, queue.length)) }, async () => {
      for (let year = queue.shift(); year !== undefined && !whole; year = queue.shift()) {
        try {
          await ensureYear(year)
        } catch (error) {
          failure = error
          return
        }
      }
    })
    await Promise.all(workers)
    if (failure) {
      if (!whole) {
        backgroundFailed = true
        emit()
      }
      throw failure
    }
    if (backgroundFailed) {
      backgroundFailed = false
      emit()
    }
  }

  function start(initial: { year: number; all: boolean }): Promise<void> {
    if (started) return started
    const promise = (async () => {
      try {
        if (initial.all || !refs.has(initial.year)) await loadWhole()
        else await ensureYear(initial.year)
        status = 'ready'
      } catch {
        status = 'failed'
      }
      emit()
    })()
    started = promise
    return promise
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    ensureYear,
    requestYear,
    ensureAll,
    /** 首屏：`all` 为真（深链带搜索词）直接取整份，否则只取这一年。成功即 `ready`。 */
    start,
    /** 读者点了「再试一次」：不等退避的间隔，马上把缺的年份从眼前这一年开始重取。 */
    retryMissing(nearYear: number): Promise<void> {
      failures.clear()
      backgroundFailed = false
      emit()
      return ensureAll({ concurrency: 2, nearYear })
    },
    /** 失败后重来：清掉失败状态，重新走首屏。 */
    retry(initial: { year: number; all: boolean }): Promise<void> {
      if (status === 'failed') {
        started = null
        status = 'loading'
        emit()
      }
      backgroundFailed = false
      return start(initial)
    },
  }
}
