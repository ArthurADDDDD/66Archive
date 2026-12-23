'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { streamerName } from '@/config/site'
import { loadMosaicData, openMosaicLink, supportsMosaic, type MosaicData, type MosaicLayout } from './mosaic/data'
import { mosaicUsesMobileLayout } from './mosaic/engine'
import { MosaicView } from './mosaic/MosaicView'

/** 只留一行字里最后两个字形，也就是「66」：照片、先后顺序都照旧 */
function sixes(name: MosaicLayout): MosaicLayout {
  const used = new Set<number>()
  for (let i = 0; i < name.cells.length; i += 3) used.add(name.cells[i])
  const starts = [...used].filter((x) => !used.has(x - 1)).sort((a, b) => a - b)
  const from = starts.at(-2) ?? 0
  const cells: number[] = []
  const days: number[] = []
  for (let i = 0; i < name.cells.length; i += 3) {
    if (name.cells[i] < from) continue
    cells.push(name.cells[i] - from, name.cells[i + 1], name.cells[i + 2])
    days.push(name.days[i / 3])
  }
  return { cols: name.cols - from, rows: name.rows, count: days.length, cells, days }
}

/** 四周留几格空：字不贴边，边上的照片放大时也有地方展开 */
function roomy(layout: MosaicLayout, share: number): MosaicLayout {
  const x = Math.round(layout.cols * share)
  const y = Math.round(layout.rows * share * 0.5)
  return {
    ...layout,
    cols: layout.cols + x * 2,
    rows: layout.rows + y * 2,
    cells: layout.cells.map((v, i) => (i % 3 === 0 ? v + x : i % 3 === 1 ? v + y : v)),
  }
}

/**
 * 出口夜空里的照片墙：和画廊「拼图」是同一套引擎，指针或手指划过会放大、浮出那一天的卡片，点一下打开。
 * 电脑拼「女流66」，手机拼「66」。画不了就直接写出名字。
 */
export function WalkPhotoWall() {
  const router = useRouter()
  const [data, setData] = useState<MosaicData | null>(null)
  const [failed, setFailed] = useState(false)
  // 画廊里慢慢贴满要十几秒，这里是走到头的一下惊喜，贴快一点；手机本来就快
  const query = useMemo(() => new URLSearchParams(mosaicUsesMobileLayout(new URLSearchParams()) ? '' : 'dur=6'), [])
  useEffect(() => {
    const stop = new AbortController()
    void (supportsMosaic() ? loadMosaicData(stop.signal) : Promise.resolve(null)).then((loaded) => {
      if (stop.signal.aborted) return
      if (loaded) setData({ ...loaded, layouts: { desktop: roomy(loaded.layouts.desktop, 0.16), mobile: roomy(sixes(loaded.layouts.desktop), 0.05) } })
      else setFailed(true)
    })
    return () => stop.abort()
  }, [])
  const open = useCallback((href: string) => openMosaicLink(href, (to) => router.push(to)), [router])
  if (failed) return <p className="hill__name font-sign">{streamerName}</p>
  return data && <MosaicView data={data} query={query} label={streamerName} className="h-full w-full" cardTop={8} onPhase={(phase) => { if (phase === 'failed') setFailed(true) }} onNavigate={open} />
}
