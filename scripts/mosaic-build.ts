/**
 * 照片马赛克（画廊的拼图模块、/mosaic/ 页）的构建期素材。
 *
 * 素材 = 所有有封面的公开条目（封面按地址去重，留最早的那条）+ 画廊里所有不隐藏的照片。
 * 每张切成 64px 方块，按档案日期排好，撒进预先算好的像素字形（scripts/mosaic/glyph-masks.json）。
 * 新收录的条目、照片在下一次构建时自动进来；拼图下方的收录数取画廊全直播合集的张数，也跟着变。
 *
 * 输出（public/mosaic/，不进仓库）：
 *   atlas-<hash8>-<n>.webp   2048² 图集，每张 1024 块；手机版用到的那部分排在最前面
 *   data.json                每块的 id、日期、标题、类型、站内链接、预览图地址、宽高比，
 *                            两套字形格子（桌面一行「女流66」、手机一个大大的「6」）
 *                            与每格日期，以及 nights
 *
 * 首页最后一幕天上的名字另有一份（sky.json + sky-<hash8>-N.webp，见 src/lib/hill-word.ts）：素材是同一批、一张不少，
 * 和 data.json 一起重新生成。字形是网站标题的像素字，一格四张照片，块大、格子少，所以每格轮着换；
 * 偏暗的提亮——原来那些有一半偏暗、几乎没颜色，缩小了压在夜空上是一片灰。
 *
 * 远程封面缩小后缓存在 .cache/mosaic-tiles/<sha1(地址)>.webp（不进仓库，CI 用 actions/cache 保存）。
 * 先查这份缓存，再查旧版 Python 脚本留下的 demos/mosaic/.cache/covers/（存在时），都没有才联网。
 *
 * 这一步**绝不能让整站构建失败**：素材不足、网络失败只打印警告，退化成图更少的马赛克；
 * 素材少于 MIN_ITEMS 张时不生成（并删掉旧的 data.json），拼图显示「暂时没有加载成功」并给回全直播合集的链接。
 *
 * 用法：
 *   npm run mosaic:build                   # 默认会联网补下缺的封面
 *   MOSAIC_FETCH=0 npm run mosaic:build    # 不联网，只用缓存和仓库里的本地图
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { getPublicDataset } from '../src/lib/data'
import { getGalleryPhotos } from '../src/lib/gallery-photos-manifest'
import { galleryPhotoLabel, galleryThumbSources } from '../src/lib/gallery-photos'
import { entryCoverSources } from '../src/lib/entry-covers'
import { proxyImage } from '../src/lib/platforms'
import { flipKey, NAME, share, SIDE, type NameShape } from '../src/lib/hill-word'

const ROOT = process.cwd()
const PUBLIC = path.join(ROOT, 'public')
const OUT_DIR = path.join(PUBLIC, 'mosaic')
const CACHE_DIR = path.join(ROOT, '.cache/mosaic-tiles')
/** 旧版 Python 脚本（demos/mosaic/tools/fetch_covers.py）的下载缓存：480w 原图，文件名 sha1(下载地址)[:16] */
const LEGACY_CACHE_DIR = path.join(ROOT, 'demos/mosaic/.cache/covers')
const GLYPH_FILE = path.join(ROOT, 'scripts/mosaic/glyph-masks.json')
const FAILED_FILE = path.join(CACHE_DIR, 'failed.json')
/** 上次生成时的输入指纹；放在 public/ 之外，免得被导出到站上 */
const STAMP_FILE = path.join(ROOT, '.cache/mosaic-build.stamp')

/** 改了生成逻辑就加一，让旧的输出作废 */
const BUILD_VERSION = 7
const TILE = 64
const ATLAS = 2048
const PER_ROW = ATLAS / TILE
const PER_ATLAS = PER_ROW * PER_ROW
const ATLAS_QUALITY = 70
/** 天上那一份：块大，图要清楚一点 */
const SKY_QUALITY = 78
/** 提亮以后，每张照片大致落在这个亮度 */
const SKY_LIGHT = 0.5
const SKY_VIVID = 1.18
/** 缓存里存的缩小图：短边 96px，保留原比例（卡片按比例显示要用） */
const SMALL = 96
const MIN_ITEMS = 200
const SEED = 66
/**
 * 手机一个大大的「6」，和桌面一样装下全部图（站长 12-16）。格子因此小（375 宽手机约 4px/格），
 * 靠捏合放大看清；下面两个数只用来在构建日志里报每格多大：
 * 375 宽减去两侧安全边距（--page-pad = 13vw）约 277px 宽，可用高度取 812 减去页面上下的控件约 200px。
 */
const MOBILE_AVAIL_W = 375 - 2 * 375 * 0.13
const MOBILE_AVAIL_H = 812 - 200
const FETCH_CONCURRENCY = 4
const FETCH_TIMEOUT_MS = 15_000
/** 连续这么多张 403/412 就当成被风控，余下全部跳过 */
const BLOCK_LIMIT = 20
/** 下载总时长上限（秒），超过就把余下的跳过，免得拖住整站构建 */
const FETCH_BUDGET_MS = (Number(process.env.MOSAIC_FETCH_BUDGET_SEC) || 480) * 1000
/** 确认不存在（404/410）或下回来解不开的地址，这么久之内不再重试 */
const GONE_RETRY_MS = 7 * 24 * 3600 * 1000
/** -2 = 下载成功但不是能解码的图片 */
const GONE = new Set([404, 410, -2])
const FETCH_ENABLED = process.env.MOSAIC_FETCH !== '0'
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36'

