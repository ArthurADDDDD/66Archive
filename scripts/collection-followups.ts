/**
 * 采集落盘后的两项自动补全（后台 archive-edit 工作流在条目提交之后调用，尽力而为）：
 *
 * 1. 封面：来源是「一个投稿里的几 P」（url 带 `?p=N`，cover_unreliable）的条目，后台不借整个
 *    投稿的封面——那可能是另一场。这里取这一场自己的画面：在这一段分 P 里挑中间那一 P，用
 *    yt-dlp `--download-sections` 只下它中点前后几秒，ffmpeg 截一帧，存成
 *    `public/images/covers/<id>.jpg`（连同 w360/w720 的 avif/webp 派生文件）。
 *    首帧（pagelist 的 first_frame）多半是开播时的主机桌面或游戏标题菜单，只在截不到中间帧
 *    （没装 yt-dlp/ffmpeg、下载被拒、几处都是黑屏）时退回用它；之前写进去的首帧封面，
 *    下次跑到时会换成中间帧。
 * 2. 游戏时间轴：多游戏场次没有时间轴时，游戏厅只能显示「尚未定位」。如果基准录像每个分 P 的
 *    标题都恰好点名条目里的一款游戏（如「燕云支持dlss5啦_…」「gta6来啦_…」），就按分 P 写一条
 *    `precision: part` + `evidence: part_title` 的时间轴。任何一个分 P 认不出或认出两款，
 *    整场放弃，留给人工——宁可缺，不可错。口径见 docs/game-time.md §2「自动时间轴」。
 *
 * 只处理后台采集新建（contributed_by: collection-review）、近 RECENT_DAYS 天内的条目；
 * 只追加，不改已有的封面或时间轴——唯一的例外是把首帧封面换成中间帧。
 *
 *   npx tsx scripts/collection-followups.ts --entry=2026-11-28-live-02  # 只截这一条的中间帧（不论已有什么封面、不限近 30 天）
 *
 *   npx tsx scripts/collection-followups.ts            # 写入
 *   npx tsx scripts/collection-followups.ts --dry-run  # 只打印
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import yaml from 'js-yaml'
import { EntriesFile, GamesFile, GameTimeline, GameTimelinesFile, type Entry } from '../src/lib/schema'
import { visibleGameIds } from '../src/lib/games'
import { buildCoverVariants } from './entry-covers-optimize'

export const RECENT_DAYS = 30
/** 两款游戏之间、或分 P 之间的录像空档超过它，就不能说基准录像覆盖整场（docs/game-time.md §1）。 */
export const MAX_GAP_SEC = 300

export type PageInfo = { page: number; cid: number; part: string; duration: number; first_frame?: string | null }
type GameTerms = { id: string; terms: string[] }

export function compactText(value: string): string {
  return value.toLowerCase().normalize('NFKC').replace(/[\s\p{P}\p{S}]/gu, '')
}

function termUsable(term: string): boolean {
  return /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(term) ? [...term].length >= 2 : term.length >= 3
}

