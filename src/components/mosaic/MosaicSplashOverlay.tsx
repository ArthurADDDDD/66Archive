'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { streamerName } from '@/config/site'
import { SiteText } from '@/components/SiteText'
import { useSiteTexts } from '@/components/LiveContentProvider'
import type { MosaicHandle, MosaicPhase } from './engine'
import type { MosaicData } from './data'
import { MosaicView } from './MosaicView'

/** 播完后「进入 N」的倒计时秒数 */
const COUNTDOWN_SECONDS = 5
const SPEEDS = [1, 2, 4] as const

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)'
function subscribeReduced(onChange: () => void) {
  const mq = window.matchMedia(REDUCED_QUERY)
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}
const readReduced = () => window.matchMedia(REDUCED_QUERY).matches

const PILL =
  'ui-press inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-line/80 bg-surface/90 px-4 text-meta shadow-[0_12px_32px_rgba(0,0,0,0.35)] backdrop-blur transition-colors hover:border-live/60 hover:text-live focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-live'

/**
 * 首页开屏覆盖层（手机 App 开屏广告式）：盖在整页之上，底下的页面模糊掉。
 *
 * 右上角「跳过」与倍速；播完后变成「进入 N」倒计时，鼠标停在马赛克上或手机点开预览卡时暂停。
 * 底部「N 个日夜」随播放从 0 走到终值；「下次自动跳过」写 localStorage。
 * 减弱动态：直接显示成品，不自动倒计时关闭，只留「进入」。
 *
 * 挂到 body：首页 main 的入场动画带 transform，会把 fixed 限制在 main 里。
 */