type Kind = 'live' | 'video' | 'photo'

type Candidate = {
  /** 稳定键：g:<照片 id> / e:<条目 id> */
  key: string
  id: string
  /** 原样的日期字符串（照片可能只有年份，或带「（发布日）」之类的注记） */
  date: string
  title: string
  kind: Kind
  href: string
  preview: string
  local?: string
  remote?: { raw: string; norm: string; cacheFile: string; legacyFile: string }
  /** 全直播合集切片里的那一格：file 是整张切片，index 是它在切片里的序号（按行，每行 cols 格） */
  wall?: WallCrop
}

type WallCrop = { file: string; index: number; cols: number; rows: number; sheet: number }
/** 预览卡的本站备份图：全直播合集的高清切片（avif）与轻量切片（webp），按 WallCrop.sheet 取 */
type WallSheet = { hd: string; lite: string; rows: number }
type TileSource = { file: string; small: boolean; crop?: WallCrop }

type GlyphLevel = { rows: number; w: number; h: number; count: number; bits: string }

type Layout = {
  cols: number
  rows: number
  count: number
  duplicates: number
  unused: number
  cells: number[]
  days: number[]
}

const sha1 = (input: string | Buffer) => crypto.createHash('sha1').update(input).digest('hex')
const exists = (file: string) => fs.existsSync(file)
const kb = (bytes: number) => `${Math.round(bytes / 1024)} KB`

function warn(message: string) {
  console.warn(`mosaic: ⚠ ${message}`)
}

// ---------- 随机数（固定种子，同样输入产出同样结果） ----------

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
type Rng = ReturnType<typeof mulberry32>