/** 分 P 标题里录像组写的开始时刻（「…_2026-11-27_19_58_21_…」），读不出返回 null。 */
export function partStartMs(title: string): number | null {
  const m = title.match(/(\d{4})-(\d{2})-(\d{2})[_ T](\d{2})[_:](\d{2})[_:](\d{2})/)
  return m ? Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}+08:00`) : null
}

/** 每个分 P 恰好点名一款游戏时给出按分 P 的环节；否则 null。 */
export function deriveSpans(pages: PageInfo[], games: GameTerms[]): { page: number; game: string }[] | null {
  if (games.length < 2 || pages.length === 0) return null
  const spans: { page: number; game: string }[] = []
  const seen = new Set<string>()
  for (const page of pages) {
    const text = compactText(page.part.replace(/女流66|弹幕版|纯净版/g, ''))
    const hits = games.filter((game) => game.terms.some((term) => text.includes(term)))
    if (hits.length !== 1) return null
    const game = hits[0].id
    seen.add(game)
    if (spans.at(-1)?.game !== game) spans.push({ page: page.page, game })
  }
  // 条目里每款游戏都要在录像里出现；否则这份录像说明不了整场。
  return games.every((game) => seen.has(game.id)) ? spans : null
}

/** 能证明基准录像从 P1 起首尾相接（空档都不超过 MAX_GAP_SEC）才算 complete。 */
export function coverageOf(pages: PageInfo[]): 'complete' | 'unknown' {
  for (let i = 1; i < pages.length; i++) {
    const prev = partStartMs(pages[i - 1].part)
    const next = partStartMs(pages[i].part)
    if (prev === null || next === null) return 'unknown'
    const gap = (next - prev) / 1000 - pages[i - 1].duration
    if (gap > MAX_GAP_SEC || gap < -MAX_GAP_SEC) return 'unknown'
  }
  return pages[0]?.page === 1 && pages.length > 1 ? 'complete' : 'unknown'
}

/** 在条目的 `sources:` 前插入一行 cover，其余文本原样保留。 */
export function insertCover(text: string, entryId: string, url: string): string {
  const lines = text.split('\n')
  const start = lines.findIndex((line) => new RegExp(`^\\s*- id: ${entryId.replace(/[-]/g, '\\-')}\\s*$`).test(line))
  if (start < 0) throw new Error(`找不到条目 ${entryId}`)
  const indent = ' '.repeat(lines[start].length - lines[start].trimStart().length + 2)
  for (let i = start + 1; i < lines.length; i++) {
    if (/^\s*- id: /.test(lines[i]) && lines[i].length - lines[i].trimStart().length < indent.length) break
    if (lines[i].startsWith(`${indent}cover:`)) throw new Error(`条目 ${entryId} 已有封面`)
    if (lines[i] === `${indent}sources:`) {
      lines.splice(i, 0, `${indent}cover: "${url}"`)
      return lines.join('\n')
    }
  }
  throw new Error(`条目 ${entryId} 没有 sources 段`)
}

// ---------------------------------------------------------------- 封面：中间帧

/** 太短的分 P 多半是断线重连留下的几十秒碎片，不拿来截封面。 */
export const MIN_COVER_PART_SEC = 600
/** 下中点前后各这么多秒，截正中那一帧。 */
export const CLIP_HALF_SEC = 3
/** 中点是黑屏/转场时依次换这几处。 */
export const FRAME_FRACTIONS = [0.5, 0.35, 0.65] as const

/** 首帧封面的地址形状（B 站 storyff 的 `*_firsti.jpg`）。 */
export function isFirstFrameCover(cover: string | undefined): boolean {
  return !!cover && /\/bfs\/storyff\/[^/]+_firsti\.jpg$/i.test(cover)
}

/**
 * 首帧封面什么时候可以换成中间帧：只有它是「分段来源截不到中间帧时的兜底」才换。
 * 条目挂着整份投稿（不带 `?p=`）的 B 站录像时，首帧是「单场多 P 用这一场第一 P 首帧」
 * 的正式封面，不要被同一条目里别家搬运的分段来源换掉。
 */
export function firstFrameIsFallback(sourceUrls: string[]): boolean {
  return !sourceUrls.some((url) => {
    const b = bilibiliSource(url)
    return b !== null && b.page === null
  })
}

/**
 * 这一段分 P 里截哪一 P：去掉太短的碎片后取中间那一 P；全是碎片就取最长的。
 * `slice` 是这一场在投稿里占的页码（来源的 part_details，或只有 `?p=N` 那一页）。
 */
export function pickCoverPage(pages: PageInfo[], slice: number[]): PageInfo | null {
  const inSlice = slice.map((n) => pages.find((p) => p.page === n)).filter((p): p is PageInfo => !!p)
  if (inSlice.length === 0) return null
  const long = inSlice.filter((p) => p.duration >= MIN_COVER_PART_SEC)
  if (long.length === 0) return [...inSlice].sort((a, b) => b.duration - a.duration)[0]
  return long[Math.floor((long.length - 1) / 2)]
}

/** 依次尝试的下载区间（秒）：中点、35%、65% 前后各 CLIP_HALF_SEC 秒，夹在分 P 时长之内、去重。 */
export function clipWindows(durationSec: number): [number, number][] {
  const out: [number, number][] = []
  for (const fraction of FRAME_FRACTIONS) {
    const mid = Math.round(durationSec * fraction)
    const start = Math.max(0, Math.min(mid - CLIP_HALF_SEC, durationSec - 2 * CLIP_HALF_SEC))
    if (!out.some(([s]) => s === start)) out.push([start, start + 2 * CLIP_HALF_SEC])
  }
  return out
}

/** 32×18 灰度像素的标准差太小，就是黑屏/纯色转场。 */
export function isFlatFrame(gray: Uint8Array, threshold = 12): boolean {
  if (gray.length === 0) return true
  let sum = 0
  for (const v of gray) sum += v
  const mean = sum / gray.length
  let sq = 0
  for (const v of gray) sq += (v - mean) ** 2
  return Math.sqrt(sq / gray.length) < threshold
}

/** 把条目已有的 cover 一行换掉，其余文本原样保留。 */
export function replaceCover(text: string, entryId: string, url: string): string {
  const lines = text.split('\n')
  const start = lines.findIndex((line) => new RegExp(`^\\s*- id: ${entryId.replace(/[-]/g, '\\-')}\\s*$`).test(line))
  if (start < 0) throw new Error(`找不到条目 ${entryId}`)
  const indent = ' '.repeat(lines[start].length - lines[start].trimStart().length + 2)
  for (let i = start + 1; i < lines.length; i++) {
    if (/^\s*- id: /.test(lines[i]) && lines[i].length - lines[i].trimStart().length < indent.length) break
    if (lines[i].startsWith(`${indent}cover:`)) {
      lines[i] = `${indent}cover: "${url}"`
      return lines.join('\n')
    }
  }
  throw new Error(`条目 ${entryId} 没有 cover 行`)
}

function toolAvailable(command: string, args: string[]): boolean {
  const result = spawnSync(command, args, { stdio: 'ignore' })
  return result.status === 0
}

/**
 * 截这一 P 中间的一帧写到 `outFile`（960 宽 jpg）。几处都失败或都是黑屏时返回 null，不抛。
 * yt-dlp 只下 CLIP_HALF_SEC×2 秒（720p 约 200 KB），整场录像不落地。
 */
export function captureMidFrame(bvid: string, page: PageInfo, outFile: string): { at: number } | null {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cover-'))
  try {
    for (const [start, end] of clipWindows(page.duration)) {
      for (const name of fs.readdirSync(dir)) fs.rmSync(path.join(dir, name), { force: true })
      const dl = spawnSync('yt-dlp', [
        '-q', '--no-warnings', '--no-playlist', '--no-part',
        '-f', 'bv*[height<=720][vcodec^=avc]/bv*[height<=720]/bv*',
        '--download-sections', `*${start}-${end}`,
        '-o', path.join(dir, 'clip.%(ext)s'),
        `https://www.bilibili.com/video/${bvid}?p=${page.page}`,
      ], { encoding: 'utf8', timeout: 120_000 })
      const clip = fs.readdirSync(dir).find((name) => name.startsWith('clip.'))
      if (dl.status !== 0 || !clip) {
        console.warn(`  ${bvid} P${page.page} ${start}s 下载失败：${(dl.stderr || dl.error?.message || '').trim().split('\n').at(-1) ?? ''}`)
        continue
      }
      const input = path.join(dir, clip)
      const gray = spawnSync('ffmpeg', ['-v', 'error', '-ss', String(CLIP_HALF_SEC), '-i', input, '-frames:v', '1',
        '-vf', 'scale=32:18,format=gray', '-f', 'rawvideo', '-'], { timeout: 60_000 })
      if (gray.status !== 0 || isFlatFrame(new Uint8Array(gray.stdout))) continue
      const shot = spawnSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(CLIP_HALF_SEC), '-i', input, '-frames:v', '1',
        '-vf', 'scale=960:-2', '-q:v', '3', outFile], { timeout: 60_000 })
      if (shot.status === 0 && fs.existsSync(outFile)) return { at: start + CLIP_HALF_SEC }
    }
    return null
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

