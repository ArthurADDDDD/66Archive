/**
 * 录播室按年分片：切分/合并必须互逆，分片拼起来必须与整份等价，
 * 任何一片不对劲都要退回整份而不是整页失败。
 *
 * 用真实数据集（与 test-archive-payload 同源），再用假 fetcher 模拟线上各种坏法。
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { archiveManifest, archivePayload, archiveShard } from '../src/lib/archive-data-url'
import { decodeArchivePayload } from '../src/lib/archive-payload'
import { archiveShardBootScript, type ArchiveBootHolder } from '../src/lib/archive-loader'
import { createArchiveShardStore } from '../src/lib/archive-shard-store'
import { initialArchiveView } from '../src/lib/archive-query'
import { mergeArchiveShards, shardMatchesRef, splitArchivePayload } from '../src/lib/archive-shards'

const whole = archivePayload()
const manifest = archiveManifest()
const years = manifest.shards.map((ref) => ref.year)
const latest = years[0]
const oldest = years[years.length - 1]
/** 线上走的是 JSON：值为 undefined 的键会被丢掉，所以「到手的结果」要拿过一遍 JSON 的整份来比。 */
const wire = decodeArchivePayload(JSON.parse(JSON.stringify(whole)))
const json = (value: unknown) => Response.json(value)

/** 假线上：按 URL 返回真实字节；`overrides` 把某些 URL 改成别的样子。 */
function server(overrides: Record<string, () => Response | Promise<Response>> = {}) {
  const calls: string[] = []
  const fetcher = (async (input: RequestInfo | URL) => {
    const url = String(input)
    calls.push(url)
    if (overrides[url]) return overrides[url]()
    if (url === manifest.wholeUrl) return json(whole)
    const ref = manifest.shards.find((item) => item.url === url)
    if (ref) return json(archiveShard(ref.year))
    return new Response('nope', { status: 404 })
  }) as typeof fetch
  return { calls, fetcher }
}
const refOf = (year: number) => manifest.shards.find((ref) => ref.year === year)!

// 大对象一律用 isDeepStrictEqual + assert.ok：断言失败时 assert 会对 1.8 MB 的值做文本 diff，慢到像卡死。
test('split then merge reproduces the whole payload', () => {
  const merged = mergeArchiveShards(splitArchivePayload(whole))
  assert.ok(isDeepStrictEqual(merged, whole))
  assert.ok(manifest.shards.length > 5)
  assert.equal(manifest.shards.reduce((sum, ref) => sum + ref.count, 0), whole.entries.length)
})

test('merged shards decode to the same entries as the whole payload', () => {
  const fromShards = decodeArchivePayload(mergeArchiveShards(years.map((year) => archiveShard(year)!)))
  assert.ok(isDeepStrictEqual(fromShards, decodeArchivePayload(whole)))
})

test('shard tables are the per-year slice of the whole tables', () => {
  for (const year of years) {
    const shard = archiveShard(year)!
    const used = new Set(shard.entries.flatMap((entry) => entry.games.map((game) => game.id)))
    for (const id of Object.keys(shard.gameGenres ?? {})) assert.ok(used.has(id), `${year} genre ${id} unused`)
    for (const id of Object.keys(shard.gameAliases ?? {})) assert.ok(used.has(id), `${year} alias ${id} unused`)
  }
})

test('shard urls are real static paths with a version derived from the shard bytes', () => {
  for (const ref of manifest.shards) {
    const version = createHash('sha256').update(JSON.stringify(archiveShard(ref.year))).digest('hex').slice(0, 12)
    assert.equal(ref.url, `/archive-data/${ref.year}.json?v=${version}`)
  }
  // 整份地址保持 /archive-data.json（nginx 是 location = 精确匹配）。
  assert.match(manifest.wholeUrl, /^\/archive-data\.json\?v=[0-9a-f]{12}$/)
})

