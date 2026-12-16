'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { streamerName } from '@/config/site'
import { SiteText } from '@/components/SiteText'
import { useSiteTexts } from '@/components/LiveContentProvider'
import { mosaicUsesMobileLayout, type MosaicHandle, type MosaicPhase, type MosaicTool, type MosaicView as MosaicViewState } from './engine'
import { loadMosaicData, supportsMosaic, type MosaicData } from './data'
import { MosaicView } from './MosaicView'
import { markMosaicOpened } from './opened'

const SPEEDS = [1, 2, 4] as const
const EMPTY_QUERY = new URLSearchParams()
/** 预览卡最高到导航下沿（导航 py-5 + h-11 ≈ 84px），可以伸出舞台，舞台不必为卡片留白 */
const CARD_TOP = 88

const PILL =
  'ui-press inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-line/80 bg-surface/50 px-4 text-meta transition-colors hover:border-live/60 hover:text-live focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-live'

type Status = 'loading' | 'ready' | 'unsupported' | 'failed'

/** 工具条上的小圆钮（与倍速同一套边框和悬停色，小一号） */
const TOOL =
  'ui-press inline-flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-meta transition-colors hover:text-live disabled:pointer-events-none disabled:opacity-35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-live'
const ZOOM_STEP = 1.6