export function timelineYaml(t: GameTimeline): string {
  const out = [
    `- entry: ${t.entry}`,
    `  basis: ${t.basis}`,
    `  coverage: ${t.coverage}`,
    `  reviewed: '${t.reviewed}'`,
    ...(t.note ? [`  note: ${JSON.stringify(t.note)}`] : []),
    '  parts:',
    ...t.parts.flatMap((p) => [`  - page: ${p.page}`, `    id: ${p.id}`, `    duration_sec: ${p.duration_sec}`]),
    '  spans:',
    ...t.spans.flatMap((s) => [
      `  - page: ${s.page}`,
      `    at: ${s.at}`,
      `    game: ${s.game}`,
      `    precision: ${s.precision}`,
      `    evidence: ${s.evidence}`,
    ]),
  ]
  return `${out.join('\n')}\n`
}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36'

async function pagelist(bvid: string): Promise<PageInfo[]> {
  const res = await fetch(`https://api.bilibili.com/x/player/pagelist?bvid=${bvid}`, {
    headers: { 'User-Agent': UA, Referer: 'https://www.bilibili.com/' },
  })
  const body = (await res.json()) as { code: number; data?: PageInfo[] }
  if (body.code !== 0 || !Array.isArray(body.data)) throw new Error(`pagelist ${bvid} 返回 ${body.code}`)
  return body.data
}

