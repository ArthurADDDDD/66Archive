'use client'

import { useMemo, useRef, type TouchEvent } from 'react'

/**
 * 看大图时单指左右滑翻页。两指缩放、已经放大着拖动、上下滑都不算。
 * 返回值直接铺到大图那一层上；`onStep(1)` 是下一张。
 */
export function useSwipe(onStep: (delta: number) => void) {
  const start = useRef<{ x: number; y: number } | null>(null)
  return useMemo(() => ({
    onTouchStart: (event: TouchEvent) => {
      const touch = event.touches[0]
      const zoomed = (window.visualViewport?.scale ?? 1) > 1.05
      start.current = event.touches.length === 1 && !zoomed ? { x: touch.clientX, y: touch.clientY } : null
    },
    onTouchCancel: () => { start.current = null },
    onTouchEnd: (event: TouchEvent) => {
      const from = start.current
      start.current = null
      if (!from) return
      const touch = event.changedTouches[0]
      const dx = touch.clientX - from.x
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(touch.clientY - from.y)) onStep(dx < 0 ? 1 : -1)
    },
  }), [onStep])
}
