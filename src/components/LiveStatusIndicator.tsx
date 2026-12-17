'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSiteCopy, useSiteTexts } from './LiveContentProvider'
import { roomHost } from '@/config/site'
import { openLiveAlertSignup } from '@/lib/live-alert-open'
import { publishLiveStatus } from '@/lib/live-status-latest'

type LiveWindow = {
  sessions: number
  totalMinutes: number
  /** 这个时间窗是否完全落在观测期内。false 表示观测开始得比窗口晚，数字偏小。 */
  covered: boolean
}

type LiveStatusSnapshot = {
  status: 'live' | 'offline'
  platform: string
  roomUrl: string
  title?: string
  startedAt?: string
  lastEndedAt?: string
  observedAt: string
  monitoringSince: string
  recent7d: LiveWindow
  recent30d: LiveWindow
}

/** 生产环境前台与接口同域时留空即可；本地联调可指向别处。 */
const CONTENT_ORIGIN = (process.env.NEXT_PUBLIC_CONTENT_ORIGIN ?? '').replace(/\/$/, '')
const STATUS_PATH = '/api/content/live-status'
const REFRESH_MS = 60_000
const REQUEST_TIMEOUT_MS = 6_000
const FIRST_VISIT_HINT_KEY = '66archive:live-status-hint:v1'
const LIVE_SESSION_HINT_KEY = '66archive:live-session-hint:v1'
const HINT_DURATION_MS = 5_000
/**
 * 观测超过这个时间没更新，就不再把圆点显示成「在播」或「未开播」。
 *
 * 「在播」和「不在播」都是有保质期的结论：观测停了之后，最后一次的结论只会越来越
 * 可能是错的。而一份「最后一次成功的内容」被继续返回，对文案是好事，对直播状态不是。
 * 所以过期与否由前台自己按 observedAt 判定，不依赖接口那一侧的新鲜度。
 */
const STALE_LIMIT_MS = 10 * 60_000

/**
 * 本地开发用的固定样本：URL 显式写 `?live=live|offline|stale|unavailable`
 * 时启用，用来核对所有展示状态；默认仍读取真实接口。
 */
function localDemo(status: 'live' | 'offline'): LiveStatusSnapshot {
  const now = Date.now()
  return {
    status,
    platform: '抖音直播',
    roomUrl: `https://${roomHost}/`,
    title: status === 'live' ? '测试直播间标题' : '上一场的标题',
    startedAt: status === 'live' ? new Date(now - 2 * 60 * 60 * 1000 - 18 * 60 * 1000).toISOString() : undefined,
    lastEndedAt: status === 'offline' ? new Date(now - 19 * 60 * 60 * 1000).toISOString() : undefined,
    observedAt: new Date(now - 34 * 1000).toISOString(),
    monitoringSince: new Date(now - 3 * 24 * 60 * 60 * 1000).toISOString(),
    recent7d: { sessions: 3, totalMinutes: 487, covered: false },
    recent30d: { sessions: 11, totalMinutes: 1_936, covered: false },
  }
}

function validWindow(value: unknown): value is LiveWindow {
  const item = value as Partial<LiveWindow> | undefined
  return Number.isInteger(item?.sessions)
    && (item?.sessions ?? -1) >= 0
    && Number.isInteger(item?.totalMinutes)
    && (item?.totalMinutes ?? -1) >= 0
    && typeof item?.covered === 'boolean'
}

function validDate(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value))
}

function validOptionalDate(value: unknown): value is string | undefined {
  return value === undefined || validDate(value)
}

function validOptionalText(value: unknown): value is string | undefined {
  return value === undefined || typeof value === 'string'
}

function validRoomUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

function validSnapshot(value: unknown): value is LiveStatusSnapshot {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<LiveStatusSnapshot>
  return (item.status === 'live' || item.status === 'offline')
    && typeof item.platform === 'string' && item.platform.trim().length > 0
    && validOptionalText(item.title)
    && validRoomUrl(item.roomUrl)
    && validOptionalDate(item.startedAt)
    && validOptionalDate(item.lastEndedAt)
    && validDate(item.observedAt)
    && validDate(item.monitoringSince)
    && validWindow(item.recent7d)
    && validWindow(item.recent30d)
}