function bilibiliSource(url: string): { bvid: string; page: number | null } | null {
  const m = url.match(/bilibili\.com\/video\/(BV[0-9A-Za-z]{10})(?:\/)?(?:\?p=(\d+))?$/)
  return m ? { bvid: m[1], page: m[2] ? Number(m[2]) : null } : null
}

async function main() {
  const dryRun = process.argv.includes('--dry-run')
  const only = process.argv.find((arg) => arg.startsWith('--entry='))?.slice('--entry='.length) || null
  const root = process.cwd()
  const coverDir = path.join(root, 'public', 'images', 'covers')
  const canCapture = toolAvailable('yt-dlp', ['--version']) && toolAvailable('ffmpeg', ['-version'])
  if (!canCapture) console.warn('没有 yt-dlp 或 ffmpeg：封面只能退回首帧')
  const data = path.join(root, 'data')
  const entryDir = path.join(data, 'entries')
  const games = GamesFile.parse(yaml.load(fs.readFileSync(path.join(data, 'games.yaml'), 'utf8')))
  const timelinePath = path.join(data, 'game-timelines.yaml')
  const timelines = GameTimelinesFile.parse(yaml.load(fs.readFileSync(timelinePath, 'utf8')) ?? [])
  const withTimeline = new Set(timelines.map((t) => t.entry))
  const termsById = new Map(games.map((g) => [g.id, [g.name, ...(g.aliases ?? [])].map(compactText).filter(termUsable)]))
  const today = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10)
  const since = new Date(Date.now() - RECENT_DAYS * 86400_000).toISOString().slice(0, 10)

  const files = fs.readdirSync(entryDir).filter((f) => /\.ya?ml$/.test(f)).sort()
  const cache = new Map<string, PageInfo[]>()
  const pages = async (bvid: string) => {
    if (!cache.has(bvid)) {
      cache.set(bvid, await pagelist(bvid))
      await new Promise((r) => setTimeout(r, 1500))
    }
    return cache.get(bvid)!
  }
  const newTimelines: string[] = []
  let covers = 0

  for (const file of files) {
    const full = path.join(entryDir, file)
    let text = fs.readFileSync(full, 'utf8')
    const entries: Entry[] = EntriesFile.parse(yaml.load(text) ?? [])
    let changed = false
    for (const entry of entries) {
      if (only ? entry.id !== only : entry.contributed_by !== 'collection-review' || entry.type !== 'live' || entry.date < since) continue
      const replays = entry.sources.filter((s) => s.kind === 'replay' && s.status === 'alive' && bilibiliSource(s.url))

      // ---- 封面：只补投稿分段来源。先截这一段中间那一 P 的中间帧；截不到、又没有封面时退回首帧。
      // 整份投稿来源给的首帧封面是正式封面，不在这里换（firstFrameIsFallback）。
      const wantsCover = only !== null || !entry.cover
        || (isFirstFrameCover(entry.cover) && firstFrameIsFallback(replays.map((s) => s.url)))
      const segment = replays
        .map((s) => ({ s, b: bilibiliSource(s.url)! }))
        .find(({ b }) => b.page !== null)
      if (wantsCover && segment) {
        try {
          const list = await pages(segment.b.bvid)
          const slice = segment.s.part_details?.map((part) => part.page) ?? [segment.b.page!]
          let done = false
          const chosen = canCapture ? pickCoverPage(list, slice) : null
          if (chosen) {
            const local = `/images/covers/${entry.id}.jpg`
            const outFile = path.join(coverDir, `${entry.id}.jpg`)
            const shot = dryRun ? null : captureMidFrame(segment.b.bvid, chosen, outFile)
            if (shot) {
              const variants = await buildCoverVariants(outFile)
              text = entry.cover ? replaceCover(text, entry.id, local) : insertCover(text, entry.id, local)
              changed = true
              covers += 1
              done = true
              console.log(`封面 ${entry.id} ← ${segment.b.bvid} P${chosen.page} ${shot.at}s 中间帧（${variants.length} 个派生文件）`)
            } else if (dryRun) {
              console.log(`[dry-run] 封面 ${entry.id} 会截 ${segment.b.bvid} P${chosen.page} 的中间帧`)
              done = true
            }
          }
          if (!done && !entry.cover) {
            const first = list.find((p) => p.page === segment.b.page)
            if (first?.first_frame) {
              text = insertCover(text, entry.id, first.first_frame.replace(/^https:/, 'http:'))
              changed = true
              covers += 1
              console.log(`封面 ${entry.id} ← ${segment.b.bvid} P${first.page} 首帧（没截到中间帧）`)
            }
          }
        } catch (err) {
          console.warn(`封面 ${entry.id} 跳过：${(err as Error).message}`)
        }
      }
      if (only) continue

      // ---- 时间轴：多游戏、还没有时间轴、整投稿来源的分 P 标题逐个点名游戏
      const visible = visibleGameIds(entry.games)
      if (visible.length < 2 || withTimeline.has(entry.id)) continue
      const terms = visible.map((id) => ({ id, terms: termsById.get(id) ?? [] }))
      for (const source of replays) {
        const b = bilibiliSource(source.url)!
        if (b.page !== null) continue
        let list: PageInfo[]
        try {
          list = await pages(b.bvid)
        } catch (err) {
          console.warn(`时间轴 ${entry.id} 跳过 ${b.bvid}：${(err as Error).message}`)
          continue
        }
        const spans = deriveSpans(list, terms)
        if (!spans) continue
        const timeline = GameTimeline.parse({
          entry: entry.id,
          basis: source.url,
          coverage: coverageOf(list),
          reviewed: today,
          note: '自动：分 P 标题逐个写明了游戏（scripts/collection-followups.ts），只到分 P 精度，未经人工核对。',
          parts: list.map((p) => ({ page: p.page, id: p.cid, duration_sec: p.duration })),
          spans: spans.map((s) => ({ page: s.page, at: '00:00:00', game: s.game, precision: 'part', evidence: 'part_title' })),
        })
        newTimelines.push(timelineYaml(timeline))
        withTimeline.add(entry.id)
        console.log(`时间轴 ${entry.id} ← ${b.bvid}：${spans.map((s) => `P${s.page} ${s.game}`).join('，')}（${timeline.coverage}）`)
        break
      }
    }
    if (changed && !dryRun) fs.writeFileSync(full, text)
  }

  if (newTimelines.length && !dryRun) {
    const existing = fs.readFileSync(timelinePath, 'utf8')
    fs.writeFileSync(timelinePath, `${existing.endsWith('\n') ? existing : `${existing}\n`}${newTimelines.join('')}`)
  }
  console.log(`${dryRun ? '[dry-run] ' : ''}补封面 ${covers} 条，新时间轴 ${newTimelines.length} 条`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err)
    process.exit(1)
  })
}