function shuffle<T>(arr: T[], rng: Rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

function sample<T>(arr: readonly T[], k: number, rng: Rng): T[] {
  return shuffle([...arr], rng).slice(0, k)
}

// ---------- 日期 ----------

const EPOCH = Date.UTC(2010, 0, 1)
const FULL_DATE = /^\d{4}-\d{2}-\d{2}$/

/** 2010-01-01 起的天数。只有年份按 7 月 1 日、只有年月按 1 日（只用来排先后，不显示）。 */
function dayNumber(date: string): number | null {
  const nums = (date.match(/\d+/g) ?? []).slice(0, 3).map(Number)
  if (nums.length === 0) return null
  const [y, m, d] = nums.length === 1 ? [nums[0], 7, 1] : [nums[0], nums[1], nums[2] ?? 1]
  if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null
  return Math.round((Date.UTC(y, m - 1, d) - EPOCH) / 86_400_000)
}

// ---------- 素材清单 ----------

const isHdslb = (url: string) => {
  try {
    return /(^|\.)hdslb\.com$/i.test(new URL(url).hostname)
  } catch {
    return false
  }
}

/** 封面地址归一：与 lib/platforms.ts 的 proxyImage 同一套（https、i1/i2 归到 i0），再去掉 B 站图床的缩略参数 */
function normalizeRemote(raw: string) {
  let url = raw.trim()
  if (url.startsWith('//')) url = `https:${url}`
  url = url
    .replace(/^http:\/\/((?:[a-z0-9-]+\.)?hdslb\.com)\//i, 'https://$1/')
    .replace(/^http:\/\//i, 'https://')
    .replace(/^https:\/\/i\d+\.hdslb\.com\//i, 'https://i0.hdslb.com/')
  if (isHdslb(url)) url = url.split('@')[0]
  return url
}

/** B 站图床按宽度取小图（只给宽度，保留原比例）；其他图床取原图再缩 */
function fetchUrlOf(norm: string) {
  return isHdslb(norm) ? `${norm}@240w.webp` : norm
}

/** 旧缓存的文件名：复刻 demos/mosaic/tools/sources.py 的 remote_fetch_url + sha1[:16] */
function legacyCacheName(raw: string) {
  let url = raw.trim()
  if (url.startsWith('//')) url = `https:${url}`
  url = url.replace('http://', 'https://')
  const host = url.split('/')[2] ?? ''
  if (host.endsWith('hdslb.com') && !url.includes('@')) url += '@480w.webp'
  return sha1(url).slice(0, 16)
}

/** 站内本地图：/a/b.jpg?v=1 → public/a/b.jpg（不存在返回 null） */
function localFile(url: string) {
  const file = path.join(PUBLIC, url.split(/[?#]/)[0].replace(/^\/+/, ''))
  return exists(file) ? file : null
}

/** srcset 里取 720w 那一档，且文件真的存在；否则 null */
function pick720(srcset: string | undefined) {
  const hit = srcset?.split(',').map((part) => part.trim()).find((part) => part.endsWith(' 720w'))
  if (!hit) return null
  const url = hit.slice(0, -' 720w'.length).trim()
  return localFile(url) ? url : null
}

/** 全直播合集清单：每条的 id 和它在哪张切片的第几格（用轻量版 webp 切片，与合集首屏同一张图） */
function readLiveWall(): { tiles: { id: string; crop: WallCrop }[]; cols: number; sheets: WallSheet[] } | null {
  const manifestFile = path.join(PUBLIC, 'gallery', 'live-wall', 'index.json')
  if (!exists(manifestFile)) return null
  const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8')) as {
    cols: number
    slices: { hd: string; liteWebp?: string; lite: string; first: number; count: number }[]
    tiles: [string, ...unknown[]][]
  }
  const out: { id: string; crop: WallCrop }[] = []
  const sheets: WallSheet[] = []
  for (const slice of manifest.slices) {
    const lite = slice.liteWebp ?? slice.lite
    const file = localFile(lite)
    if (!file) continue
    const rows = Math.ceil(slice.count / manifest.cols)
    const sheet = sheets.length
    sheets.push({ hd: localFile(slice.hd) ? slice.hd : lite, lite, rows })
    for (let i = 0; i < slice.count; i++) {
      const tile = manifest.tiles[slice.first + i]
      if (tile) out.push({ id: tile[0], crop: { file, index: i, cols: manifest.cols, rows, sheet } })
    }
  }
  return out.length ? { tiles: out, cols: manifest.cols, sheets } : null
}

/** 预览卡备份图用的切片表（collect 读合集时填上；合集没生成就是 null） */
let wallInfo: { cols: number; sheets: WallSheet[] } | null = null

function collect(): { candidates: Candidate[]; lastEntryDate: string | null; photos: number; entries: number } {
  const candidates: Candidate[] = []

  // 画廊照片：getGalleryPhotos 已经滤掉隐藏的
  let photos = 0
  for (const photo of getGalleryPhotos()) {
    const file = localFile(photo.src)
    if (!file) continue
    const preview = pick720(galleryThumbSources(photo.thumb)?.webp) ?? (localFile(photo.thumb) ? photo.thumb : photo.src)
    candidates.push({
      key: `g:${photo.id}`,
      id: photo.id,
      date: String(photo.date ?? photo.year ?? ''),
      title: galleryPhotoLabel(photo),
      kind: 'photo',
      href: `/gallery/?photo=${encodeURIComponent(photo.id)}`,
      preview,
      local: file,
    })
    photos++
  }

  // 条目：与画廊「全直播合集」同一批、同一张画面（每条一格，不因共用封面而合并），
  // 数字因此和合集对得上。合集还没生成过时退回旧办法：按条目封面，同一张封面只留最早的那条。
  const entries = getPublicDataset().entries
  const lastEntryDate = entries.map((e) => e.date).filter((d) => FULL_DATE.test(d)).sort().at(-1) ?? null
  const byId = new Map(entries.map((e) => [e.id, e]))
  let entryCount = 0
  const coverPreview = (raw: string | undefined) => {
    const cover = raw?.trim()
    if (!cover) return ''
    if (cover.startsWith('/') && !cover.startsWith('//')) return localFile(cover) ? (pick720(entryCoverSources(cover)?.webp) ?? cover) : ''
    return proxyImage(cover, 480) ?? normalizeRemote(cover)
  }
  const wall = readLiveWall()
  if (wall) {
    wallInfo = { cols: wall.cols, sheets: wall.sheets }
    for (const tile of wall.tiles) {
      const entry = byId.get(tile.id)
      if (!entry) continue // 已隐藏或已不在档案里：合集那边也不出格子
      candidates.push({
        key: `e:${entry.id}`,
        id: entry.id,
        date: entry.date,
        title: entry.title,
        kind: entry.type,
        href: `/e/${entry.id}/`,
        // 预览卡的大图用条目封面；没有封面的，卡片上就是这一格本身
        preview: coverPreview(entry.cover),
        wall: tile.crop,
      })
      entryCount++
    }
    return { candidates, lastEntryDate, photos, entries: entryCount }
  }
  const covered = entries
    .filter((e) => e.cover && e.cover.trim())
    .sort((a, b) => (a.date === b.date ? a.id.localeCompare(b.id) : a.date.localeCompare(b.date)))
  const seen = new Set<string>()
  for (const entry of covered) {
    const raw = entry.cover!.trim()
    const isLocal = raw.startsWith('/') && !raw.startsWith('//')
    const dedupe = isLocal ? raw.split(/[?#]/)[0] : normalizeRemote(raw)
    if (seen.has(dedupe)) continue
    seen.add(dedupe)
    const base = {
      key: `e:${entry.id}`,
      id: entry.id,
      date: entry.date,
      title: entry.title,
      kind: entry.type,
      href: `/e/${entry.id}/`,
    }
    if (isLocal) {
      const file = localFile(raw)
      if (!file) continue
      candidates.push({ ...base, preview: pick720(entryCoverSources(raw)?.webp) ?? raw, local: file })
    } else {
      const norm = dedupe
      candidates.push({
        ...base,
        preview: proxyImage(raw, 480) ?? norm,
        remote: {
          raw,
          norm,
          cacheFile: path.join(CACHE_DIR, `${sha1(norm)}.webp`),
          legacyFile: path.join(LEGACY_CACHE_DIR, legacyCacheName(raw)),
        },
      })
    }
    entryCount++
  }
  return { candidates, lastEntryDate, photos, entries: entryCount }
}

// ---------- 图片处理 ----------

/** 任意图 → 短边 SMALL 的 webp（纠正方向、透明处垫白），返回尺寸 */
async function toSmall(input: Buffer | string) {
  const { data, info } = await sharp(input, { failOn: 'none' })
    .rotate()
    .flatten({ background: { r: 255, g: 255, b: 255 } })
    .resize({ width: SMALL, height: SMALL, fit: 'outside', withoutEnlargement: true })
    .webp({ quality: 90 })
    .toBuffer({ resolveWithObject: true })
  return { data, width: info.width, height: info.height }
}

/** 缩小图 → 64×64 RGB 方块。竖图偏上取景，人像的脸更容易留在方块里（与旧版 build.py 一致）。 */
async function toTile(small: Buffer | string, width: number, height: number) {
  const side = Math.min(width, height)
  const left = Math.floor((width - side) / 2)
  const top = height > width * 1.1 ? Math.floor((height - side) * 0.32) : Math.floor((height - side) / 2)
  const { data, info } = await sharp(small)
    .extract({ left, top, width: side, height: side })
    .resize(TILE, TILE, { kernel: 'lanczos3' })
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true })
  if (info.channels !== 3 || data.length !== TILE * TILE * 3) throw new Error(`unexpected tile ${info.width}x${info.height}x${info.channels}`)
  return data
}

async function writeAtomic(file: string, data: Buffer | string) {
  const tmp = `${file}.${process.pid}.tmp`
  await fsp.writeFile(tmp, data)
  await fsp.rename(tmp, file)
}

async function pool<T>(items: T[], size: number, fn: (item: T) => Promise<void>) {
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) await fn(items[next++])
    }),
  )
}

// ---------- 下载 ----------

type FailedMap = Record<string, { status: number; at: number }>

function readFailed(): FailedMap {
  try {
    return JSON.parse(fs.readFileSync(FAILED_FILE, 'utf8')) as FailedMap
  } catch {
    return {}
  }
}

async function fetchOnce(url: string): Promise<{ buf: Buffer | null; status: number }> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { 'User-Agent': UA, Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8' },
      redirect: 'follow',
    })
    if (!res.ok) return { buf: null, status: res.status }
    const buf = Buffer.from(await res.arrayBuffer())
    return buf.length > 200 ? { buf, status: res.status } : { buf: null, status: -1 }
  } catch {
    return { buf: null, status: 0 }
  }
}

