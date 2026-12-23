import type { TimelineEntry } from './data'
import { eraTone } from '@/config/site'

/**
 * 时长条在常见区间内保持线性，但设置上限，避免补齐长直播时长后
 * 又把月度列表撑成一条需要滚很久的长轴。
 */
export const PX_PER_MIN = 0.12
export const BAR_MIN = 8
export const BAR_MAX = 64

export function barHeight(e: TimelineEntry): number {
  if (!e.duration_min) return BAR_MIN
  return Math.max(BAR_MIN, Math.min(BAR_MAX, e.duration_min * PX_PER_MIN))
}

export function formatDuration(min?: number): string {
  if (!min) return '时长未知'
  const h = Math.floor(min / 60)
  const m = min % 60
  return h ? `${h} 小时 ${m ? `${m} 分` : ''}`.trim() : `${m} 分钟`
}

/**
 * 卡片角标 / 关键数字上的时长，走播放器惯例：满一小时给 HH:MM:SS，否则 MM:SS。
 * 早先只写「时:分」，于是 3 小时的直播显示成 03:00，跟一条 3 分钟的短视频撞脸。
 * 数据只有分钟粒度，秒位恒为 00——补这一位是让人一眼分清量级的最小代价。
 */
export function formatClock(min?: number): string {
  if (!min) return '--:--'
  const h = Math.floor(min / 60)
  const m = min % 60
  const mmss = `${String(m).padStart(2, '0')}:00`
  return h ? `${String(h).padStart(2, '0')}:${mmss}` : mmss
}

/**
 * 游戏色带的取色：固定 8 色调色板，按游戏 id 稳定哈希分配。
 * 用有限调色板而不是随机 HSL，避免整页失控成彩虹。
 */
const GAME_COLORS = [
  'var(--game-1)', 'var(--game-2)', 'var(--game-3)', 'var(--game-4)',
  'var(--game-5)', 'var(--game-6)', 'var(--game-7)', 'var(--game-8)',
]

/**
 * 年份取色：固定 8 色调色板，按年份顺序分配。
 *
 * 画廊只有「年」这一层结构，全站的时期色（视频 / 直播两色）在这里分不出年份，
 * 一整条轨道会糊成两段。用有限调色板而不是随机色：同一年在任何地方都是同一个颜色，
 * 服务端和客户端也不会各渲染出一种颜色。相邻年份必然落在不同色相上。
 */
const YEAR_COLORS = [
  eraTone.live, eraTone.video, 'var(--tone-violet)', 'var(--tone-mint)',
  eraTone.douyin, 'var(--game-1)', eraTone.today, 'var(--game-7)',
]

/** 年份未定的那一桶不参与配色：它不是某一年，给个中性灰。 */
export function yearColor(year: string | null): string {
  const n = Number(year)
  if (!year || !Number.isFinite(n)) return 'var(--era-unknown)'
  return YEAR_COLORS[((n % YEAR_COLORS.length) + YEAR_COLORS.length) % YEAR_COLORS.length]
}

export function gameColor(id: string | null): string {
  if (!id) return 'var(--tone-idle)' // 非游戏时段（杂谈等）用中性灰
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return GAME_COLORS[h % GAME_COLORS.length]
}

/**
 * 时期分界由数据推导，不写死年份——真实的转折点尚未考证（见 docs/03 第八节）。
 * 规则：直播条目数首次超过视频条目数的那一年。
 */
export function deriveEraBoundary(entries: TimelineEntry[]): number | null {
  const byYear = new Map<number, { live: number; video: number }>()
  for (const e of entries) {
    const y = Number(e.date.slice(0, 4))
    const cur = byYear.get(y) ?? { live: 0, video: 0 }
    cur[e.type]++
    byYear.set(y, cur)
  }
  const years = [...byYear.keys()].sort((a, b) => a - b)
  for (const y of years) {
    const c = byYear.get(y)!
    if (c.live > c.video) return y
  }
  return null
}

export function yearHistogram(entries: TimelineEntry[]) {
  const map = new Map<number, number>()
  for (const e of entries) {
    const y = Number(e.date.slice(0, 4))
    map.set(y, (map.get(y) ?? 0) + 1)
  }
  const years = [...map.keys()].sort((a, b) => b - a)
  const max = Math.max(1, ...map.values())
  return years.map((y) => ({ year: y, count: map.get(y)!, ratio: map.get(y)! / max }))
}

export const MONTH_CN = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月']