function durationLabel(totalMinutes: number) {
  const minutes = Math.max(0, Math.round(totalMinutes))
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} 分钟`
  if (rest === 0) return `${hours} 小时`
  return `${hours} 小时 ${rest} 分`
}

function relativeTime(date: string | undefined, now: number) {
  if (!date) return '时间待确认'
  const timestamp = Date.parse(date)
  if (!Number.isFinite(timestamp)) return '时间待确认'
  const elapsedMinutes = Math.max(0, Math.floor((now - timestamp) / 60_000))
  if (elapsedMinutes < 1) return '刚刚'
  if (elapsedMinutes < 60) return `${elapsedMinutes} 分钟前`
  const hours = Math.floor(elapsedMinutes / 60)
  if (hours < 24) return `${hours} 小时前`
  return `${Math.floor(hours / 24)} 天前`
}

function dayLabel(date: string) {
  const parsed = new Date(date)
  if (Number.isNaN(parsed.getTime())) return ''
  return `${parsed.getFullYear()} 年 ${parsed.getMonth() + 1} 月 ${parsed.getDate()} 日`
}

/**
 * 全站的轻量直播状态灯。
 *
 * 灯只有一个圆点：灰色是不在播，红色呼吸是在播，详情要点开才看。
 * 数据来自只读接口 `/api/content/live-status`。接口不可用或观测过期时保留入口，
 * 但降级为中性「待确认」状态，不把旧结论冒充当前事实。
 */
export function LiveStatusIndicator() {
  // 站名以后台「标题 · 导航 · 页头」的站点标题为准，改了立即生效。
  const siteName = useSiteCopy().site.title
  const t = useSiteTexts()
  const pathname = usePathname()
  const [snapshot, setSnapshot] = useState<LiveStatusSnapshot | null>(null)
  const [open, setOpen] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [mounted, setMounted] = useState(false)
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null)
  const [statusHint, setStatusHint] = useState<string | null>(null)
  const [dialogPosition, setDialogPosition] = useState({ top: 64, left: 16 })
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLElement>(null)
  const hintTimerRef = useRef<number | null>(null)

  const dismissStatusHint = useCallback(() => {
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current)
    hintTimerRef.current = null
    setStatusHint(null)
  }, [])

  const showStatusHint = useCallback((message: string) => {
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current)
    setStatusHint(message)
    hintTimerRef.current = window.setTimeout(() => {
      hintTimerRef.current = null
      setStatusHint(null)
    }, HINT_DURATION_MS)
  }, [])

  useEffect(() => {
    // 路由切换会替换页头节点；录播室加载完完整档案时也会在同一路由内
    // 用 Timeline 页头替换加载壳。只监听 pathname 会让 portal 留在已移除的旧节点里，
    // 于是按钮和开播提示一起消失。观察 DOM 插槽变化，始终绑定当前仍在页面里的插槽。
    let frame: number | null = null
    const bindCurrentSlot = () => {
      frame = null
      const nextTarget = document.querySelector<HTMLElement>('[data-live-status-slot]')
      setPortalTarget((current) => (current === nextTarget ? current : nextTarget))
      setMounted(true)
    }
    const scheduleBind = () => {
      if (frame !== null) return
      frame = requestAnimationFrame(bindCurrentSlot)
    }

    scheduleBind()
    const observer = new MutationObserver(scheduleBind)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => {
      observer.disconnect()
      if (frame !== null) cancelAnimationFrame(frame)
    }
  }, [pathname])

  useEffect(() => {
    const forceHint = process.env.NODE_ENV !== 'production'
      && new URLSearchParams(window.location.search).get('hint') === 'live'
    try {
      if (!forceHint && window.localStorage.getItem(FIRST_VISIT_HINT_KEY)) return
      if (!forceHint) window.localStorage.setItem(FIRST_VISIT_HINT_KEY, 'shown')
    } catch {
      // 隐私模式或存储被禁用时照常显示；提示本身不值得阻塞页面。
    }
    const showFrame = requestAnimationFrame(() => showStatusHint('点击查看直播间状态'))
    return () => {
      cancelAnimationFrame(showFrame)
    }
  }, [showStatusHint])

  useEffect(() => {
    if (snapshot?.status !== 'live') return
    if (Date.now() - Date.parse(snapshot.observedAt) > STALE_LIMIT_MS) return

    // 同一场直播在一次浏览器会话里提示一次；startedAt 变化即视为新一场。
    // 页面已经开着时由轮询从 offline 切到 live，也会走到这里主动提醒。
    const sessionId = snapshot.startedAt ?? 'live-without-start-time'
    try {
      if (window.sessionStorage.getItem(LIVE_SESSION_HINT_KEY) === sessionId) return
      window.sessionStorage.setItem(LIVE_SESSION_HINT_KEY, sessionId)
    } catch {
      // 存储不可用时宁可再次提示，也不能让真实的开播状态静默消失。
    }
    const showFrame = requestAnimationFrame(() => showStatusHint('正在直播 · 点击查看直播间状态'))
    return () => cancelAnimationFrame(showFrame)
  }, [showStatusHint, snapshot])

  useEffect(() => () => {
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current)
  }, [])

  // 录播室顶部的「上次开播」读这一份，不再自己发请求。
  useEffect(() => publishLiveStatus(snapshot), [snapshot])

  useEffect(() => {
    let cancelled = false
    let activeController: AbortController | null = null

    async function refresh() {
      // 页面恢复联网或重新获得可见性时会立即刷新；取消旧请求，避免旧的
      // offline 响应晚于新的 live 响应到达后把状态倒退回去。
      activeController?.abort()
      activeController = null

      const forced = new URLSearchParams(window.location.search).get('live')
      if (process.env.NODE_ENV !== 'production' && forced === 'unavailable') {
        if (!cancelled) setSnapshot(null)
        return
      }
      if (process.env.NODE_ENV !== 'production' && (forced === 'offline' || forced === 'live' || forced === 'stale')) {
        if (!cancelled) {
          const demo = localDemo(forced === 'offline' ? 'offline' : 'live')
          setSnapshot(forced === 'stale'
            ? { ...demo, observedAt: new Date(Date.now() - STALE_LIMIT_MS - 60_000).toISOString() }
            : demo)
        }
        return
      }

      const controller = new AbortController()
      activeController = controller
      const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
      try {
        const response = await fetch(`${CONTENT_ORIGIN}${STATUS_PATH}`, { cache: 'no-store', signal: controller.signal })
        if (!response.ok) throw new Error('live status unavailable')
        const next: unknown = await response.json()
        if (cancelled) return
        // 拿不到合规的快照就保持上一次的显示，而不是把灯换成一个错的状态。
        if (validSnapshot(next)) setSnapshot(next)
      } catch {
        // 接口不通或超时时保留上一份数据；渲染层会在它过期后自动降级为待确认。
      } finally {
        window.clearTimeout(timer)
        if (activeController === controller) activeController = null
      }
    }

    const refreshWhenVisible = () => {
      if (document.hidden) return
      setNow(Date.now())
      void refresh()
    }

    void refresh()
    // 标签页在后台时不轮询。`/api/content/live-status` 是 no-store 的（实测 377 B、
    // TTFB 424–611ms），后台挂一小时就是 60 次不可缓存的请求，换来一个没人看见的圆点。
    // 页面回到前台时下面的 visibilitychange → refreshWhenVisible 会立刻补一次，
    // 所以状态不会因此变旧——只是把「没人看的时候」这段省掉。
    const refreshTimer = window.setInterval(() => {
      if (document.hidden) return
      void refresh()
    }, REFRESH_MS)
    const clockTimer = window.setInterval(() => {
      if (document.hidden) return
      setNow(Date.now())
    }, 30_000)
    window.addEventListener('online', refreshWhenVisible)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    return () => {
      cancelled = true
      activeController?.abort()
      window.clearInterval(refreshTimer)
      window.clearInterval(clockTimer)
      window.removeEventListener('online', refreshWhenVisible)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [])

  // 路由变化（含点“回到首页”）后收起浮窗，避免手机端遮住新页面内容。
  // 在渲染期比对上一次的路径来收起，而不是在 effect 里 setState（会多一轮级联渲染）。
  const [openedOnPath, setOpenedOnPath] = useState(pathname)
  if (openedOnPath !== pathname) {
    setOpenedOnPath(pathname)
    if (open) setOpen(false)
  }

  useEffect(() => {
    if (!open) return
    const close =(event: MouseEvent | TouchEvent) => {
      const path = event.composedPath()
      const root = rootRef.current
      const dialog = dialogRef.current
      if ((root && path.includes(root)) || (dialog && path.includes(dialog))) return
      setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('touchstart', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('touchstart', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const currentDuration = useMemo(() => {
    if (snapshot?.status !== 'live' || !snapshot.startedAt) return null
    return durationLabel((now - Date.parse(snapshot.startedAt)) / 60_000)
  }, [now, snapshot])

  if (!mounted || !portalTarget) return null
  const stale = snapshot === null || now - Date.parse(snapshot.observedAt) > STALE_LIMIT_MS
  const mode: LiveStatusSnapshot['status'] | 'unknown' = stale ? 'unknown' : snapshot.status
  const live = mode === 'live'
  const offline = mode === 'offline'
  const liveTitle = snapshot?.title?.trim() || ''
  const roomUrl = snapshot?.roomUrl ?? null
  const label = live
    ? '正在直播，打开直播状态'
    : offline
      ? '当前未开播，打开直播记录'
      : '直播状态暂时不可确认，打开说明'

  const indicator = (
    <div ref={rootRef} className="relative z-[70] shrink-0">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          dismissStatusHint()
          if (!open && buttonRef.current) {
            const rect = buttonRef.current.getBoundingClientRect()
            const panelWidth = Math.min(352, window.innerWidth - 32)
            setDialogPosition({
              top: rect.bottom + 12,
              left: Math.max(16, Math.min(rect.left, window.innerWidth - panelWidth - 16)),
            })
          }
          setOpen((value) => !value)
        }}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={label}
        title={label}
        data-live-status={mode}
        className={`ui-press flex h-11 items-center gap-2 rounded-sm text-sm font-semibold tracking-tight transition-colors ${
          live
            ? 'text-ink hover:text-today'
            : offline
              ? 'text-ink/85 hover:text-ink'
              : 'text-muted hover:text-ink'
        }`}
      >
        <span className="relative flex h-3 w-3 items-center justify-center" aria-hidden>
          {live && <span className="absolute h-3 w-3 animate-ping rounded-full bg-today/20 motion-reduce:animate-none" />}
          <span className={`relative h-1.5 w-1.5 rounded-full ${
            live
              ? 'bg-today shadow-[0_0_10px_rgba(255,107,117,0.8)]'
              : offline
                ? 'bg-faint/60'
                : 'border border-muted bg-transparent'
          }`} />
        </span>
        <span>{siteName}</span>
      </button>

      {statusHint && !open && (
        <p
          role="status"
          className="ui-sheet-in pointer-events-none absolute left-0 top-full z-50 mt-1.5 whitespace-nowrap rounded-lg border border-line/80 bg-base/95 px-3 py-2 text-meta font-normal tracking-normal text-muted shadow-[0_12px_36px_rgba(0,0,0,0.24)] backdrop-blur-xl"
        >
          {statusHint}
        </p>
      )}

      {open && createPortal(
        <section
          ref={dialogRef}
          role="dialog"
          aria-label="直播状态"
          className="ui-sheet-in fixed z-[80] w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-line/90 bg-base/95 shadow-[0_24px_80px_rgba(0,0,0,0.38)] backdrop-blur-xl"
          style={dialogPosition}
        >
          <div className="p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                live
                  ? 'bg-today shadow-[0_0_10px_rgba(255,107,117,0.8)]'
                  : offline
                    ? 'bg-faint/70'
                    : 'border border-muted bg-transparent'
              }`} />
              <div className="min-w-0 flex-1">
                <p className="font-mono text-meta uppercase tracking-[0.16em] text-faint">{t('site-live-eyebrow')}</p>
                <h2 className="mt-2 text-h3 font-semibold text-ink">
                  {live
                    ? liveTitle || t('site-live-title-live')
                    : offline
                      ? t('site-live-title-offline')
                      : snapshot
                        ? t('site-live-title-stale')
                        : t('site-live-title-unavailable')}
                </h2>
                <p className="mt-2 text-body text-muted">
                  {live
                    ? `${snapshot?.platform ?? ''}${currentDuration ? ` · 已观测 ${currentDuration}` : ''}`
                    : offline
                      ? snapshot?.lastEndedAt
                        ? t('site-live-offline-last', { time: relativeTime(snapshot.lastEndedAt, now) })
                        : t('site-live-offline-waiting')
                      : snapshot
                        ? t('site-live-stale-checked', { time: relativeTime(snapshot.observedAt, now) })
                        : t('site-live-unavailable-waiting')}
                </p>
                {offline && liveTitle && (
                  <p className="mt-1 text-meta text-faint">{t('site-live-last-title', { title: liveTitle })}</p>
                )}
                {mode === 'unknown' && snapshot && (
                  <p className="mt-1 text-meta text-faint">
                    上次观测到：{snapshot.status === 'live' ? `正在直播${liveTitle ? ` · ${liveTitle}` : ''}` : '未开播'}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 grid gap-2">
              <Link
                href="/"
                prefetch={false}
                onClick={() => setOpen(false)}
                data-analytics-event="nav.click"
                data-analytics-target="home"
                className="ui-press flex min-h-11 w-full items-center justify-between rounded-full border border-line bg-surface px-4 text-control font-medium text-ink transition-colors hover:border-live/60 hover:bg-raised"
              >
                {t('site-live-home')}
                <span aria-hidden>→</span>
              </Link>

              {(live || mode === 'unknown') && roomUrl && (
                <a
                  href={roomUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="ui-press flex min-h-11 w-full items-center justify-between rounded-full bg-ink px-4 text-control font-medium text-on-light"
                >
                  {live ? t('site-live-room') : t('site-live-room-confirm')}
                  <span aria-hidden>↗</span>
                </a>
              )}
            </div>

            {snapshot && (
              <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line/70 bg-line/70">
                <LiveWindowStat label="最近 7 天" value={snapshot.recent7d} />
                <LiveWindowStat label="最近 30 天" value={snapshot.recent30d} />
              </dl>
            )}

            <p className="mt-4 text-meta leading-relaxed text-faint">
              {mode === 'unknown' ? t('site-live-note-unknown') : t('site-live-note-known')}
              {snapshot && (
                <>
                  {' '}{t('site-live-note-windows')}
                  {(!snapshot.recent7d.covered || !snapshot.recent30d.covered) && dayLabel(snapshot.monitoringSince)
                    ? ` ${t('site-live-note-partial', { date: dayLabel(snapshot.monitoringSince) })}`
                    : ''}
                  {' '}{t('site-live-note-checked', { time: relativeTime(snapshot.observedAt, now) })}
                </>
              )}
            </p>

            <p className="mt-4 border-t border-line/60 pt-4 text-meta leading-relaxed text-faint">
              {t('site-live-alert-hint')}{' '}
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => {
                  setOpen(false)
                  openLiveAlertSignup({ returnFocus: buttonRef.current })
                }}
                data-analytics-event="nav.click"
                data-analytics-target="live-alert-panel"
                className="ui-press tap-area relative rounded-sm text-live underline underline-offset-4 transition-opacity hover:opacity-80"
              >
                {t('site-live-alert-cta')}
              </button>
            </p>
          </div>
        </section>,
        document.body,
      )}
    </div>
  )

  return createPortal(indicator, portalTarget)
}

function LiveWindowStat({ label, value }: { label: string; value: LiveWindow }) {
  return (
    <div className="bg-surface/80 p-3.5">
      <dt className="font-mono text-meta text-faint">
        {label}
        {!value.covered && <span className="ml-1 text-faint/70">（仅观测期）</span>}
      </dt>
      <dd className="mt-1.5 text-control font-semibold text-ink">{value.sessions} 次</dd>
      <dd className="mt-0.5 text-meta text-muted">{durationLabel(value.totalMinutes)}</dd>
    </div>
  )
}
