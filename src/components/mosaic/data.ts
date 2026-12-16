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
  /**
   * 全直播合集的切片（都在本站）：每行 cols 格；hd 是 avif 高清版，lite 是 webp 轻量版。
   * 预览卡的大图走图片代理，取不到或太慢时从这里裁出这一条的画面，不依赖任何外部服务。
   */
  wall?: { cols: number; sheets: { hd: string; lite: string; rows: number }[] }
}

/** 资源目录，带结尾斜杠 */
export const MOSAIC_BASE = '/mosaic/'

/**
 * 取 data.json。文件名固定，所以每次都向服务器确认一下有没有更新（no-cache 会带上条件请求，
 * 没变时只回 304）；图集文件名带哈希，不用操心。取不到、格式不对一律返回 null。
 */
export async function loadMosaicData(signal?: AbortSignal): Promise<MosaicData | null> {
  try {
    const res = await fetch(`${MOSAIC_BASE}data.json`, { cache: 'no-cache', signal })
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