test('legacy-format (undecoded) entries still split and decode unchanged', () => {
  const legacy = decodeArchivePayload(whole)
  const shards = splitArchivePayload(legacy as never)
  const back = decodeArchivePayload(mergeArchiveShards(shards))
  assert.ok(isDeepStrictEqual(back.entries, legacy.entries))
})

test('shardMatchesRef rejects another year, a different count and junk', () => {
  const ref = refOf(latest)
  assert.ok(shardMatchesRef(archiveShard(latest), ref))
  assert.ok(!shardMatchesRef(archiveShard(oldest), ref))
  assert.ok(!shardMatchesRef({ ...archiveShard(latest)!, entries: [] }, ref))
  for (const junk of [null, {}, 'x', { year: latest }]) assert.ok(!shardMatchesRef(junk, ref))
})

test('first screen fetches only the requested year', async () => {
  const s = server()
  const store = createArchiveShardStore({ manifest, fetcher: s.fetcher })
  await store.start({ year: oldest, all: false })
  const snap = store.getSnapshot()
  assert.equal(snap.status, 'ready')
  assert.deepEqual(s.calls, [refOf(oldest).url])
  assert.deepEqual([...snap.loadedYears], [oldest])
  assert.equal(snap.entries.length, refOf(oldest).count)
  assert.ok(!snap.complete)
})

test('background fill completes with exactly the whole payload', async () => {
  const s = server()
  const store = createArchiveShardStore({ manifest, fetcher: s.fetcher })
  await store.start({ year: latest, all: false })
  const firstEntry = store.getSnapshot().entries[0]
  await store.ensureAll({ nearYear: latest })
  const snap = store.getSnapshot()
  assert.ok(snap.complete)
  assert.equal(s.calls.length, years.length)
  assert.ok(!s.calls.includes(manifest.wholeUrl))
  const expected = wire
  assert.ok(isDeepStrictEqual(snap.entries, expected.entries))
  assert.ok(isDeepStrictEqual(snap.gameGenres, expected.gameGenres ?? {}))
  assert.ok(isDeepStrictEqual(snap.gameAliases, expected.gameAliases))
  assert.equal(snap.entries.includes(firstEntry), true, 'entry identity stays stable across merges')
})

test('switching to a fetched year needs no request; an unfetched one is requested once', async () => {
  const s = server()
  const store = createArchiveShardStore({ manifest, fetcher: s.fetcher })
  await store.start({ year: latest, all: false })
  await store.ensureYear(latest)
  assert.equal(s.calls.length, 1)
  await Promise.all([store.ensureYear(oldest), store.ensureYear(oldest)])
  assert.equal(s.calls.length, 2)
  assert.ok(store.getSnapshot().loadedYears.has(oldest))
})

test('a search deep link (q) goes straight to the whole payload', async () => {
  const s = server()
  const store = createArchiveShardStore({ manifest, fetcher: s.fetcher })
  await store.start({ year: latest, all: true })
  assert.deepEqual(s.calls, [manifest.wholeUrl])
  assert.ok(store.getSnapshot().complete)
  assert.equal(store.getSnapshot().entries.length, whole.entries.length)
  await store.ensureAll()
  assert.equal(s.calls.length, 1, 'nothing left to fetch')
})

for (const [name, bad] of [
  ['404', () => new Response('x', { status: 404 })],
  ['500', () => new Response('x', { status: 500 })],
  ['broken json', () => new Response('{oops', { status: 200 })],
  ['wrong year', () => json(archiveShard(oldest))],
  ['stale count', () => json({ ...archiveShard(latest)!, entries: archiveShard(latest)!.entries.slice(1) })],
  ['network error', () => { throw new TypeError('fetch failed') }],
] as const) {
  test(`first-screen shard ${name} falls back to the whole payload`, async () => {
    const s = server({ [refOf(latest).url]: bad })
    const store = createArchiveShardStore({ manifest, fetcher: s.fetcher })
    await store.start({ year: latest, all: false })
    const snap = store.getSnapshot()
    assert.equal(snap.status, 'ready')
    assert.ok(snap.complete)
    assert.ok(isDeepStrictEqual(snap.entries, wire.entries))
    assert.ok(s.calls.includes(manifest.wholeUrl))
  })
}

