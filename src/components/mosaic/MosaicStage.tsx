'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import { palette } from '@/config/site'
import {
  createMosaic,
  readParams,
  type MosaicHandle,
  type MosaicPhase,
  type TunableKey,
} from './engine'

const BASE = '/mosaic/'
const KIND_LABELS = { live: '直播', video: '视频', photo: '画廊' } as const

/** 站点色板里的十六进制色转成 0–1 浮点，传给着色器 */
function rgbOf(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

const subscribeNone = () => () => {}
const readSearch = () => window.location.search

const TUNABLES: { key: TunableKey; label: string; min: number; max: number; step: number; digits: number }[] = [
  { key: 'dur', label: '总时长（秒）', min: 4, max: 60, step: 1, digits: 0 },
  { key: 'ease', label: '节奏曲线 p', min: 0.2, max: 2, step: 0.05, digits: 2 },
  { key: 'mix', label: '按日期占比', min: 0, max: 1, step: 0.05, digits: 2 },
  { key: 'mag', label: '放大镜倍数', min: 0.5, max: 5, step: 0.1, digits: 1 },
  { key: 'rot', label: '倾斜角度', min: 0, max: 8, step: 0.5, digits: 1 },
]

function TunePanel({ handle }: { handle: MosaicHandle | null }) {
  const [open, setOpen] = useState(false)
  const [vals, setVals] = useState(() => readParams(new URLSearchParams(window.location.search)))
  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2">
      {open && (
        <form
          className="w-64 space-y-3 rounded-xl border border-line bg-surface/95 p-4 text-meta text-muted shadow-[0_18px_55px_rgba(0,0,0,0.35)] backdrop-blur"
          onSubmit={(e) => e.preventDefault()}
        >
          {TUNABLES.map((t) => (
            <label key={t.key} className="block">
              <span className="flex justify-between">
                <span>{t.label}</span>
                <span className="font-mono text-ink">{vals[t.key].toFixed(t.digits)}</span>
              </span>
              <input
                type="range"
                className="mt-1 w-full accent-live"
                min={t.min}
                max={t.max}
                step={t.step}
                value={vals[t.key]}
                onChange={(e) => {
                  const v = parseFloat(e.target.value)
                  setVals((s) => ({ ...s, [t.key]: v }))
                  handle?.setParam(t.key, v)
                }}
              />
            </label>
          ))}
          <div className="flex gap-2">
            <button
              type="button"
              className="ui-press rounded-full border border-line/80 px-3 py-1.5 text-ink transition-colors hover:border-live/60 hover:text-live"
              onClick={() => { handle?.replay(); setOpen(false) }}
            >
              重播
            </button>
            <button
              type="button"
              className="ui-press rounded-full border border-line/80 px-3 py-1.5 transition-colors hover:border-live/60 hover:text-live"
              onClick={() => setOpen(false)}
            >
              收起
            </button>
          </div>
        </form>
      )}
      <button
        type="button"
        aria-label="调节参数"
        className="ui-press flex h-10 w-10 items-center justify-center rounded-full border border-line/80 bg-surface/90 text-muted shadow-[0_12px_32px_rgba(0,0,0,0.35)] backdrop-blur transition-colors hover:border-live/60 hover:text-live"
        onClick={() => setOpen((v) => !v)}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M4 7h10M18 7h2M4 17h2M10 17h10" strokeLinecap="round" />
          <circle cx="16" cy="7" r="2" />
          <circle cx="8" cy="17" r="2" />
        </svg>
      </button>
    </div>
  )
}

/**
 * 照片马赛克舞台：把 WebGL 引擎（engine.ts）挂进一块容器，容器高度由页面给定，
 * 字形在里面 contain 居中。卸载时引擎负责释放 rAF、监听器与 GL 资源。
 */
