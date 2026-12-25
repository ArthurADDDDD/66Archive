'use client'

import { useEffect, useRef } from 'react'
import { palette } from '@/config/site'
import { useSiteTexts } from '@/components/LiveContentProvider'
import { createMosaic, type MosaicHandle, type MosaicPhase, type MosaicScene, type MosaicView as MosaicViewState } from './engine'
import { MOSAIC_BASE, type MosaicData, type MosaicKind } from './data'

/** 站点色板里的十六进制色转成 0–1 浮点，传给着色器 */
function rgbOf(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

const EMPTY_QUERY = new URLSearchParams()

export interface MosaicViewProps {
  data: MosaicData
  /** 画布的无障碍名称 */
  label: string
  /** 舞台的尺寸由外面给（字形在里面 contain 居中） */
  className?: string
  /** 调参（/mosaic/ 页传地址栏参数；画廊模块不传） */
  query?: URLSearchParams
  /** 预览卡上沿最高到视口哪里（见 engine 的 cardTop）；不给就夹在舞台以内 */
  cardTop?: number
  /** 首页最后一幕：由外面排先后（见 engine 的 MosaicScene）。建引擎时读一次 */
  scene?: MosaicScene
  onHandle?: (handle: MosaicHandle | null) => void
  onPhase?: (phase: MosaicPhase) => void
  onProgress?: (fraction: number) => void
  onEngage?: (active: boolean) => void
  onView?: (view: MosaicViewState) => void
  onNavigate: (href: string) => void
}

/**
 * 马赛克舞台 + 悬停 / 拖动预览卡。画廊拼图模块与 /mosaic/ 页共用。
 * 舞台要放在 site-container-wide px-page 里：预览卡左右夹在舞台的左右沿，也就是全站的安全线上。
 * 引擎（engine.ts）按 data 创建一次；回调经 ref 转交，换了回调不会重建引擎。
 * 卸载时引擎负责释放 rAF、监听器与 GL 资源。
 */
export function MosaicView({
  data,
  label,
  className = '',
  query,
  cardTop,
  scene,
  onHandle,
  onPhase,
  onProgress,
  onEngage,
  onView,
  onNavigate,
}: MosaicViewProps) {
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const cardBoxRef = useRef<HTMLDivElement>(null)
  const cardPhRef = useRef<HTMLDivElement>(null)
  const cardImgRef = useRef<HTMLImageElement>(null)
  const cardDateRef = useRef<HTMLDivElement>(null)
  const cardTitleRef = useRef<HTMLDivElement>(null)
  const cardKindRef = useRef<HTMLSpanElement>(null)
  const cardCaretRef = useRef<HTMLDivElement>(null)
  const fpsRef = useRef<HTMLDivElement>(null)

  const t = useSiteTexts()
  const kindLabels: Record<MosaicKind, string> = {
    live: t('gallery-mosaic-kind-live'),
    video: t('gallery-mosaic-kind-video'),
    photo: t('gallery-mosaic-kind-photo'),
  }
  const callbacks = useRef({ onHandle, onPhase, onProgress, onEngage, onView, onNavigate, kindLabels })
  useEffect(() => {
    callbacks.current = { onHandle, onPhase, onProgress, onEngage, onView, onNavigate, kindLabels }
  })

  useEffect(() => {
    const stage = stageRef.current
    const canvas = canvasRef.current
    const card = cardRef.current
    const cardBox = cardBoxRef.current
    const cardPh = cardPhRef.current
    const cardImg = cardImgRef.current
    const cardDate = cardDateRef.current
    const cardTitle = cardTitleRef.current
    const cardKind = cardKindRef.current
    const cardCaret = cardCaretRef.current
    if (!stage || !canvas || !card || !cardBox || !cardPh || !cardImg || !cardDate || !cardTitle || !cardKind || !cardCaret) return
    const handle = createMosaic({
      dom: { stage, canvas, card, cardBox, cardPh, cardImg, cardDate, cardTitle, cardKind, cardCaret, fps: fpsRef.current },
      data,
      base: MOSAIC_BASE,
      query: query ?? EMPTY_QUERY,
      cardTop,
      scene,
      shadowRgb: rgbOf(palette.base).map((v) => v * 0.3) as [number, number, number],
      kindLabel: (kind) => callbacks.current.kindLabels[kind],
      navigate: (href) => callbacks.current.onNavigate(href),
      onPhase: (phase) => callbacks.current.onPhase?.(phase),
      onProgress: (fraction) => callbacks.current.onProgress?.(fraction),
      onEngage: (active) => callbacks.current.onEngage?.(active),
      onView: (view) => callbacks.current.onView?.(view),
    })
    callbacks.current.onHandle?.(handle)
    return () => {
      handle.destroy()
      callbacks.current.onHandle?.(null)
    }
    // cardTop、scene 只在建引擎时读一次，变了也不必重建
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, query])

  return (
    <>
      <div ref={stageRef} className={`relative ${className}`}>
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full select-none [-webkit-touch-callout:none]" role="img" aria-label={label} />
      </div>

      {/* 位置由引擎用 transform 写（left/top 固定为 0）。宽度也由引擎按舞台写：
          手机上 min(360px, 两条安全线之间)，桌面按内容定宽、最宽不超过舞台。
          底色不透明，好让尖角和卡片接成一体。 */}
      <div
        ref={cardRef}
        data-show="false"
        data-side="above"
        style={{ display: 'none' }}
        className="group/card pointer-events-none fixed left-0 top-0 z-50 w-max gap-3 rounded-xl border border-line bg-surface p-3 opacity-0 shadow-hard data-[show=true]:opacity-100"
      >
        {/* 框的宽高由引擎按图片比例写入；占位方块与图片都按「盖满」裁切，不会被拉伸 */}
        <div ref={cardBoxRef} className="relative shrink-0 overflow-hidden rounded-lg bg-raised">
          <div ref={cardPhRef} className="absolute bg-no-repeat" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={cardImgRef}
            alt=""
            decoding="async"
            data-loaded="false"
            className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-150 data-[loaded=true]:opacity-100"
          />
        </div>
        <div className="flex w-44 min-w-0 flex-col justify-between gap-2 group-data-[touch=true]/card:w-auto group-data-[touch=true]/card:flex-1">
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
        {/* 小尖角：卡片在格子上方时在下沿、朝下；在下方时在上沿、朝上。水平位置由引擎对准格子中心。 */}
        <div
          ref={cardCaretRef}
          aria-hidden="true"
          className="absolute h-3 w-3 rotate-45 border-line bg-surface group-data-[side=above]/card:-bottom-1.5 group-data-[side=above]/card:border-b group-data-[side=above]/card:border-r group-data-[side=below]/card:-top-1.5 group-data-[side=below]/card:border-l group-data-[side=below]/card:border-t"
        />
      </div>

      <div
        ref={fpsRef}
        style={{ display: 'none' }}
        className="fixed bottom-4 left-4 z-50 rounded-control border border-line/80 bg-surface px-3 py-1 font-mono text-meta text-muted"
      />
    </>
  )
}