test('a background shard failure falls back to whole and the page ends up complete', async () => {
  const s = server({ [refOf(oldest).url]: () => new Response('x', { status: 404 }) })
  const store = createArchiveShardStore({ manifest, fetcher: s.fetcher })
  await store.start({ year: latest, all: false })
  await store.ensureAll({ nearYear: latest })
  const snap = store.getSnapshot()
  assert.ok(snap.complete)
  assert.equal(snap.status, 'ready')
  assert.ok(isDeepStrictEqual(snap.entries, wire.entries))
  assert.equal(s.calls.filter((url) => url === manifest.wholeUrl).length, 1, 'whole is fetched once, shared')
})

test('shard and whole both failing: first screen fails and retry recovers', async () => {
  let broken = true
  const s = server({
    [refOf(latest).url]: () => (broken ? new Response('x', { status: 503 }) : json(archiveShard(latest))),
    [manifest.wholeUrl]: () => (broken ? new Response('x', { status: 503 }) : json(whole)),
  })
  const store = createArchiveShardStore({ manifest, fetcher: s.fetcher })
  await store.start({ year: latest, all: false })
  assert.equal(store.getSnapshot().status, 'failed')
  broken = false
  await store.retry({ year: latest, all: false })
  assert.equal(store.getSnapshot().status, 'ready')
})

test('after the first screen, a total failure keeps what is shown and flags it', async () => {
  let broken = false
  const s = server({
    [refOf(oldest).url]: () => (broken ? new Response('x', { status: 503 }) : json(archiveShard(oldest))),
    [manifest.wholeUrl]: () => new Response('x', { status: 503 }),
  })
  broken = true
  const store = createArchiveShardStore({ manifest, fetcher: s.fetcher })
  await store.start({ year: latest, all: false })
  await assert.rejects(store.ensureAll({ nearYear: latest }))
  const snap = store.getSnapshot()
  assert.equal(snap.status, 'ready')
  assert.ok(snap.backgroundFailed)
  assert.ok(!snap.complete)
  assert.ok(snap.loadedYears.has(latest))
  assert.ok(snap.entries.length >= refOf(latest).count)
  broken = false
  await store.ensureAll({ nearYear: latest })
  assert.ok(store.getSnapshot().complete)
  assert.ok(!store.getSnapshot().backgroundFailed)
})

test('a page that re-requests its year on every failure backs off instead of hammering, then recovers', async () => {
  let broken = true
  const s = server({
    [refOf(oldest).url]: () => (broken ? new Response('x', { status: 503 }) : json(archiveShard(oldest))),
    [manifest.wholeUrl]: () => new Response('x', { status: 503 }),
  })
  const waits: number[] = []
  const store = createArchiveShardStore({
    manifest,
    fetcher: s.fetcher,
    retryDelayMs: (failures) => { waits.push(failures); return 20 },
  })
  await store.start({ year: latest, all: false })
  // 页面的做法：每来一份新快照就重画一次，还没到手就再要一次。
  const ask = () => { if (!store.getSnapshot().loadedYears.has(oldest)) store.requestYear(oldest).catch(() => {}) }
  store.subscribe(() => setTimeout(ask, 0))
  const before = s.calls.length
  ask()
  await new Promise((resolve) => setTimeout(resolve, 110))
  const attempts = s.calls.length - before
  assert.ok(attempts >= 4 && attempts <= 14, `expected a handful of paced attempts, got ${attempts}`)
  assert.deepEqual(waits.slice(0, 2), [1, 2], 'the wait grows with consecutive failures')
  broken = false
  await new Promise((resolve) => setTimeout(resolve, 80))
  assert.ok(store.getSnapshot().loadedYears.has(oldest), 'recovers by itself once the server is back')
})

