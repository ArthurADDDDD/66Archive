/**
 * 照片马赛克的数据格式与两个轻量工具（取 data.json、判断 WebGL2）。
 *
 * 单独成文件，是为了让画廊不必为了「显示不显示得了」就把整个 WebGL 引擎打进那一页的包里——
 * 引擎只在读者切到拼图时才按需加载（见 GalleryMosaic）。
 * 数据由 scripts/mosaic-build.ts 在构建期生成到 public/mosaic/。
 */

export type MosaicKind = 'live' | 'video' | 'photo'

export interface MosaicItem {
  id: string
  /** 原样的日期字符串（照片可能只有年份） */
  d: string
  /** 标题 */
  t: string
  k: MosaicKind
  /** 站内链接：条目 /e/<id>/，照片 /gallery/?photo=<id> */
  u: string
  /** 预览图地址（远程封面走站内统一的图片代理，本地图用已有的派生文件） */
  p: string
  /** 宽高比 w/h */
  r: number
  /** 条目在全直播合集切片里的位置 [切片序号, 切片内序号]：预览卡大图的本站备份（见 MosaicData.wall） */
  w?: [number, number]
}

export interface MosaicLayout {
  cols: number
  rows: number
  count: number
  /** 每格三个数：列、行、方块序号；已按贴的先后排好 */
  cells: number[]
  /** 与 cells 同序的日期（2010-01-01 起的天数，非递减） */
  days: number[]
}

export interface MosaicData {
  version: string
  tile: number
  atlasSize: number
  perRow: number
  perAtlas: number
  /** 文件名带内容哈希，可以长期缓存 */
  atlases: string[]
  /** 手机版只用前这么多块（只需加载前几张图集） */
  mobileTiles: number
  /** 最早一项到最新一条条目的天数（含首尾） */
  nights: number
  items: MosaicItem[]
  /** desktop 一行「女流66」、mobile 一个大大的「6」 */
  layouts: { desktop: MosaicLayout; mobile: MosaicLayout }
  /** 只有 sky.json 有：全部方块按日期排好的序号，每一格轮着放哪几张由它分（见 lib/hill-word 的 share） */
  chrono?: number[]
  /**
   * 全直播合集的切片（都在本站）：每行 cols 格；hd 是 avif 高清版，lite 是 webp 轻量版。
   * 预览卡的大图走图片代理，取不到或太慢时从这里裁出这一条的画面，不依赖任何外部服务。
   */
  wall?: { cols: number; sheets: { hd: string; lite: string; rows: number }[] }
}

/** 资源目录，带结尾斜杠 */
export const MOSAIC_BASE = '/mosaic/'

/**
 * 预取：读者把指针移到（或按住、聚焦）「拼图」入口时就先把 data.json 和第一批图集取起来，
 * 等真的点进去时多半已经在路上或到手了。点进去时（loadMosaicData / fetchMosaicAtlas）直接接上这次预取。
 *
 * data.json 文件名固定，预取结果只在短时间内复用（读者在页面上停了很久再进来，仍然重新确认一遍）；
 * 图集文件名带内容哈希，同一个名字内容永远不变，所以在这一页的生命周期里取一次就一直用。
 */
const DATA_REUSE_MS = 2 * 60 * 1000
/** 画廊的拼图；首页最后一幕天上的名字（同一批素材，一格轮着放好几张，见 lib/hill-word.ts） */
export type MosaicFile = 'data.json' | 'sky.json'
const dataJobs = new Map<MosaicFile, { at: number; promise: Promise<MosaicData | null> }>()
const atlasJobs = new Map<string, Promise<Blob>>()
/** 图集排队一张接一张取：同时取会平分带宽，开拼最先要用的那张反而和别的一起拖到最后才到 */
let atlasQueue: Promise<unknown> = Promise.resolve()

/**
 * 取一张图集（整份字节）。按调用先后排队、一次取一张；同一地址在这一页里只取一次，失败了就忘掉、下次重新取。
 * 调用方要按「最早要用」的先后来要（见 atlasOrder），预取和引擎用的是同一个顺序。
 */
export function fetchMosaicAtlas(url: string): Promise<Blob> {
  let job = atlasJobs.get(url)
  if (!job) {
    job = atlasQueue.then(() =>
      fetch(url).then((res) => {
        if (!res.ok) throw new Error(`atlas ${res.status}`)
        return res.blob()
      }),
    )
    atlasQueue = job.catch(() => {})
    job.catch(() => atlasJobs.delete(url))
    atlasJobs.set(url, job)
  }
  return job
}

/**
 * 前 count 张图集各自最早在第几格用上（cells 已按贴的先后排好），以及按这个先后排好的图集序号。
 * 凑格子重复的方块（同一张图出现不止一次）不算：它们被随机插在时间线上，会把后面的图集提前拽进来；
 * 引擎让它们等自己的图集到了再出现。
 */
