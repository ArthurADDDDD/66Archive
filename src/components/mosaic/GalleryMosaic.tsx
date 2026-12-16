'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { streamerName } from '@/config/site'
import { SiteText } from '@/components/SiteText'
import { useSiteTexts } from '@/components/LiveContentProvider'
import { mosaicUsesMobileLayout, type MosaicHandle, type MosaicPhase } from './engine'
import { loadMosaicData, supportsWebGL2, type MosaicData } from './data'
import { MosaicView } from './MosaicView'
import { markMosaicOpened } from './opened'

const SPEEDS = [1, 2, 4] as const
const EMPTY_QUERY = new URLSearchParams()
/** 预览卡最高到导航下沿（导航 py-5 + h-11 ≈ 84px），可以伸出舞台，舞台不必为卡片留白 */
const CARD_TOP = 88

const PILL =
  'ui-press inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-line/80 bg-surface/50 px-4 text-meta transition-colors hover:border-live/60 hover:text-live focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-live'

type Status = 'loading' | 'ready' | 'unsupported' | 'failed'

/**
 * 画廊的「拼图」模块：全直播合集的交互版。和纪念版 / 全量版 / 全直播合集平级，就在页面里（导航、页脚照常），
 * 不是盖在页面上的开屏——没有倒计时、跳过、自动关闭，切到别的标签就离开（站长 12-16 定）。
 *
 * 每次切进来从头拼一遍，拼完停在那儿随便看：桌面悬停看是哪一天、点进去；手机按住拖动，放大镜跟着手指走。
 * 还在拼的时候点一下（或倍速）就直接拼完；拼完后可以「再拼一次」。
 * 底部的数随拼图涨到全直播合集的张数（与标签上的数一致）。
 *
 * 只在客户端挂（GalleryBoard 用 next/dynamic 按需加载）：WebGL 引擎和 data.json 不进画廊首屏。
 */
export default function GalleryMosaic({
  total,
  onNavigate,
  onShowWall,
}: {
  total: number
  onNavigate: (href: string) => void
  /** 浏览器拼不了（没有 WebGL2、素材没取到）时给的出路：回到全直播合集 */
  onShowWall: () => void
}) {
  const t = useSiteTexts()
  const sectionRef = useRef<HTMLElement>(null)
  const handleRef = useRef<MosaicHandle | null>(null)
  const [data, setData] = useState<MosaicData | null>(null)
  const [status, setStatus] = useState<Status>('loading')
  const [phase, setPhase] = useState<MosaicPhase>('loading')
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1)
  const speedRef = useRef<number>(1)
  // 只在客户端渲染，这里读视口与指针类型没有水合问题
  const [mobile] = useState(() => mosaicUsesMobileLayout(EMPTY_QUERY))
  const [touch] = useState(() => !window.matchMedia('(hover: hover) and (pointer: fine)').matches)

  useEffect(() => {
    markMosaicOpened()
    // 标签行往往在首屏下面：切进来时把拼图带进视野
    sectionRef.current?.scrollIntoView({ block: 'nearest' })
    if (!supportsWebGL2()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStatus('unsupported')
      return
    }
    const ac = new AbortController()
    loadMosaicData(ac.signal).then((d) => {
      if (ac.signal.aborted) return
      if (d) {
        setData(d)
        setStatus('ready')
      } else {
        setStatus('failed')
      }
    })
    return () => ac.abort()
  }, [])

  // 数字直接写进 DOM（每帧都在变，不走 React 状态）；节点重建时用最近一次的值补上
  const shown = useRef(0)
  const countEl = useRef<HTMLSpanElement | null>(null)
  const setCountEl = useCallback((el: HTMLSpanElement | null) => {
    countEl.current = el
    if (el) el.textContent = String(shown.current)
  }, [])
  const showCount = useCallback((value: number) => {
    if (value === shown.current && countEl.current?.textContent) return
    shown.current = value
    if (countEl.current) countEl.current.textContent = String(value)
  }, [])

  const onHandle = useCallback((handle: MosaicHandle | null) => {
    handleRef.current = handle
    if (handle && speedRef.current !== 1) handle.setSpeed(speedRef.current)
  }, [])
  const onPhase = useCallback(
    (next: MosaicPhase) => {
      if (next === 'failed') setStatus('failed')
      if (next === 'done') showCount(total)
      setPhase(next)
    },
    [total, showCount],
  )
  const onProgress = useCallback((fraction: number) => showCount(Math.round(fraction * total)), [total, showCount])

  const cycleSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]
    speedRef.current = next
    setSpeed(next)
    handleRef.current?.setSpeed(next)
  }
  const replay = () => {
    showCount(0)
    handleRef.current?.replay()
  }

  if (status === 'unsupported' || status === 'failed') {
    return (
      <section ref={sectionRef} className="py-16 text-center text-meta text-faint">
        {status === 'unsupported' ? <SiteText id="gallery-mosaic-unsupported" /> : <SiteText id="gallery-mosaic-failed" />}
        <button type="button" onClick={onShowWall} className="ml-2 text-live underline underline-offset-4">
          <SiteText id="gallery-mosaic-open-wall" />
        </button>
      </section>
    )
  }

  return (
    <section ref={sectionRef} aria-label={t('gallery-mosaic-section-label')} className="pb-4">
      {/* 字形在舞台里 contain 居中：手机一个大「6」，高度按屏幕留够；桌面一行「女流66」，按宽度铺开 */}
      <div
        className={`relative w-full ${
          mobile ? 'h-[min(calc(100svh-10rem),34rem)] min-h-[18rem]' : 'h-[min(calc(100svh-12rem),max(30rem,30vw))] min-h-[20rem]'
        }`}
      >
        {data && (
          <MosaicView
            data={data}
            label={t('gallery-mosaic-label', { name: streamerName })}
            className="h-full w-full"
            cardTop={CARD_TOP}
            onHandle={onHandle}
            onPhase={onPhase}
            onProgress={onProgress}
            onNavigate={onNavigate}
          />
        )}
        {phase === 'loading' && (
          <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 animate-pulse rounded-full bg-live" />
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
        <p className="text-body text-muted">
          <SiteText
            id="gallery-mosaic-count"
            vars={{ count: <span ref={setCountEl} className="font-mono text-h3 font-semibold text-ink tnum" /> }}
          />
        </p>
        {phase === 'playing' && (
          <button
            type="button"
            onClick={cycleSpeed}
            aria-label={t('gallery-mosaic-speed', { speed: `${speed}×` })}
            className={`${PILL} min-w-[3.25rem] font-mono tnum ${speed === 1 ? 'text-muted' : 'text-live'}`}
          >
            {speed}×
          </button>
        )}
        {phase === 'done' && (
          <button type="button" onClick={replay} className={`${PILL} text-muted`}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <SiteText id="gallery-mosaic-replay" />
          </button>
        )}
      </div>
      <p className="mt-2 text-center text-meta text-faint">
        {touch ? <SiteText id="gallery-mosaic-hint-touch" /> : <SiteText id="gallery-mosaic-hint-pointer" />}
      </p>
    </section>
  )
}