test('matching boot prefetch is consumed without a second request; mismatched boot is ignored', async () => {
  const ref = refOf(latest)
  const s = server()
  const holder: ArchiveBootHolder = { __i6i6ArchiveBoot: { url: ref.url, promise: Promise.resolve(archiveShard(latest)) } }
  await createArchiveShardStore({ manifest, fetcher: s.fetcher, holder }).start({ year: latest, all: false })
  assert.deepEqual(s.calls, [])
  assert.equal(holder.__i6i6ArchiveBoot, undefined)

  const s2 = server()
  const stale: ArchiveBootHolder = { __i6i6ArchiveBoot: { url: ref.url, promise: Promise.resolve(archiveShard(oldest)) } }
  const store = createArchiveShardStore({ manifest, fetcher: s2.fetcher, holder: stale })
  await store.start({ year: latest, all: false })
  assert.equal(store.getSnapshot().status, 'ready')
  assert.equal(store.getSnapshot().entries.length, ref.count)
  assert.deepEqual(s2.calls, [ref.url])
})

test('subscribers are notified on every change', async () => {
  const store = createArchiveShardStore({ manifest, fetcher: server().fetcher })
  let notes = 0
  store.subscribe(() => { notes++ })
  await store.start({ year: latest, all: false })
  const afterStart = notes
  assert.ok(afterStart >= 1)
  await store.ensureYear(oldest)
  assert.ok(notes > afterStart)
})

test('retryMissing skips the backoff wait and clears the failure notice', async () => {
  let down = true
  const { fetcher } = server()
  const store = createArchiveShardStore({
    manifest,
    retryDelayMs: () => 60_000,
    fetcher: (async (url: string) => (down && url !== refOf(latest).url ? new Response('', { status: 500 }) : fetcher(url))) as typeof fetch,
  })
  await store.start({ year: latest, all: false })
  await assert.rejects(store.ensureAll())
  assert.equal(store.getSnapshot().backgroundFailed, true)
  down = false
  await store.retryMissing(oldest)
  assert.equal(store.getSnapshot().backgroundFailed, false)
  assert.equal(store.getSnapshot().complete, true)
})

test('initialArchiveView follows the url: y picks the year, q wants everything', () => {
  assert.deepEqual(initialArchiveView('', years), { year: latest, all: false })
  assert.deepEqual(initialArchiveView(`?y=${oldest}&m=3`, years), { year: oldest, all: false })
  assert.deepEqual(initialArchiveView('?y=1999', years), { year: latest, all: false })
  assert.deepEqual(initialArchiveView('?y=abc', years), { year: latest, all: false })
  assert.equal(initialArchiveView(`?y=${oldest}&q=x`, years).all, true)
  assert.equal(initialArchiveView('?p=douyu&alive=1', years).all, false)
})

test('boot script prefetches the same url initialArchiveView will ask for', () => {
  const script = archiveShardBootScript(manifest)
  assert.ok(!script.includes('</script>'))
  for (const [search, expected] of [
    ['', refOf(latest).url],
    [`?y=${oldest}`, refOf(oldest).url],
    ['?y=1999', refOf(latest).url],
    [`?y=${oldest}&q=abc`, manifest.wholeUrl],
    ['?p=douyu', refOf(latest).url],
  ] as const) {
    const fetched: string[] = []
    const holder: ArchiveBootHolder = {}
    runInNewContext(script, {
      window: holder, location: { search }, URLSearchParams, AbortController, setTimeout, clearTimeout,
      fetch: (url: string) => { fetched.push(url); return Promise.resolve(Response.json({})) },
    })
    assert.deepEqual(fetched, [expected], search)
    assert.equal((holder.__i6i6ArchiveBoot as { url: string }).url, expected)
    const view = initialArchiveView(search, years)
    assert.equal(expected, view.all ? manifest.wholeUrl : refOf(view.year).url)
  }
})
