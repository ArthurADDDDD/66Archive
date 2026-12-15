'use client'

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import dynamic from 'next/dynamic'
import { SiteText } from '@/components/SiteText'
import { loadMosaicData, supportsWebGL2, type MosaicData } from './data'

/**
 * 首页开屏的开关：决定这次要不要播，以及给设了「下次自动跳过」的人一个找回来的按钮。
 *
 * - 每个浏览器会话第一次进首页播一次（sessionStorage 记）；设了自动跳过（localStorage）就不自动播。
 * - 静态 HTML 里没有覆盖层：水合后才判断，不影响首屏 LCP 与搜索引擎。
 * - 没有 WebGL2、或 data.json 取不到（构建时素材不足就不会生成）时什么都不显示。
 * - 覆盖层和 WebGL 引擎按需加载，不进首页的首屏包。
 */
const MosaicSplashOverlay = dynamic(() => import('./MosaicSplashOverlay').then((mod) => mod.MosaicSplashOverlay), {
  ssr: false,
})

const AUTO_SKIP_KEY = 'mosaic-splash:auto-skip'
const SEEN_KEY = 'mosaic-splash:seen'
const AUTO_SKIP_EVENT = 'mosaic-splash:auto-skip'

function readAutoSkip(): boolean {
  try {
    return localStorage.getItem(AUTO_SKIP_KEY) === '1'
  } catch {
    return false
  }
}

function writeAutoSkip(on: boolean) {
  try {
    if (on) localStorage.setItem(AUTO_SKIP_KEY, '1')
    else localStorage.removeItem(AUTO_SKIP_KEY)
  } catch {
    // 隐私模式等写不进去：本次照常，下次仍会播
  }
  window.dispatchEvent(new Event(AUTO_SKIP_EVENT))
}

function subscribeAutoSkip(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === AUTO_SKIP_KEY) onChange()
  }
  window.addEventListener('storage', onStorage)
  window.addEventListener(AUTO_SKIP_EVENT, onChange)
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(AUTO_SKIP_EVENT, onChange)
  }
}

/** className 只加在「重看开屏」按钮上；定位请包一层，别给按钮加 absolute 或 translate（ui-press 的悬停位移会盖掉 translate）。 */
export function MosaicSplash({ className = '' }: { className?: string }) {
  // 服务端与水合那一刻是 null：按钮不出现，水合后再按本机设置决定
  const autoSkip = useSyncExternalStore(subscribeAutoSkip, readAutoSkip, () => null)
  const [data, setData] = useState<MosaicData | null>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (readAutoSkip()) return
    try {
      if (sessionStorage.getItem(SEEN_KEY) === '1') return
    } catch {
      return
    }
    if (!supportsWebGL2()) return
    const ac = new AbortController()
    loadMosaicData(ac.signal).then((loaded) => {
      if (!loaded || ac.signal.aborted) return
      try {
        sessionStorage.setItem(SEEN_KEY, '1')
      } catch {
        // 记不住也无妨：最多这个会话里再播一次
      }
      setData(loaded)
      setOpen(true)
    })
    return () => ac.abort()
  }, [])

  const replay = useCallback(async () => {
    if (!supportsWebGL2()) return
    const loaded = data ?? (await loadMosaicData())
    if (!loaded) return
    setData(loaded)
    setOpen(true)
  }, [data])

  const close = useCallback(() => setOpen(false), [])

  return (
    <>
      {/* 开屏期间按钮也留着（被覆盖层盖住）：关掉后焦点能回到它身上 */}
      {autoSkip && (
        <button
          type="button"
          onClick={() => void replay()}
          className={`ui-press tap-area-tight relative inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-line/80 bg-surface/90 px-3 py-1.5 text-meta text-muted shadow-[0_12px_32px_rgba(0,0,0,0.35)] backdrop-blur transition-colors hover:border-live/60 hover:text-live ${className}`}
        >
          <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5Z" />
          </svg>
          <SiteText id="home-splash-replay" />
        </button>
      )}
      {open && data && (
        <MosaicSplashOverlay data={data} autoSkip={autoSkip === true} onAutoSkipChange={writeAutoSkip} onClose={close} />
      )}
    </>
  )
}
