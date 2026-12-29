import { useEffect, useRef, type RefObject } from 'react'
import { foundEggs } from './egg-book'
import { getLiveStage } from './live-stage'
import { trackWalkPlay } from './site-analytics'
import { createWalkClock, playId, type WalkClock } from './walk-clock'

/** 首页小游戏的秒表（见 walk-clock）。`busy`：正在时光机里、在最后一幕，盖住了整个窗口 */
export function useWalkClock(root: RefObject<HTMLElement | null>, busy: RefObject<boolean>): RefObject<WalkClock | null> {
  const clock = useRef<WalkClock | null>(null)
  useEffect(() => {
    // 后台摆着场改字：不是在玩，不计时、不上报、不算一遍
    if (getLiveStage()) return
    const none = { getItem: () => null, setItem: () => {} }
    // 有的浏览器设置下，连碰一下 storage 都会抛
    const box = (name: 'sessionStorage' | 'localStorage') => { try { return window[name] } catch { return none } }
    const mine = createWalkClock({ tab: box('sessionStorage'), disk: box('localStorage'), now: () => performance.now(), makeId: playId, eggs: () => foundEggs().length, send: trackWalkPlay })
    clock.current = mine
    const watching = () => !document.hidden && (busy.current || (root.current?.getBoundingClientRect().bottom ?? 0) > window.innerHeight * 0.45)
    const stir = () => mine.stir()
    const hide = () => { if (document.hidden) mine.report() }
    const timer = window.setInterval(() => mine.tick(watching()), 1000)
    const moves = ['keydown', 'pointerdown', 'touchmove'] as const
    for (const name of moves) window.addEventListener(name, stir, { passive: true })
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', mine.report)
    return () => {
      window.clearInterval(timer)
      for (const name of moves) window.removeEventListener(name, stir)
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('pagehide', mine.report)
      mine.report()
      clock.current = null
    }
  }, [busy, root])
  return clock
}
