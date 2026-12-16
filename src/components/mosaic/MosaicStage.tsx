'use client'

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import { SiteText } from '@/components/SiteText'
import { readParams, type MosaicHandle, type MosaicPhase, type TunableKey } from './engine'
import { loadMosaicData, openMosaicLink, type MosaicData } from './data'
import { MosaicView } from './MosaicView'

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
 * /mosaic/ 页的舞台：取 data.json 后挂上 MosaicView，容器高度由这里给定，字形在里面 contain 居中。
 * 「直接拼完」跳到成品；地址栏加 tune=1 出现调参面板。画廊里的拼图模块见 GalleryMosaic。
 */
export function MosaicStage({ label }: { label: string }) {
  const router = useRouter()
  const [data, setData] = useState<MosaicData | null>(null)
  const [handle, setHandle] = useState<MosaicHandle | null>(null)
  const [phase, setPhase] = useState<MosaicPhase>('loading')
  const search = useSyncExternalStore(subscribeNone, readSearch, () => '')
  const query = useMemo(() => new URLSearchParams(search), [search])
  const tune = query.get('tune') === '1'

  useEffect(() => {
    const ac = new AbortController()
    loadMosaicData(ac.signal).then((d) => {
      if (d) setData(d)
      else setPhase('failed')
    })
    return () => ac.abort()
  }, [])

  return (
    <>
      <div className="relative mx-auto h-[calc(100svh-9.5rem)] min-h-[20rem] w-full">
        {data && (
          <MosaicView
            data={data}
            label={label}
            className="h-full w-full"
            query={query}
            onHandle={setHandle}
            onPhase={setPhase}
            onNavigate={(href) => openMosaicLink(href, (to) => router.push(to))}
          />
        )}
        {phase === 'playing' && (
          <button
            type="button"
            className="ui-press absolute bottom-0 right-0 rounded-full border border-line/80 bg-surface/90 px-4 py-2 text-meta text-muted shadow-[0_12px_32px_rgba(0,0,0,0.35)] backdrop-blur transition-colors hover:border-live/60 hover:text-live"
            onClick={() => handle?.skip()}
          >
            <SiteText id="gallery-mosaic-skip" />
          </button>
        )}
      </div>
      {tune && <TunePanel handle={handle} />}
    </>
  )
}