type FetchStats = { downloaded: number; failed: number; blocked: number; overBudget: number; gone: number }

async function downloadMissing(todo: Candidate[]): Promise<FetchStats> {
  const stats: FetchStats = { downloaded: 0, failed: 0, blocked: 0, overBudget: 0, gone: 0 }
  if (todo.length === 0) return stats
  const failed = readFailed()
  const started = Date.now()
  let consecutiveBlocked = 0
  let blocked = false
  let done = 0
  const queue = todo.filter((item) => {
    const prev = failed[item.remote!.norm]
    if (prev && GONE.has(prev.status) && Date.now() - prev.at < GONE_RETRY_MS) {
      stats.gone++
      return false
    }
    return true
  })
  console.log(`mosaic: 下载 ${queue.length} 张缺的封面（并发 ${FETCH_CONCURRENCY}）…`)

  await pool(queue, FETCH_CONCURRENCY, async (item) => {
    const remote = item.remote!
    if (blocked) {
      stats.blocked++
      return
    }
    if (Date.now() - started > FETCH_BUDGET_MS) {
      stats.overBudget++
      return
    }
    const url = fetchUrlOf(remote.norm)
    let result = await fetchOnce(url)
    if (!result.buf && result.status !== 404 && result.status !== 410) result = await fetchOnce(url)
    let ok = false
    if (result.buf) {
      try {
        const small = await toSmall(result.buf)
        await writeAtomic(remote.cacheFile, small.data)
        ok = true
      } catch {
        result.status = -2
      }
    }
    if (ok) {
      consecutiveBlocked = 0
      delete failed[remote.norm]
      stats.downloaded++
    } else {
      stats.failed++
      failed[remote.norm] = { status: result.status, at: Date.now() }
      if (result.status === 403 || result.status === 412) {
        consecutiveBlocked++
        if (consecutiveBlocked >= BLOCK_LIMIT && !blocked) {
          blocked = true
          warn(`连续 ${BLOCK_LIMIT} 张返回 403/412，停止下载，余下全部跳过`)
        }
      } else {
        consecutiveBlocked = 0
      }
    }
    done++
    if (done % 100 === 0) console.log(`mosaic:   ${done}/${queue.length}（成功 ${stats.downloaded}、失败 ${stats.failed}）`)
  })

  if (stats.overBudget) warn(`下载超过 ${FETCH_BUDGET_MS / 1000} 秒，余下 ${stats.overBudget} 张跳过`)
  try {
    await writeAtomic(FAILED_FILE, JSON.stringify(failed))
  } catch {
    // 失败记录只是省得反复重试，写不进去不影响结果
  }
  return stats
}

// ---------- 字形与版式 ----------

function readGlyphs(): { desktop: GlyphLevel[]; mobile: GlyphLevel[]; hash: string } {
  const raw = fs.readFileSync(GLYPH_FILE, 'utf8')
  const doc = JSON.parse(raw) as { layouts: { desktop: GlyphLevel[]; mobile: GlyphLevel[] } }
  return { desktop: doc.layouts.desktop, mobile: doc.layouts.mobile, hash: sha1(raw) }
}

/**
 * 装得下全部图的最小一档（站长 12-16：每一条都要在拼图里，宁可重复几格也不少放）；
 * 最大一档也装不下时取最大一档。
 */
function pickLevel(levels: GlyphLevel[], target: number) {
  const fits = levels.filter((l) => l.count >= target)
  if (fits.length) return fits.reduce((best, l) => (l.count < best.count ? l : best))
  return levels.reduce((best, l) => (l.count > best.count ? l : best))
}

/** 按行展开的位图（np.packbits 大端序）→ 被点亮的格子，行优先 */
function glyphCells(level: GlyphLevel): [number, number][] {
  const bytes = Buffer.from(level.bits, 'base64')
  const out: [number, number][] = []
  for (let r = 0; r < level.h; r++) {
    for (let c = 0; c < level.w; c++) {
      const i = r * level.w + c
      if ((bytes[i >> 3] >> (7 - (i & 7))) & 1) out.push([c, r])
    }
  }
  if (out.length !== level.count) throw new Error(`glyph ${level.w}x${level.h}: ${out.length} cells, expected ${level.count}`)
  return out
}