export function MosaicStage({ label }: { label: string }) {
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stillRef = useRef<HTMLImageElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const cardBoxRef = useRef<HTMLDivElement>(null)
  const cardPhRef = useRef<HTMLDivElement>(null)
  const cardImgRef = useRef<HTMLImageElement>(null)
  const cardDateRef = useRef<HTMLDivElement>(null)
  const cardTitleRef = useRef<HTMLDivElement>(null)
  const cardKindRef = useRef<HTMLSpanElement>(null)
  const fpsRef = useRef<HTMLDivElement>(null)
  const router = useRouter()
  const routerRef = useRef(router)
  const [handle, setHandle] = useState<MosaicHandle | null>(null)
  const [phase, setPhase] = useState<MosaicPhase>('loading')
  const search = useSyncExternalStore(subscribeNone, readSearch, () => '')
  const tune = new URLSearchParams(search).get('tune') === '1'

  useEffect(() => {
    routerRef.current = router
  }, [router])

  useEffect(() => {
    const stage = stageRef.current
    const canvas = canvasRef.current
    const still = stillRef.current
    const card = cardRef.current
    const cardBox = cardBoxRef.current
    const cardPh = cardPhRef.current
    const cardImg = cardImgRef.current
    const cardDate = cardDateRef.current
    const cardTitle = cardTitleRef.current
    const cardKind = cardKindRef.current
    if (!stage || !canvas || !still || !card || !cardBox || !cardPh || !cardImg || !cardDate || !cardTitle || !cardKind) return
    const h = createMosaic({
      dom: {
        stage, canvas, still, card, cardBox, cardPh, cardImg, cardDate, cardTitle, cardKind, fps: fpsRef.current,
      },
      base: BASE,
      query: new URLSearchParams(window.location.search),
      shadowRgb: rgbOf(palette.base).map((v) => v * 0.3) as [number, number, number],
      stillAlt: label,
      kindLabels: KIND_LABELS,
      navigate: (href) => routerRef.current.push(href),
      onPhase: setPhase,
    })
    setHandle(h)
    return () => {
      h.destroy()
      setHandle(null)
    }
  }, [label])

  return (
    <>
      <div
        ref={stageRef}
        className="relative mx-auto h-[calc(100svh-9.5rem)] min-h-[20rem] w-full"
      >
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" role="img" aria-label={label} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={stillRef} alt="" hidden className="absolute max-w-none" draggable={false} />
        {phase === 'playing' && (
          <button
            type="button"
            aria-label="跳过"
            className="ui-press absolute bottom-0 right-0 rounded-full border border-line/80 bg-surface/90 px-4 py-2 text-meta text-muted shadow-[0_12px_32px_rgba(0,0,0,0.35)] backdrop-blur transition-colors hover:border-live/60 hover:text-live"
            onClick={() => handle?.skip()}
          >
            跳过
          </button>
        )}
      </div>

      <div
        ref={cardRef}
        data-show="false"
        style={{ display: 'none' }}
        className="pointer-events-none fixed z-50 w-max max-w-[calc(100vw-24px)] gap-4 rounded-xl border border-line bg-surface/95 p-3 opacity-0 shadow-[0_18px_55px_rgba(0,0,0,0.35)] backdrop-blur transition-opacity duration-150 data-[show=true]:opacity-100"
      >
        <div ref={cardBoxRef} className="relative shrink-0 overflow-hidden rounded-lg bg-raised">
          <div ref={cardPhRef} className="absolute inset-0" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={cardImgRef}
            alt=""
            data-loaded="false"
            className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-150 data-[loaded=true]:opacity-100"
          />
        </div>
        <div className="flex min-w-0 w-40 flex-col justify-between gap-2 sm:w-48">
          <div className="min-w-0">
            <div ref={cardDateRef} className="font-mono text-meta text-muted" />
            <div ref={cardTitleRef} className="mt-1 line-clamp-2 text-body text-ink" />
          </div>
          <div className="flex items-center justify-between text-meta text-faint">
            <span ref={cardKindRef} />
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M7 17 17 7M9 7h8v8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
      </div>

      <div
        ref={fpsRef}
        style={{ display: 'none' }}
        className="fixed bottom-4 left-4 z-40 rounded-full border border-line/80 bg-surface/90 px-3 py-1 font-mono text-meta text-muted"
      />
      {tune && <TunePanel handle={handle} />}
    </>
  )
}