function ToolIcon({ name }: { name: 'lens' | 'hand' | 'minus' | 'plus' | 'fit' }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      {name === 'lens' && (
        <>
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="m15.5 15.5 5 5" strokeLinecap="round" />
        </>
      )}
      {name === 'hand' && (
        <path
          d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11m0-6.5V4a1.5 1.5 0 0 1 3 0v7m0-5.5a1.5 1.5 0 0 1 3 0V12m0-3.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-1a7 7 0 0 1-5.6-2.8L4.3 15a1.6 1.6 0 0 1 2.4-2.1L8 14"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {name === 'minus' && <path d="M5 12h14" strokeLinecap="round" />}
      {name === 'plus' && <path d="M5 12h14M12 5v14" strokeLinecap="round" />}
      {name === 'fit' && (
        <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  )
}

/**
 * 画廊的「拼图」模块：全直播合集的交互版。和纪念版 / 全量版 / 全直播合集平级，就在页面里（导航、页脚照常），
 * 不是盖在页面上的开屏——没有倒计时、跳过、自动关闭，切到别的标签就离开（站长 12-16 定）。
 *
 * 每次切进来从头拼一遍，拼完停在那儿随便看：桌面悬停看是哪一天、点进去；手机按住拖动，放大镜跟着手指走。
 * 像设计软件一样能放大、挪画面（站长 12-16）：工具条的 − / + 、Ctrl + 滚轮或触控板捏合、手机两指捏合；
 * 放大后桌面按住拖动、手机切到「抓手」单指拖动。缩放只发生在舞台里面，舞台本身夹在全站左右安全线以内。
 * 还在拼的时候点一下（或倍速）就直接拼完。底下一行只写收录数，再下一行是年份药丸（站长 12-16：不写操作提示、
 * 不要「再拼一次」）；选了某一年，别的年份压暗、点不到。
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
  const [view, setView] = useState<MosaicViewState>({ zoom: 1, maxZoom: 1 })
  const [tool, setTool] = useState<MosaicTool>('lens')
  const chooseTool = (next: MosaicTool) => {
    setTool(next)
    handleRef.current?.setTool(next)
  }
  const zoomed = view.zoom > 1.001
  const [year, setYear] = useState<number | null>(null)
  const chooseYear = (next: number | null) => {
    setYear(next)
    handleRef.current?.setYear(next)
  }

  useEffect(() => {
    markMosaicOpened()
    // 标签行往往在首屏下面：切进来时把拼图带进视野
    sectionRef.current?.scrollIntoView({ block: 'nearest' })
    if (!supportsMosaic()) {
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

  // 这块屏幕实际用的版式里有什么：多少条视频与直播、多少张照片，每年各多少（同一条只算一次）
  const summary = useMemo(() => {
    if (!data) return null
    const cells = data.layouts[mobile ? 'mobile' : 'desktop'].cells
    const seen = new Set<number>()
    const counts = new Map<number, number>()
    let entries = 0
    let photos = 0
    for (let i = 2; i < cells.length; i += 3) {
      const idx = cells[i]
      if (seen.has(idx)) continue
      seen.add(idx)
      const item = data.items[idx]
      if (!item) continue
      if (item.k === 'photo') photos++
      else entries++
      const y = Number.parseInt(item.d.slice(0, 4), 10)
      if (y) counts.set(y, (counts.get(y) ?? 0) + 1)
    }
    return { entries, photos, years: [...counts.entries()].sort((x, y) => x[0] - y[0]) }
  }, [data, mobile])
  const years = summary?.years ?? []
  const entryTotal = summary?.entries ?? total

  const onHandle = useCallback((handle: MosaicHandle | null) => {
    handleRef.current = handle
    if (handle && speedRef.current !== 1) handle.setSpeed(speedRef.current)
  }, [])
  const onPhase = useCallback(
    (next: MosaicPhase) => {
      if (next === 'failed') setStatus('failed')
      if (next === 'done') showCount(entryTotal)
      setPhase(next)
    },
    [entryTotal, showCount],
  )
  const onProgress = useCallback((fraction: number) => showCount(Math.round(fraction * entryTotal)), [entryTotal, showCount])

  const cycleSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]
    speedRef.current = next
    setSpeed(next)
    handleRef.current?.setSpeed(next)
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
      {phase !== 'loading' && (
        <div className="mb-2 flex items-center justify-end gap-2">
          {touch && (
            <div className="flex items-center gap-0.5 rounded-full border border-line/80 bg-surface/50 p-0.5" role="group" aria-label={t('gallery-mosaic-tools')}>
              {(['lens', 'hand'] as const).map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={tool === name}
                  aria-label={name === 'lens' ? t('gallery-mosaic-tool-lens') : t('gallery-mosaic-tool-hand')}
                  onClick={() => chooseTool(name)}
                  className={`${TOOL} ${tool === name ? 'bg-ink text-base hover:text-base' : 'text-muted'}`}
                >
                  <ToolIcon name={name} />
                </button>
              ))}
            </div>
          )}
          <div className="flex items-center gap-0.5 rounded-full border border-line/80 bg-surface/50 p-0.5">
            <button
              type="button"
              aria-label={t('gallery-mosaic-zoom-out')}
              disabled={!zoomed}
              onClick={() => handleRef.current?.zoomBy(1 / ZOOM_STEP)}
              className={`${TOOL} text-muted`}
            >
              <ToolIcon name="minus" />
            </button>
            <span className={`min-w-[3.25rem] px-1 text-center font-mono text-meta tnum ${zoomed ? 'text-ink' : 'text-faint'}`}>
              {Math.round(view.zoom * 100)}%
            </span>
            <button
              type="button"
              aria-label={t('gallery-mosaic-zoom-in')}
              disabled={view.zoom >= view.maxZoom - 0.001}
              onClick={() => {
                handleRef.current?.zoomBy(ZOOM_STEP)
                // 手机上放大后多半是想挪着看：顺手切到抓手（放大镜随时能切回来）
                if (touch && !zoomed) chooseTool('hand')
              }}
              className={`${TOOL} text-muted`}
            >
              <ToolIcon name="plus" />
            </button>
          </div>
          {/* 回到整个字形（设计软件里常见的「适应画面」）：单独一颗，放大后才亮 */}
          <button
            type="button"
            aria-label={t('gallery-mosaic-zoom-reset')}
            title={t('gallery-mosaic-zoom-reset')}
            disabled={!zoomed}
            onClick={() => {
              handleRef.current?.resetView()
              // 回到整个字形就没得挪了：手机切回放大镜
              if (touch) chooseTool('lens')
            }}
            className={`${TOOL} h-9 w-9 border border-line/80 bg-surface/50 text-muted`}
          >
            <ToolIcon name="fit" />
          </button>
        </div>
      )}
      <div
        className={`relative w-full overflow-hidden ${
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
            onView={setView}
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
            vars={{
              count: <span ref={setCountEl} className="font-mono text-h3 font-semibold text-ink tnum" />,
              photos: <span className="font-mono font-semibold text-ink tnum">{summary?.photos ?? 0}</span>,
            }}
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
      </div>
      {years.length > 1 && phase !== 'loading' && (
        <>
          {/* 电脑：小药丸全部列出，宽度够（约 1150px 以上）就是一排；窄一点的笔记本折成两排，不越过左右安全边距 */}
          <div className="mt-4 hidden flex-wrap justify-center gap-1 lg:flex" role="group" aria-label={t('gallery-mosaic-years')}>
            {[null, ...years.map(([y]) => y)].map((y) => {
              const on = year === y
              return (
                <button
                  key={y ?? 'all'}
                  type="button"
                  onClick={() => chooseYear(y)}
                  aria-pressed={on}
                  className={`ui-press shrink-0 rounded-full border px-2.5 py-1 font-mono text-meta tnum transition-colors ${
                    on ? 'border-today/70 bg-today/10 text-today' : 'border-line/80 text-muted hover:text-ink'
                  }`}
                >
                  {y === null ? <SiteText id="gallery-mosaic-year-all" /> : y}
                </button>
              )
            })}
          </div>
          {/* 手机、平板：和左上角导航同一种胶囊，点开是系统自带的选择器 */}
          <div className="mt-4 flex justify-center lg:hidden">
            <label className="ui-press relative flex h-11 items-center gap-1.5 rounded-full border border-line/80 bg-surface/70 px-4 text-meta text-muted transition-colors focus-within:border-muted/70 focus-within:text-ink">
              <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${year === null ? 'bg-live' : 'bg-today'}`} />
              <span aria-hidden className="font-mono tnum">
                {year === null ? t('gallery-mosaic-year-any') : year}
              </span>
              <span aria-hidden className="text-faint">⌄</span>
              <select
                value={year ?? ''}
                onChange={(e) => chooseYear(e.target.value ? Number(e.target.value) : null)}
                aria-label={t('gallery-mosaic-years')}
                className="absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-full opacity-0"
              >
                <option value="">{t('gallery-mosaic-year-any')}</option>
                {years.map(([y, n]) => (
                  <option key={y} value={y}>
                    {t('gallery-mosaic-year-option', { year: y, count: n })}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </>
      )}
    </section>
  )
}