/**
 * 照搬 demos/mosaic/tools/build.py 的 layout：把 tileIds 随机撒到字形格子里，按日期先后排出贴的顺序，
 * 并给每格附上日期（非递减）。格子比图少时随机少用几张；比图多时随机重复几张（插在时间线中间）。
 */
function layout(level: GlyphLevel, tileIds: number[], rank: number[], tileDay: number[], rng: Rng): Layout {
  const cells = shuffle(glyphCells(level), rng)
  const extra = cells.length - tileIds.length
  let pool = [...tileIds]
  if (extra < 0) {
    const dropped = new Set(sample(pool, -extra, rng))
    pool = pool.filter((t) => !dropped.has(t))
  } else {
    for (let i = 0; i < extra; i++) pool.push(tileIds[Math.floor(rng() * tileIds.length)])
  }
  const originals = pool.length - Math.max(extra, 0)
  // 重复的几张随机插进「这一版实际用到的图」的名次范围里。手机版只用一部分图，
  // 它们的名次仍是全体排序里的名次，所以范围要按这批图自己算，不能用 0..tileIds.length。
  let lo = Infinity
  let hi = -Infinity
  for (let i = 0; i < originals; i++) {
    lo = Math.min(lo, rank[pool[i]])
    hi = Math.max(hi, rank[pool[i]])
  }
  const keyed = pool.map((t, i) => ({ key: i < originals ? rank[t] : lo + rng() * (hi - lo), i, t, dup: i >= originals }))
  keyed.sort((a, b) => a.key - b.key || a.i - b.i)
  const flat: number[] = []
  const days: number[] = []
  // 每格的日期 = 到这一格为止贴过的「原图」里最晚的日期。重复的图不推高日期：
  // 否则一张 2024 年的图被插到 2015 年的位置，后面整段时间线的日期都会被顶到 2024，节奏和天数一起错。
  let last = tileDay[keyed.find((k) => !k.dup)?.t ?? keyed[0].t]
  cells.forEach(([c, r], i) => {
    const { t, dup } = keyed[i]
    flat.push(c, r, t)
    if (!dup) last = Math.max(last, tileDay[t])
    days.push(last)
  })
  return {
    cols: level.w,
    rows: level.h,
    count: cells.length,
    duplicates: Math.max(extra, 0),
    unused: Math.max(-extra, 0),
    cells: flat,
    days,
  }
}

// ---------- 天上的名字 ----------

/** 一张 64×64 的方块看着亮不亮、鲜不鲜（0～1） */
function look(raw: Buffer) {
  let light = 0
  let vivid = 0
  const n = raw.length / 3
  for (let i = 0; i < raw.length; i += 3) {
    const [r, g, b] = [raw[i], raw[i + 1], raw[i + 2]]
    light += 0.299 * r + 0.587 * g + 0.114 * b
    vivid += Math.max(r, g, b) - Math.min(r, g, b)
  }
  return { light: light / n / 255, vivid: vivid / n / 255 }
}

/** 颜色鲜的先挑；一片白（多半是文字截图）、一片黑的往后排 */
const appeal = ({ light, vivid }: ReturnType<typeof look>) => vivid * 1.6 - Math.max(0, light - 0.66) * 1.8 - Math.max(0, 0.26 - light) * 1.6

/** 暗的提亮、灰的提鲜，免得压在夜空上发灰 */
function grade(raw: Buffer): Buffer {
  const { light } = look(raw)
  const gamma = Math.min(1.15, Math.max(0.55, Math.log(SKY_LIGHT) / Math.log(Math.min(0.95, Math.max(0.05, light)))))
  const out = Buffer.alloc(raw.length)
  for (let i = 0; i < raw.length; i += 3) {
    const lit = [0, 1, 2].map((c) => (raw[i + c] / 255) ** gamma)
    const grey = (lit[0] + lit[1] + lit[2]) / 3
    for (let c = 0; c < 3; c++) out[i + c] = Math.round(Math.min(1, Math.max(0, grey + (lit[c] - grey) * SKY_VIVID)) * 255)
  }
  return out
}

/** 名字的格子，从左往右翻的先后排好；一格 SIDE×SIDE 张照片 */
function nameCells(shape: NameShape): [number, number][] {
  const lines = NAME[shape]
  return lines
    .flatMap((line, row) => [...line].flatMap((dot, col) => (dot === '#' ? [[col, row] as const] : [])))
    .sort((a, b) => flipKey(a[0], a[1]) - flipKey(b[0], b[1]))
    .flatMap(([col, row]) => Array.from({ length: SIDE * SIDE }, (_, i): [number, number] => [col * SIDE + (i % SIDE), row * SIDE + Math.floor(i / SIDE)]))
}

/** 天上那一份齐不齐 */
function skyReady(): boolean {
  try {
    const sky = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'sky.json'), 'utf8')) as { atlases: string[] }
    return sky.atlases.every((name) => exists(path.join(OUT_DIR, name)))
  } catch {
    return false
  }
}

// ---------- 输出 ----------

async function removeOutputs(keep: Set<string>) {
  let entries: string[] = []
  try {
    entries = await fsp.readdir(OUT_DIR)
  } catch {
    return
  }
  for (const name of entries) {
    if (keep.has(name)) continue
    // 只清自己（和旧版 Python 脚本）生成的东西：图集、data.json、旧的中图与静态图
    const ours = /^(atlas|sky)-.*\.webp$/.test(name) || name === 'data.json' || name === 'sky.json' || name === '.stamp' || name === 'mid' || /^static-(desktop|mobile)\.webp$/.test(name)
    if (ours) await fsp.rm(path.join(OUT_DIR, name), { recursive: true, force: true })
  }
}