export function MosaicSplashOverlay({
  data,
  autoSkip,
  onAutoSkipChange,
  onClose,
}: {
  data: MosaicData
  autoSkip: boolean
  onAutoSkipChange: (on: boolean) => void
  onClose: () => void
}) {
  const t = useSiteTexts()
  const router = useRouter()
  const reduced = useSyncExternalStore(subscribeReduced, readReduced, () => false)
  const rootRef = useRef<HTMLDivElement>(null)
  const primaryRef = useRef<HTMLButtonElement>(null)
  const handleRef = useRef<MosaicHandle | null>(null)
  const engagedRef = useRef(false)
  const [phase, setPhase] = useState<MosaicPhase>('loading')
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1)
  const speedRef = useRef<number>(1)
  const [remaining, setRemaining] = useState(COUNTDOWN_SECONDS)

  const nights = Math.max(0, Math.round(data.nights || 0))
  // 天数直接写进 DOM（每帧都在变，不走 React 状态）；节点重建时用最近一次的值补上。减弱动态直接给终值。
  const nightsShown = useRef(reduced ? nights : 0)
  const nightsEl = useRef<HTMLSpanElement | null>(null)
  const setNightsEl = useCallback((el: HTMLSpanElement | null) => {
    nightsEl.current = el
    if (el) el.textContent = String(nightsShown.current)
  }, [])
  const showNights = useCallback((value: number) => {
    if (value === nightsShown.current && nightsEl.current?.textContent) return
    nightsShown.current = value
    if (nightsEl.current) nightsEl.current.textContent = String(value)
  }, [])

  const close = useCallback(() => onClose(), [onClose])
  const navigate = useCallback(
    (href: string) => {
      onClose()
      router.push(href)
    },
    [onClose, router],
  )

  // 锁滚动、标记页面（globals.css 据此暂停底下的 CSS 动画，免得整屏模糊每帧重算）、焦点进来、Esc 关闭、Tab 收束
  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null
    const html = document.documentElement
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    html.dataset.mosaicSplash = 'open'
    primaryRef.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        close()
      } else if (e.key === 'Tab') {
        // 与 GalleryBoard 灯箱同一做法：aria-modal 管不住物理 Tab 键，焦点要自己收在层里
        const root = rootRef.current
        if (!root) return
        const focusable = Array.from(
          root.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => el.getClientRects().length > 0)
        if (focusable.length === 0) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        const active = document.activeElement as HTMLElement | null
        const outside = !active || !root.contains(active)
        if (e.shiftKey ? active === first || outside : active === last || outside) {
          e.preventDefault()
          ;(e.shiftKey ? last : first).focus()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      delete html.dataset.mosaicSplash
      if (prevFocus?.isConnected) prevFocus.focus({ preventScroll: true })
    }
  }, [close])

  // 播完后倒计时；悬停 / 看预览卡 / 标签页在后台时不走
  useEffect(() => {
    if (phase !== 'done' || reduced) return
    let left = COUNTDOWN_SECONDS * 1000
    let last = performance.now()
    const timer = window.setInterval(() => {
      const nowMs = performance.now()
      const dt = nowMs - last
      last = nowMs
      if (engagedRef.current || document.hidden) return
      left -= dt
      setRemaining(Math.max(0, Math.ceil(left / 1000)))
      if (left <= 0) {
        window.clearInterval(timer)
        close()
      }
    }, 200)
    return () => window.clearInterval(timer)
  }, [phase, reduced, close])

  const onHandle = useCallback((handle: MosaicHandle | null) => {
    handleRef.current = handle
    if (handle && speedRef.current !== 1) handle.setSpeed(speedRef.current)
  }, [])
  const onPhase = useCallback(
    (next: MosaicPhase) => {
      if (next === 'failed') {
        close()
        return
      }
      if (next === 'done') showNights(nights)
      setPhase(next)
    },
    [close, nights, showNights],
  )
  const onProgress = useCallback((fraction: number) => showNights(Math.round(fraction * nights)), [nights, showNights])
  const onEngage = useCallback((active: boolean) => {
    engagedRef.current = active
  }, [])

  const cycleSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]
    speedRef.current = next
    setSpeed(next)
    handleRef.current?.setSpeed(next)
  }

  const done = phase === 'done'
  const primaryLabel = !done ? t('home-splash-skip') : reduced ? t('home-splash-enter') : t('home-splash-enter-countdown', { seconds: remaining })

  return createPortal(
    <div
      ref={rootRef}
      data-mosaic-splash-root=""
      role="dialog"
      aria-modal="true"
      aria-label={t('home-splash-label')}
      className="fixed inset-0 z-[100] flex flex-col"
    >
      {/* 淡入只加在各层自己身上，不加在外层：外层一旦带 opacity 动画就成了 backdrop root，
          模糊层只能模糊到外层里面的东西，底下的页面反而原样透出来。 */}
      <div aria-hidden="true" className="ui-backdrop-in absolute inset-0 bg-base/80 backdrop-blur-xl" />

      <div className="ui-backdrop-in relative flex items-center justify-end gap-2 px-4 pt-[calc(env(safe-area-inset-top)+1rem)] sm:px-6 sm:pt-[calc(env(safe-area-inset-top)+1.5rem)]">
        {!done && (
          <button
            type="button"
            onClick={cycleSpeed}
            aria-label={t('home-splash-speed', { speed: `${speed}×` })}
            className={`${PILL} min-w-[3.25rem] font-mono tnum ${speed === 1 ? 'text-muted' : 'text-live'}`}
          >
            {speed}×
          </button>
        )}
        <button ref={primaryRef} type="button" onClick={close} className={`${PILL} min-w-[4.5rem] text-ink`}>
          <span className="tnum">{primaryLabel}</span>
        </button>
      </div>

      <div className="ui-backdrop-in relative min-h-0 flex-1 px-4 py-3 sm:px-10 sm:py-5">
        <MosaicView
          data={data}
          label={t('home-splash-mosaic-label', { name: streamerName })}
          className="h-full w-full"
          onHandle={onHandle}
          onPhase={onPhase}
          onProgress={onProgress}
          onEngage={onEngage}
          onNavigate={navigate}
        />
        {phase === 'loading' && (
          <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 animate-pulse rounded-full bg-live" />
        )}
      </div>

      <div className="ui-backdrop-in relative flex flex-col items-center gap-3 px-4 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-1 sm:pb-[calc(env(safe-area-inset-bottom)+1.75rem)]">
        <p className="text-body text-muted">
          <SiteText
            id="home-splash-nights"
            vars={{ nights: <span ref={setNightsEl} className="font-mono text-h3 font-semibold text-ink tnum" /> }}
          />
        </p>
        <label
          className={`ui-press inline-flex cursor-pointer select-none items-center gap-2 rounded-full border px-3 py-1.5 text-meta backdrop-blur transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-live ${
            autoSkip ? 'border-live/60 bg-live/10 text-live' : 'border-line/80 bg-surface/90 text-muted hover:text-ink'
          }`}
        >
          <input type="checkbox" className="sr-only" checked={autoSkip} onChange={(e) => onAutoSkipChange(e.target.checked)} />
          <span
            aria-hidden="true"
            className={`flex h-3.5 w-3.5 items-center justify-center rounded-[4px] border ${autoSkip ? 'border-live bg-live text-base' : 'border-faint'}`}
          >
            {autoSkip && (
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5">
                <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </span>
          <SiteText id="home-splash-auto-skip" />
        </label>
      </div>
    </div>,
    document.body,
  )
}
