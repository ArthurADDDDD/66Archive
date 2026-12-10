import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import yaml from 'js-yaml'

/**
 * 数据守护：同一份视频投稿被多个条目共用时，每处引用都必须能分辨自己占哪几个分 P，
 * 且不同条目不得指向完全相同的片段（2026-12 核对修过的两类问题，防回退）。
 * 只读 data/entries，不改数据。
 */

export interface RefSource { url: string; label?: string; part_details?: { page: number }[] }
export interface RefEntry { id: string; date: string; sources?: RefSource[] }

/** 同一份投稿的规范化键：去掉查询串/锚点（?p= 等）、A 站 acNNN_P 的分 P 后缀、末尾斜杠。 */
export function videoKey(url: string): string {
  let u: URL
  try { u = new URL(url) } catch { return url }
  const pathname = u.pathname.replace(/\/+$/, '').replace(/^(\/v\/ac\d+)_\d+$/, '$1').replace(/^(\/ac\d+)_\d+$/, '$1')
  return `${u.hostname.replace(/^www\./, '')}${pathname}`
}

/** 引用自带的片段标识：?p= / acNNN_P / label 里的 P 范围 / part_details 页码；全无则返回 null。 */
export function locator(source: RefSource): string | null {
  let pages: number[] | null = null
  try {
    const u = new URL(source.url)
    const p = u.searchParams.get('p')
    const ac = /\/ac\d+_(\d+)\/?$/.exec(u.pathname)
    if (p && /^\d+$/.test(p)) pages = [Number(p)]
    else if (ac) pages = [Number(ac[1])]
  } catch { /* 非法 URL 交给 validate */ }
  if (source.part_details?.length) {
    // part_details 是这场实际占的页；与 ?p= 同时存在时以 part_details 为准（范围更完整）
    pages = source.part_details.map(d => d.page).sort((a, b) => a - b)
  }
  const range = source.label ? /P(\d+)(?:\s*[–\-~～]\s*P?(\d+)(?![.\d]))?/.exec(source.label) : null
  // 「P1-8.14-…」里的 8.14 是日期不是页码：第二个数后紧跟「.」或数字时不当范围
  if (!pages && range) {
    const from = Number(range[1]); const to = range[2] ? Number(range[2]) : from
    pages = Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i)
  }
  if (pages?.length) return `P${pages.join(',')}`
  // 单页录像按页内时刻切分（如「约2:33:30起是这场」）：label 里的时刻+起/前也算片段标识
  const at = source.label ? /(\d{1,2}:\d{2}(?::\d{2})?)\s*(起|前|之前|之后|后|[–\-~～]\s*\d{1,2}:\d{2}(?::\d{2})?)/.exec(source.label) : null
  return at ? `T${at[1]}${at[2].replace(/\s/g, '')}` : null
}

/** 规则 a、b 的检查器，返回错误列表。allow 是显式白名单（见下方 ALLOW）。 */
export function checkSharedRanges(entries: RefEntry[], allow: Record<string, string> = {}): string[] {
  const refs = new Map<string, { entry: RefEntry; source: RefSource }[]>()
  for (const entry of entries) {
    for (const source of entry.sources ?? []) {
      const key = videoKey(source.url)
      refs.set(key, [...(refs.get(key) ?? []), { entry, source }])
    }
  }
  const errors: string[] = []
  for (const [key, list] of refs) {
    if (new Set(list.map(r => r.entry.id)).size < 2) continue
    for (const { entry, source } of list) {
      if (locator(source) === null && !allow[`a|${entry.id}|${key}`]) {
        errors.push(`[a] ${entry.id} 引用共用投稿 ${key} 但没写分 P 范围（label / ?p= / part_details 至少要有一个）`)
      }
    }
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const x = list[i]; const y = list[j]
      if (x.entry.id === y.entry.id || x.entry.date === y.entry.date) continue
      const lx = locator(x.source); const ly = locator(y.source)
      if (lx !== null && lx === ly && !allow[`b|${[x.entry.id, y.entry.id].sort().join('|')}|${key}`]) {
        errors.push(`[b] ${x.entry.id}(${x.entry.date}) 与 ${y.entry.id}(${y.entry.date}) 在 ${key} 上指向完全相同的片段 ${lx}`)
      }
    }
  }
  return errors
}

/** 显式白名单。键：`a|条目id|规范化投稿` 或 `b|条目idA|条目idB(字典序)|规范化投稿`；值写原因。 */
const ALLOW: Record<string, string> = {
  // 目前无例外；新增时写明原因（键格式 a|条目id|规范化URL 或 b|idA|idB|URL）
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const dir = path.join(process.cwd(), 'data', 'entries')
  const entries: RefEntry[] = []
  for (const f of fs.readdirSync(dir).filter(f => /\.ya?ml$/.test(f)).sort()) {
    const parsed = yaml.load(fs.readFileSync(path.join(dir, f), 'utf8'))
    for (const e of Array.isArray(parsed) ? parsed : []) if (e && typeof e === 'object' && 'id' in e) entries.push(e as RefEntry)
  }
  const errors = checkSharedRanges(entries, ALLOW)
  if (errors.length) { console.error(errors.join('\n')); console.error(`\n${errors.length} 处共用来源问题`); process.exit(1) }

  // 最小篡改样例：证明检查器真的会报
  const bad = structuredClone(entries)
  const probe = (mutate: (list: RefEntry[]) => void, tag: string) => {
    const copy = structuredClone(entries); mutate(copy)
    const found = checkSharedRanges(copy, ALLOW).filter(e => e.startsWith(tag))
    assert.ok(found.length > 0, `篡改样例应触发规则 ${tag}`)
  }
  void bad
  const shared = (() => {
    const m = new Map<string, number>()
    for (const e of entries) for (const s of e.sources ?? []) m.set(videoKey(s.url), (m.get(videoKey(s.url)) ?? 0) + 1)
    return m
  })()
  const a = entries.find(e => e.sources?.some(s => (shared.get(videoKey(s.url)) ?? 0) > 1 && locator(s) !== null))!
  probe(list => {
    const e = list.find(x => x.id === a.id)!
    const s = e.sources!.find(s => (shared.get(videoKey(s.url)) ?? 0) > 1 && locator(s) !== null)!
    s.url = s.url.split('?')[0]; delete s.label; delete s.part_details
  }, '[a]')
  probe(list => {
    const e = list.find(x => x.id === a.id)!
    const s = e.sources!.find(s => (shared.get(videoKey(s.url)) ?? 0) > 1 && locator(s) !== null)!
    const other = list.find(x => x.id !== a.id && x.sources?.some(t => videoKey(t.url) === videoKey(s.url)))!
    const t = other.sources!.find(t => videoKey(t.url) === videoKey(s.url))!
    t.url = s.url; t.label = s.label; t.part_details = structuredClone(s.part_details)
    other.date = other.date === e.date ? '1999-01-01' : other.date
  }, '[b]')
  console.log(`shared-source-ranges ok：${entries.length} 条目，${[...shared.values()].filter(n => n > 1).length} 个投稿被多处引用，白名单 ${Object.keys(ALLOW).length} 项`)
}
