'use client'

import { useCallback, useEffect, useRef, type PointerEvent, type TouchEvent } from 'react'
import { useSiteTexts } from './LiveContentProvider'

type Side = -1 | 1

/**
 * 手指用的 ◀ ▶：按着走，松手停。两个键当成一整块来认，拇指不用抬起来，滑到另一边就掉头。
 * 键盘和读屏按到它们时（`detail` 是 0）还是一站一站走。
 */
export function WalkPad({ idle, onSteer, onStep }: {
  /** 有东西盖在上面了：手指还按着也不算 */
  idle: boolean
  onSteer: (direction: -1 | 0 | 1) => void
  onStep: (direction: Side) => void
}) {
  const t = useSiteTexts()
  const padRef = useRef<HTMLDivElement>(null)
  const fingersRef = useRef(new Map<number, Side>())

  const steer = useCallback(() => {
    // 两只手指都按着时，听后按下去的
    const side = [...fingersRef.current.values()].at(-1) ?? 0
    if (padRef.current) padRef.current.dataset.side = String(side)
    onSteer(side)
  }, [onSteer])

  useEffect(() => {
    const drop = () => { if (fingersRef.current.size === 0) return; fingersRef.current.clear(); steer() }
    if (idle) drop()
    // 来电话、切到别的 App：收不到松手，自己停下
    const hide = () => { if (document.hidden) drop() }
    window.addEventListener('blur', drop)
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.removeEventListener('blur', drop)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [idle, steer])

  const sideOf = (event: PointerEvent<HTMLDivElement>): Side => {
    const box = event.currentTarget.getBoundingClientRect()
    return event.clientX < box.left + box.width / 2 ? -1 : 1
  }
  const press = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    fingersRef.current.set(event.pointerId, sideOf(event))
    steer()
  }
  const slide = (event: PointerEvent<HTMLDivElement>) => {
    const side = sideOf(event)
    if (!fingersRef.current.has(event.pointerId) || fingersRef.current.get(event.pointerId) === side) return
    fingersRef.current.set(event.pointerId, side)
    steer()
  }
  const release = (event: PointerEvent<HTMLDivElement>) => { if (fingersRef.current.delete(event.pointerId)) steer() }

  return (
    <div
      ref={padRef}
      className="walk-pad"
      onPointerDown={press}
      onPointerMove={slide}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(event) => event.preventDefault()}
    >
      <button type="button" className="px-btn px-btn--quiet" aria-label={t('home-walk-prev')} data-act="left" onClick={(event) => { if (event.detail === 0) onStep(-1) }}>◀</button>
      <button type="button" className="px-btn px-btn--quiet" aria-label={t('home-walk-next')} data-act="right" onClick={(event) => { if (event.detail === 0) onStep(1) }}>▶</button>
    </div>
  )
}

/**
 * 右手那个键：平时一按下去就跳；有人等着点一下、走到抽屉跟前时换成那件事，位置和大小不变。
 * 那两件要出声音，iPhone 只认手指抬起来的那一下；另一只手还按着 ▶ 时浏览器不发 click，所以听 touchend。
 */
export function WalkKey({ label, asked, onJump, onAnswer }: {
  label: string
  asked: boolean
  onJump: () => void
  onAnswer: () => void
}) {
  const askedRef = useRef(false)
  const end = (event: TouchEvent<HTMLButtonElement>) => {
    // 接下来那次 click 不要了，不然会跳两回
    event.preventDefault()
    if (askedRef.current && asked) onAnswer()
    askedRef.current = false
  }
  return (
    <button
      type="button"
      className="px-btn walk-key"
      data-act="act"
      onTouchStart={() => { askedRef.current = asked; if (!asked) onJump() }}
      onTouchEnd={end}
      onContextMenu={(event) => event.preventDefault()}
      onClick={(event) => { if (event.detail > 0) event.currentTarget.blur(); if (asked) onAnswer(); else onJump() }}
    >
      {label}
    </button>
  )
}
