'use client'

import { useCallback, useRef, useState, useSyncExternalStore, type ComponentType } from 'react'
import { loadMosaicData, supportsWebGL2, type MosaicData } from './data'
import type { MosaicSplashOverlayProps } from './MosaicSplashOverlay'

/**
 * 开屏「在哪儿、什么时候播」这一层，故意做得很薄：挂载点只管在读者做了某个动作时调 play()，
 * 再把 element 渲染出来。现在挂在画廊「全直播合集」标签上（见 GalleryBoard）；以后要改挂到别处
 * （比如大事件 /chronicle/），在那一页调用 useMosaicSplash() 换个时机调 play() 即可，覆盖层本身不用动。
 *
 * - 设了「下次自动跳过」（localStorage）就不播；本会话播过一次（sessionStorage）也不再播。
 * - 静态 HTML 里没有覆盖层：只在读者点了之后才判断。
 * - 没有 WebGL2、或 data.json 取不到（构建时素材不足就不会生成）时什么都不做，页面照常切过去。
 * - 覆盖层、WebGL 引擎和 data.json 都按需加载：只在真要播时才 import / fetch，不进挂载页的首屏包。
 */

const AUTO_SKIP_KEY = 'mosaic-splash:auto-skip'
const SEEN_KEY = 'mosaic-splash:seen'
/** 播过至少一次（localStorage）：画廊「全直播合集」标签上的提示据此收起 */
const PLAYED_KEY = 'mosaic-splash:played'
const AUTO_SKIP_EVENT = 'mosaic-splash:auto-skip'
/** 点下去之后素材这么久还没到，读者多半已经在看页面了，不再突然盖上去 */
const GIVE_UP_MS = 4000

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

function seenThisSession(): boolean {
  try {
    return sessionStorage.getItem(SEEN_KEY) === '1'
  } catch {
    // 读不了会话存储：当作播过，免得每次切标签都弹
    return true
  }
}

function markPlayed() {
  try {
    sessionStorage.setItem(SEEN_KEY, '1')
    localStorage.setItem(PLAYED_KEY, '1')
  } catch {
    // 记不住也无妨：最多再播一次
  }
}

/**
 * 挂载页用来决定要不要给入口加提示：还没播过、也没设自动跳过、浏览器能播。
 * 会试建一个 WebGL2 上下文（随即释放），别在首屏渲染路径上同步调用。
 */
export function mosaicSplashInviting(): boolean {
  try {
    if (localStorage.getItem(PLAYED_KEY) === '1' || readAutoSkip()) return false
  } catch {
    return false
  }
  return supportsWebGL2()
}

type Ready = { Overlay: ComponentType<MosaicSplashOverlayProps>; data: MosaicData }

export function useMosaicSplash({ onNavigate, total }: { onNavigate?: (href: string) => boolean; total?: number } = {}) {
  // 服务端与水合那一刻是 null：依赖它的「重看」按钮不出现，水合后再按本机设置决定
  const autoSkip = useSyncExternalStore(subscribeAutoSkip, readAutoSkip, () => null)
  const [ready, setReady] = useState<Ready | null>(null)
  const [open, setOpen] = useState(false)
  const [played, setPlayed] = useState(false)
  const loading = useRef<Promise<Ready | null> | null>(null)

  /** 取覆盖层代码与 data.json（同时进行，只取一次；失败了下次再试） */
  const prepare = useCallback(() => {
    if (!loading.current) {
      loading.current = Promise.all([import('./MosaicSplashOverlay'), loadMosaicData()])
        .then(([mod, data]) => (data ? { Overlay: mod.MosaicSplashOverlay, data } : null))
        .catch(() => null)
        .then((result) => {
          if (!result) loading.current = null
          return result
        })
    }
    return loading.current
  }, [])

  /** 这次该不该播（不含 WebGL2 检查）；replay 是读者自己点「重看」，不看自动跳过与本会话记录 */
  const wouldPlay = useCallback((replay = false) => {
    if (replay) return true
    if (readAutoSkip()) return false
    return !seenThisSession()
  }, [])

  /** 读者按下入口时先开始取，省掉点击前后那一两百毫秒；不会播的情况什么都不取 */
  const prefetch = useCallback(() => {
    if (wouldPlay() && supportsWebGL2()) void prepare()
  }, [prepare, wouldPlay])

  /** 读者的一次主动操作（点了入口）；该不该播在这里判断 */
  const play = useCallback(
    ({ replay = false }: { replay?: boolean } = {}) => {
      if (!wouldPlay(replay) || !supportsWebGL2()) return
      const started = performance.now()
      void prepare().then((result) => {
        if (!result || (!replay && performance.now() - started > GIVE_UP_MS)) return
        markPlayed()
        setReady(result)
        setPlayed(true)
        setOpen(true)
      })
    },
    [prepare, wouldPlay],
  )

  const close = useCallback(() => setOpen(false), [])

  const Overlay = ready?.Overlay
  const element =
    open && ready && Overlay ? (
      <Overlay
        data={ready.data}
        autoSkip={autoSkip === true}
        onAutoSkipChange={writeAutoSkip}
        onClose={close}
        onNavigate={onNavigate}
        total={total}
      />
    ) : null

  return { autoSkip, open, played, play, prefetch, element }
}
