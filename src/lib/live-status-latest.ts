import { useSyncExternalStore } from 'react'

/**
 * 全站直播状态灯（LiveStatusIndicator）最近一次拿到的快照，供页面上别的角落只读引用。
 *
 * 状态灯本来就每分钟拉一次 `/api/content/live-status`；别处（如录播室顶部「上次开播」）
 * 想用同一份数据时从这里读，不再各自发请求。只保存展示需要的三个字段。
 */
export type LatestLiveStatus = {
  status: 'live' | 'offline'
  lastEndedAt?: string
  observedAt: string
  /** 本页拿到这份快照的时刻（毫秒）。用它而不是渲染时的 Date.now() 来算天数，渲染保持纯函数。 */
  receivedAt: number
}

let latest: LatestLiveStatus | null = null
const listeners = new Set<() => void>()

export function publishLiveStatus(next: Omit<LatestLiveStatus, 'receivedAt'> | null) {
  if (latest?.status === next?.status && latest?.lastEndedAt === next?.lastEndedAt && latest?.observedAt === next?.observedAt) return
  latest = next ? { status: next.status, lastEndedAt: next.lastEndedAt, observedAt: next.observedAt, receivedAt: Date.now() } : null
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/** 服务端渲染与水合首帧一律为 null：拿不到就什么都不显示，不猜。 */
export function useLatestLiveStatus(): LatestLiveStatus | null {
  return useSyncExternalStore(subscribe, () => latest, () => null)
}

/** 观测超过这个时间没更新，就不再拿它说「上次开播」——期间可能已经又播过一场。与状态灯同口径。 */
export const LIVE_STATUS_STALE_MS = 10 * 60_000

/**
 * 「上次开播」距今的整天数；没有可靠答案时返回 null（正在直播、观测过期、没有结束时间、时间在未来）。
 * 0 表示结束还不到一天。
 */
export function daysSinceLastLive(status: LatestLiveStatus | null, now: number | undefined = status?.receivedAt): number | null {
  if (!status || now === undefined || status.status !== 'offline' || !status.lastEndedAt) return null
  const observed = Date.parse(status.observedAt)
  const ended = Date.parse(status.lastEndedAt)
  if (!Number.isFinite(observed) || !Number.isFinite(ended)) return null
  if (now - observed > LIVE_STATUS_STALE_MS) return null
  if (ended > now) return null
  return Math.floor((now - ended) / 86_400_000)
}
