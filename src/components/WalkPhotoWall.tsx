'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useRouter } from 'next/navigation'
import { streamerName } from '@/config/site'
import { paintName, type NamePainter } from '@/lib/hill-name-paint'
import { bricksOf, planName, tilesOf } from '@/lib/hill-word'
import { loadMosaicData, openMosaicLink, supportsMosaic, type MosaicData, type MosaicLayout } from './mosaic/data'
import { mosaicUsesMobileLayout, type MosaicHandle, type MosaicScene } from './mosaic/engine'
import { MosaicView } from './mosaic/MosaicView'

/** 四周留几格空：字不贴边，边上的照片放大时也有地方展开；右下角还有一道影子 */
const marginOf = ({ cols, rows }: Pick<MosaicLayout, 'cols' | 'rows'>, share: number) => ({ x: Math.round(cols * share), y: Math.max(1, Math.round(rows * share * 0.5)) })
type RoomyLayout = MosaicLayout & { margin: { x: number; y: number } }
function roomy(layout: MosaicLayout, share: number): RoomyLayout {
  const { x, y } = marginOf(layout, share)
  return {
    ...layout,
    margin: { x, y },
    cols: layout.cols + x * 2,
    rows: layout.rows + y * 2,
    cells: layout.cells.map((v, i) => (i % 3 === 0 ? v + x : i % 3 === 1 ? v + y : v)),
  }
}
const EMPTY = new URLSearchParams()
/** 手机上照片的卡片最高到这儿：再往上是站名和菜单按钮 */
const UNDER_HEADER = 72

/**
 * 出口夜空里她的名字：先由一群史莱姆垒出来，再翻成照片（先后见 lib/hill-word，画法见 lib/hill-name-paint）。
 * 照片和画廊「拼图」是同一套引擎、同一批素材：站上有新的，这里也跟着有；全部照片一次铺满，最左边是 2010 年，最右边是现在。
 * 指针或手指划过会放大、浮出那一天的卡片，点一下打开。
 * 电脑拼「女流66」，手机拼「66」。画不了就直接写出名字。
 */
export function WalkPhotoWall({ hillRef, slimesRef, seen, round, onBuilt }: {
  hillRef: RefObject<HTMLElement | null>
  /** 盖在整个山坡前面的那张画布 */
  slimesRef: RefObject<HTMLCanvasElement | null>
  /** 刷新回来的：已经看过一遍，头几秒不用再空着 */
  seen: boolean
  /** 第几轮：太阳炸过一次就加一，名字跟着从头垒 */
  round: number
  /** 名字拼好了（或者画不了、直接写出来了） */
  onBuilt: () => void
}) {
  const router = useRouter()
  const [data, setData] = useState<(MosaicData & { layouts: Record<'desktop' | 'mobile', RoomyLayout> }) | null>(null)
  const [failed, setFailed] = useState(false)
  const skyRef = useRef<HTMLDivElement>(null)
  const underRef = useRef<HTMLCanvasElement>(null)
  const painterRef = useRef<NamePainter | null>(null)
  const handleRef = useRef<MosaicHandle | null>(null)
  const doneRef = useRef(false)
  const shape = useMemo(() => (mosaicUsesMobileLayout(EMPTY) ? 'tall' : 'wide'), [])
  const room = shape === 'wide' ? 0.13 : 0.05
  const plan = useMemo(() => planName(shape, seen), [seen, shape])
  const layout = data?.layouts[shape === 'wide' ? 'desktop' : 'mobile']
  const scene = useMemo((): MosaicScene | undefined => {
    if (!layout?.cut) return
    const { cut, margin } = layout
    // 版式按切小的格子算，史莱姆那边按字上的大格子算
    const flipOf = new Map(plan.blocks.map((one) => [`${one.col},${one.row}`, one.flips]))
    const bricks = bricksOf(shape).map((one) => flipOf.get(`${one.col},${one.row}`) ?? 0)
    const flips = new Map(tilesOf(shape, cut).map(([col, row, brick]) => [row * 1000 + col, bricks[brick]]))
    return {
      at: (col, row) => flips.get((row - margin.y) * 1000 + col - margin.x) ?? 0,
      end: plan.end,
      frame: (t, view) => {
        const [hill, sky, under, slimes] = [hillRef.current, skyRef.current, underRef.current, slimesRef.current]
        if (!hill || !sky || !under || !slimes) return
        painterRef.current ??= paintName(plan, { x: margin.x / cut, y: margin.y / cut }, cut, { hill, sky, under, slimes, king: hill.querySelector<HTMLElement>('[data-king]') })
        painterRef.current.frame(t, { ...view, cell: Math.round(view.cell * cut * 1000) / 1000 })
      },
    }
  }, [hillRef, layout, plan, shape, slimesRef])

  useEffect(() => {
    const stop = new AbortController()
    void (supportsMosaic() ? loadMosaicData(stop.signal, 'sky.json') : Promise.resolve(null)).then((loaded) => {
      if (stop.signal.aborted) return
      if (!loaded?.layouts.desktop.cut || !loaded.layouts.mobile.cut) { setFailed(true); return }
      setData({ ...loaded, layouts: { desktop: roomy(loaded.layouts.desktop, room), mobile: roomy(loaded.layouts.mobile, room) } })
    })
    return () => stop.abort()
  }, [room])
  useEffect(() => {
    const sky = skyRef.current
    if (!sky) return
    // 尺寸一变，史莱姆王、天空的位置都要重新量；引擎自己会接着重画一帧
    const watch = new ResizeObserver(() => painterRef.current?.measure())
    watch.observe(sky)
    return () => { watch.disconnect(); painterRef.current = null }
  }, [plan])
  const built = useCallback(() => { doneRef.current = true; onBuilt() }, [onBuilt])
  useEffect(() => {
    if (!failed) return
    // 半路画不下去了：天上的史莱姆收掉，直接写出名字
    const slimes = slimesRef.current
    slimes?.getContext('2d')?.clearRect(0, 0, slimes.width, slimes.height)
    built()
  }, [built, failed, slimesRef])

  const shownRound = useRef(round)
  useEffect(() => {
    if (shownRound.current === round) return
    shownRound.current = round
    if (failed) { built(); return }
    doneRef.current = false
    // 画的那一份记着演到哪了，也换新的
    painterRef.current = null
    handleRef.current?.replay()
  }, [built, failed, round])

  const open = useCallback((href: string) => openMosaicLink(href, (to) => router.push(to)), [router])
  return (
    <div ref={skyRef} className="hill__sky" onClick={() => { if (!doneRef.current) handleRef.current?.skip() }}>
      {!failed && <canvas ref={underRef} aria-hidden className="hill__plate" />}
      {failed && <p className="hill__name font-sign">{streamerName}</p>}
      {data && !failed && <MosaicView data={data} query={EMPTY} label={streamerName} className="h-full w-full" cardTop={shape === 'wide' ? 8 : UNDER_HEADER} scene={scene} onHandle={(handle) => { handleRef.current = handle }} onPhase={(phase) => { if (phase === 'failed') setFailed(true); else if (phase === 'done') built() }} onNavigate={open} />}
    </div>
  )
}