export function atlasOrder(layout: MosaicLayout, perAtlas: number, count: number) {
  const cells = layout.cells
  const uses = new Map<number, number>()
  for (let i = 2; i < cells.length; i += 3) uses.set(cells[i], (uses.get(cells[i]) ?? 0) + 1)
  const firstCell = new Array<number>(count).fill(Infinity)
  for (let i = 0; i * 3 < cells.length; i++) {
    const tile = cells[i * 3 + 2]
    if ((uses.get(tile) ?? 0) > 1) continue
    const a = Math.floor(tile / perAtlas)
    if (a < count && i < firstCell[a]) firstCell[a] = i
  }
  const order = Array.from({ length: count }, (_, a) => a).sort((a, b) => firstCell[a] - firstCell[b] || a - b)
  return { firstCell, order }
}

/** 有意图就预取：data.json，以及不论手机、电脑都会用到的那批图集，按最早要用的先后排队 */
export function preloadMosaic(file: MosaicFile = 'data.json') {
  if (typeof window === 'undefined') return
  // 省流量模式不预取：等读者真点进去再下
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  if (conn?.saveData) return
  void loadMosaicData(undefined, file).then((data) => {
    if (!data) return
    const count = Math.min(data.atlases.length, Math.ceil(data.mobileTiles / data.perAtlas))
    // 版式只是粗判（引擎另有完整判断）；两种版式都按日期贴，图集先后基本一致，判错了也只是顺序略有出入
    const layout = data.layouts[innerWidth < 768 ? 'mobile' : 'desktop']
    for (const a of atlasOrder(layout, data.perAtlas, count).order) {
      fetchMosaicAtlas(MOSAIC_BASE + data.atlases[a]).catch(() => {})
    }
  })
}

/**
 * 取 data.json。文件名固定，所以每次都向服务器确认一下有没有更新（no-cache 会带上条件请求，
 * 没变时只回 304）；图集文件名带哈希，不用操心。取不到、格式不对一律返回 null。
 * 刚预取过（见 preloadMosaic）就直接用那一次的结果。signal 只决定调用方还要不要这个结果，不会掐断共享的那次请求。
 */
export function loadMosaicData(signal?: AbortSignal, file: MosaicFile = 'data.json'): Promise<MosaicData | null> {
  let job = dataJobs.get(file)
  if (!job || Date.now() - job.at > DATA_REUSE_MS) {
    const promise = requestMosaicData(file)
    job = { at: Date.now(), promise }
    dataJobs.set(file, job)
    // 没取到就别留着，下次重新取
    void promise.then((d) => {
      if (!d && dataJobs.get(file)?.promise === promise) dataJobs.delete(file)
    })
  }
  const shared = job.promise
  if (!signal) return shared
  return new Promise((resolve) => {
    if (signal.aborted) return resolve(null)
    signal.addEventListener('abort', () => resolve(null), { once: true })
    void shared.then(resolve)
  })
}

async function requestMosaicData(file: MosaicFile): Promise<MosaicData | null> {
  try {
    const res = await fetch(`${MOSAIC_BASE}${file}`, { cache: 'no-cache' })
    if (!res.ok) return null
    const data = (await res.json()) as MosaicData
    const ok =
      Array.isArray(data?.items) &&
      data.items.length > 0 &&
      Array.isArray(data.atlases) &&
      data.atlases.length > 0 &&
      Array.isArray(data.layouts?.desktop?.cells) &&
      Array.isArray(data.layouts?.mobile?.cells)
    return ok ? data : null
  } catch {
    return null
  }
}

/**
 * 这个浏览器画不画得了拼图：有 WebGL2 最好，没有（比如 Chrome 关了硬件加速）引擎会退回 Canvas 2D，
 * 所以只要能建 2D 画布就行——几乎所有浏览器都能。
 */
export function supportsMosaic(): boolean {
  try {
    return supportsWebGL2() || document.createElement('canvas').getContext('2d') !== null
  } catch {
    return false
  }
}

/** 浏览器能不能建 WebGL2 上下文。试建的那个随即释放，不占名额。 */
export function supportsWebGL2(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    if (!gl) return false
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}

/**
 * 拼图里点开一格：在新标签页打开（站长 12-16：拼图是用来来回翻找的，
 * 在本页跳走就得退回来重新找）。浏览器拦了弹窗（返回 null）时才退回 fallback（本页打开）。
 * 不用 'noopener' 特性串：那样 window.open 恒返回 null，分不出是不是被拦了；打开后手动切断 opener。
 */
export function openMosaicLink(href: string, fallback: (href: string) => void) {
  const tab = window.open(href, '_blank')
  if (tab) {
    tab.opener = null
    return
  }
  fallback(href)
}