async function main() {
  const t0 = Date.now()
  await fsp.mkdir(CACHE_DIR, { recursive: true })
  const { candidates, lastEntryDate, photos, entries } = collect()
  const legacy = exists(LEGACY_CACHE_DIR)

  // 1) 每张找方块来源：本地文件 → 自己的缓存 → 旧缓存（顺手转进自己的缓存）→ 待下载
  const sources = new Map<string, TileSource>()
  let local = 0
  let cacheHit = 0
  let legacyHit = 0
  const missing: Candidate[] = []
  const legacyTodo: Candidate[] = []
  for (const item of candidates) {
    if (item.wall) {
      sources.set(item.key, { file: item.wall.file, small: false, crop: item.wall })
      local++
    } else if (item.local) {
      sources.set(item.key, { file: item.local, small: false })
      local++
    } else if (item.remote) {
      if (exists(item.remote.cacheFile)) {
        sources.set(item.key, { file: item.remote.cacheFile, small: true })
        cacheHit++
      } else if (legacy && exists(item.remote.legacyFile) && fs.statSync(item.remote.legacyFile).size > 500) {
        legacyTodo.push(item)
      } else {
        missing.push(item)
      }
    }
  }
  await pool(legacyTodo, 8, async (item) => {
    const remote = item.remote!
    try {
      const small = await toSmall(remote.legacyFile)
      await writeAtomic(remote.cacheFile, small.data)
      sources.set(item.key, { file: remote.cacheFile, small: true })
      legacyHit++
    } catch {
      missing.push(item)
    }
  })

  // 2) 缺的联网补
  let fetchStats: FetchStats = { downloaded: 0, failed: 0, blocked: 0, overBudget: 0, gone: 0 }
  let offline = 0
  if (FETCH_ENABLED) {
    fetchStats = await downloadMissing(missing)
    for (const item of missing) if (exists(item.remote!.cacheFile)) sources.set(item.key, { file: item.remote!.cacheFile, small: true })
  } else {
    offline = missing.length
  }
  const skipped = candidates.length - sources.size
  console.log(
    `mosaic: 素材 ${candidates.length}（画廊照片 ${photos}、条目 ${entries}）；本地图 ${local}、命中缓存 ${cacheHit + legacyHit}` +
      `（其中旧缓存 ${legacyHit}）、新下载 ${fetchStats.downloaded}、跳过 ${skipped}` +
      `（下载失败 ${fetchStats.failed}、已知失效 ${fetchStats.gone}、风控熔断 ${fetchStats.blocked}、超时预算 ${fetchStats.overBudget}、未联网 ${offline}）`,
  )

  const usable = candidates.filter((item) => sources.has(item.key))
  if (usable.length < MIN_ITEMS) {
    warn(`可用素材只有 ${usable.length} 张（少于 ${MIN_ITEMS}），不生成马赛克`)
    await removeOutputs(new Set())
    await fsp.rm(STAMP_FILE, { force: true })
    return
  }

  // 3) 输入没变就不重做（重复跑 npm run build 时省掉几十秒）
  const glyphs = readGlyphs()
  const fingerprint = sha1(
    JSON.stringify({
      v: BUILD_VERSION,
      glyph: glyphs.hash,
      items: usable.map((item) => {
        const src = sources.get(item.key)!
        const st = fs.statSync(src.file)
        return [item.key, item.date, item.title, item.kind, item.href, item.preview, src.file.slice(ROOT.length), st.size, Math.round(st.mtimeMs), src.crop?.index ?? -1]
      }),
      lastEntryDate,
    }),
  )
  try {
    // 指纹之外还要对上现有 data.json 的版本：输出被别的方式改过（手动删、另一次构建覆盖）就照常重做
    const [stamp, stampVersion] = fs.readFileSync(STAMP_FILE, 'utf8').trim().split(' ')
    const data = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'data.json'), 'utf8')) as {
      version: string
      atlases: string[]
      nights: number
      items: unknown[]
    }
    if (stamp === fingerprint && stampVersion === data.version && data.atlases.every((name) => exists(path.join(OUT_DIR, name))) && skyReady()) {
      console.log(`mosaic: 输入没变，沿用现有输出（${data.items.length} 张、${data.atlases.length} 张图集、nights ${data.nights}）`)
      return
    }
  } catch {
    // 没有旧输出或读不懂：照常生成
  }

  // 4) 切方块（坏图跳过）
  const tiles = new Map<string, { raw: Buffer; ratio: number }>()
  let broken = 0
  // 合集切片每张解一次码，各格从解好的像素里切
  const sheets = new Map<string, Promise<{ data: Buffer; info: sharp.OutputInfo }>>()
  const sheetOf = (file: string) => {
    let hit = sheets.get(file)
    if (!hit) {
      hit = sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true })
      sheets.set(file, hit)
    }
    return hit
  }
  await pool(usable, 8, async (item) => {
    const src = sources.get(item.key)!
    try {
      let width: number
      let height: number
      let input: Buffer | string
      if (src.crop) {
        const { data, info } = await sheetOf(src.file)
        const tw = Math.floor(info.width / src.crop.cols)
        const th = Math.floor(info.height / src.crop.rows)
        const left = (src.crop.index % src.crop.cols) * tw
        const top = Math.floor(src.crop.index / src.crop.cols) * th
        if (!tw || !th || top + th > info.height) throw new Error('crop out of sheet')
        input = await sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } })
          .extract({ left, top, width: tw, height: th })
          .png()
          .toBuffer()
        width = tw
        height = th
      } else if (src.small) {
        const meta = await sharp(src.file).metadata()
        width = meta.width ?? 0
        height = meta.height ?? 0
        input = src.file
      } else {
        const small = await toSmall(src.file)
        width = small.width
        height = small.height
        input = small.data
      }
      if (!width || !height) throw new Error('empty image')
      tiles.set(item.key, { raw: await toTile(input, width, height), ratio: Math.round((width / height) * 1000) / 1000 })
    } catch {
      broken++
    }
  })
  if (broken) warn(`${broken} 张图读不了，已跳过`)
  const items = usable.filter((item) => tiles.has(item.key))
  const n = items.length
  if (n < MIN_ITEMS) {
    warn(`可用素材只有 ${n} 张（少于 ${MIN_ITEMS}），不生成马赛克`)
    await removeOutputs(new Set())
    await fsp.rm(STAMP_FILE, { force: true })
    return
  }

  // 5) 时间顺序：没日期的照片随机借一个已有日期，散在时间线里
  const rng = mulberry32(SEED)
  const parsed = items.map((item) => dayNumber(item.date))
  const dated = parsed.filter((d): d is number => d !== null).sort((a, b) => a - b)
  const sortKeys = parsed.map((d) => [d ?? dated[Math.floor(rng() * dated.length)] ?? 0, rng()] as const)
  const chrono = items.map((_, i) => i).sort((a, b) => sortKeys[a][0] - sortKeys[b][0] || sortKeys[a][1] - sortKeys[b][1])

  // 6) 字形：桌面一行「女流66」、手机一个大大的「6」，都挑装得下全部图的最小一档。
  //    （下面「手机用的图排在图集最前面」的安排留着：档位装不下全部时仍然成立。）
  const desktopLevel = pickLevel(glyphs.desktop, n)
  const mobileLevel = pickLevel(glyphs.mobile, n)
  const mobileN = Math.min(n, mobileLevel.count)
  const mobileSet = new Set<number>()
  for (let i = 0; i < mobileN; i++) mobileSet.add(chrono[Math.min(n - 1, Math.floor((i * n) / mobileN))])
  const order = [...chrono.filter((k) => mobileSet.has(k)), ...chrono.filter((k) => !mobileSet.has(k))]
  const newIndex = new Array<number>(n)
  order.forEach((old, idx) => (newIndex[old] = idx))
  const rank = new Array<number>(n)
  chrono.forEach((old, r) => (rank[newIndex[old]] = r))
  const tileDay = new Array<number>(n)
  items.forEach((_, old) => (tileDay[newIndex[old]] = sortKeys[old][0]))
  const allTiles = Array.from({ length: n }, (_, i) => i)
  const mobileTiles = Array.from({ length: mobileSet.size }, (_, i) => i)
  const desktop = layout(desktopLevel, allTiles, rank, tileDay, rng)
  const mobile = layout(mobileLevel, mobileTiles, rank, tileDay, rng)

  // 7) 图集
  await fsp.mkdir(OUT_DIR, { recursive: true })
  const atlases: string[] = []
  let atlasBytes = 0
  for (let ai = 0; ai * PER_ATLAS < n; ai++) {
    const sheet = Buffer.alloc(ATLAS * ATLAS * 3)
    for (let slot = 0; slot < PER_ATLAS; slot++) {
      const t = ai * PER_ATLAS + slot
      if (t >= n) break
      const raw = tiles.get(items[order[t]].key)!.raw
      const x0 = (slot % PER_ROW) * TILE
      const y0 = Math.floor(slot / PER_ROW) * TILE
      for (let y = 0; y < TILE; y++) raw.copy(sheet, ((y0 + y) * ATLAS + x0) * 3, y * TILE * 3, (y + 1) * TILE * 3)
    }
    const webp = await sharp(sheet, { raw: { width: ATLAS, height: ATLAS, channels: 3 } }).webp({ quality: ATLAS_QUALITY }).toBuffer()
    const name = `atlas-${sha1(webp).slice(0, 8)}-${ai}.webp`
    const file = path.join(OUT_DIR, name)
    if (!exists(file)) await writeAtomic(file, webp)
    atlases.push(name)
    atlasBytes += webp.length
  }

  // 8) data.json：nights = 素材清单里最早一项（有完整日期的）到最新一条条目，含首尾。
  //    按清单算、不按这次切出了方块的算：某张封面暂时没下下来，天数也不跟着变。
  const firstDate = candidates.map((item) => item.date).filter((d) => FULL_DATE.test(d)).sort()[0] ?? null
  const nights = firstDate && lastEntryDate ? Math.max(1, dayNumber(lastEntryDate)! - dayNumber(firstDate)! + 1) : 0
  const payload = {
    tile: TILE,
    atlasSize: ATLAS,
    perRow: PER_ROW,
    perAtlas: PER_ATLAS,
    atlases,
    mobileTiles: mobileTiles.length,
    nights,
    first: firstDate,
    last: lastEntryDate,
    items: order.map((old) => {
      const item = items[old]
      const base = { id: item.id, d: item.date, t: item.title, k: item.kind, u: item.href, p: item.preview, r: tiles.get(item.key)!.ratio }
      return item.wall ? { ...base, w: [item.wall.sheet, item.wall.index] } : base
    }),
    // 预览卡大图的本站备份：图片代理取不到（或太慢）时，卡片改从这些切片里裁出这一条的画面
    ...(wallInfo ? { wall: wallInfo } : {}),
    layouts: { desktop, mobile },
  }
  const version = sha1(JSON.stringify(payload)).slice(0, 8)
  const json = JSON.stringify({ version, ...payload })
  await writeAtomic(path.join(OUT_DIR, 'data.json'), json)

  // 9) 天上的名字：一样是全部素材，新来的自动进来。字上的格子没那么多，一格装着那段日子的好几张，在站上轮着翻（见 engine 的 turnPage）。
  //    图集按「第几批翻到」排：每格最鲜亮的那张在第一批，所以开头只要第一张图集，后面的翻到了再下
  const score = items.map((item) => appeal(look(tiles.get(item.key)!.raw)))
  const wideCells = nameCells('wide')
  const tallCells = nameCells('tall')
  const drawers = wideCells.map((_, i) => [...share(chrono, wideCells.length, i)].sort((x, y) => score[y] - score[x] || x - y))
  const skyOrder: number[] = []
  const skyIndex = new Map<number, number>()
  for (let batch = 0; skyIndex.size < n; batch++) {
    for (const drawer of drawers) {
      if (batch >= drawer.length || skyIndex.has(drawer[batch])) continue
      skyIndex.set(drawer[batch], skyOrder.length)
      skyOrder.push(drawer[batch])
    }
  }
  const skyAtlases: string[] = []
  let skyBytes = 0
  for (let a = 0; a < Math.ceil(n / PER_ATLAS); a++) {
    const sheet = Buffer.alloc(ATLAS * ATLAS * 3)
    skyOrder.slice(a * PER_ATLAS, (a + 1) * PER_ATLAS).forEach((old, slot) => {
      const raw = grade(tiles.get(items[old].key)!.raw)
      const x0 = (slot % PER_ROW) * TILE
      const y0 = Math.floor(slot / PER_ROW) * TILE
      for (let y = 0; y < TILE; y++) raw.copy(sheet, ((y0 + y) * ATLAS + x0) * 3, y * TILE * 3, (y + 1) * TILE * 3)
    })
    const webp = await sharp(sheet, { raw: { width: ATLAS, height: ATLAS, channels: 3 } }).webp({ quality: SKY_QUALITY }).toBuffer()
    const name = `sky-${sha1(webp).slice(0, 8)}-${a}.webp`
    await writeAtomic(path.join(OUT_DIR, name), webp)
    skyAtlases.push(name)
    skyBytes += webp.length
  }
  const skyChrono = chrono.map((old) => skyIndex.get(old)!)
  const skyLayout = (shape: NameShape, cells: [number, number][]): Layout => {
    const first = cells.map((_, i) => share(skyChrono, cells.length, i)[0])
    return {
      cols: NAME[shape][0].length * SIDE,
      rows: NAME[shape].length * SIDE,
      count: cells.length,
      duplicates: cells.length - new Set(first).size,
      unused: 0,
      cells: cells.flatMap(([c, r], i) => [c, r, first[i]]),
      days: first.map((slot) => sortKeys[skyOrder[slot]][0]),
    }
  }
  const sky = {
    ...payload,
    atlases: skyAtlases,
    // 预取只取这么多：第一批用得上的
    mobileTiles: Math.min(n, wideCells.length),
    items: skyOrder.map((old) => payload.items[newIndex[old]]),
    layouts: { desktop: skyLayout('wide', wideCells), mobile: skyLayout('tall', tallCells) },
    chrono: skyChrono,
  }
  const skyJson = JSON.stringify({ version: sha1(JSON.stringify(sky)).slice(0, 8), ...sky })
  await writeAtomic(path.join(OUT_DIR, 'sky.json'), skyJson)
  await removeOutputs(new Set([...atlases, 'data.json', ...skyAtlases, 'sky.json']))
  await writeAtomic(STAMP_FILE, `${fingerprint} ${version}`)

  console.log(
    `mosaic: 字形 桌面 ${desktop.cols}×${desktop.rows}（字高 ${desktopLevel.rows} 格，${desktop.count} 格；重复 ${desktop.duplicates}、少用 ${desktop.unused}）`,
  )
  const mobileCellPx = Math.min(MOBILE_AVAIL_W / mobile.cols, MOBILE_AVAIL_H / mobile.rows)
  console.log(
    `mosaic: 字形 手机「6」 ${mobile.cols}×${mobile.rows}（字高 ${mobileLevel.rows} 格，${mobile.count} 格；重复 ${mobile.duplicates}、少用 ${mobile.unused}；` +
      `375×812 上约 ${mobileCellPx.toFixed(1)}px/格）`,
  )
  console.log(`mosaic: 天上的名字 ${skyOrder.length} 张都在（电脑一批 ${wideCells.length}、手机一批 ${tallCells.length}），${skyAtlases.length} 张图集共 ${kb(skyBytes)}，sky.json ${kb(Buffer.byteLength(skyJson))}`)
  console.log(`mosaic: nights ${nights}（${firstDate} → ${lastEntryDate}）`)
  console.log(
    `mosaic: 写出 ${n} 张方块、${atlases.length} 张图集共 ${kb(atlasBytes)}，data.json ${kb(Buffer.byteLength(json))}（version ${version}），` +
      `用时 ${((Date.now() - t0) / 1000).toFixed(1)} 秒`,
  )
}

main().catch((error) => {
  // 绝不让整站构建失败：退化为没有拼图
  warn(`生成失败，跳过（${error instanceof Error ? error.message : String(error)}）`)
  process.exitCode = 0
})
