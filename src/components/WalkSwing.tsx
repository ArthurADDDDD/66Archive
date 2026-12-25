'use client'

import { memo } from 'react'
import { SWING_IDLE } from '@/lib/walk-isle'
import { feetOf, flingOf, HIGH, paintSwing, pump, reachOf, seated, sway, SWING_H, SWING_SINK, SWING_W, type Swing } from '@/lib/walk-swing'
import { playWalkSound } from '@/lib/walk-sound'
import { PixelArt } from './PixelArt'

/** 路上那把没人坐的椅子；走到跟前告诉她能坐 */
export const WalkSwingSet = memo(function WalkSwingSet({ left, bottom, hint }: { left: string; bottom: string; hint: string | null }) {
  return (
    <span data-swing-set aria-hidden className="walk__thing walk__prop px-pick" style={{ left, bottom }}>
      <PixelArt art={SWING_IDLE} className="walk__swing-idle" />
      {hint && <span className="walk__tap"><b>{hint}</b><kbd>E</kbd></span>}
    </span>
  )
})

/** 她坐着的那把：和她在同一层，画在她身后，跟着她走才不会抖 */
export const WalkSwingSeat = () => <canvas data-swing-seat width={SWING_W} height={SWING_H} className="walk__swing" />

export type SwingRide = {
  on: () => boolean
  /** 坐上去。`floor` 是脚下的地离路面几格 */
  sit: (unit: number, floor: number) => void
  fit: (unit: number) => void
  pump: (way: -1 | 1) => void
  /** 荡得正高：手举起来 */
  high: () => boolean
  /** 下来。返回这一刻人在哪、往 `way` 飞多快；`way` 是 0 就是好好下来 */
  leave: (way: -1 | 0 | 1) => { dx: number; up: number; vy: number; boost: number }
  stop: () => void
}

/** 坐秋千这一段怎么动，都是直接改节点。`onFrame`：她每动一下叫一次，头盔的光圈好跟着；`onChange`：没坐着、坐着、荡得够高可以飞了 */
export function swingOf(root: HTMLElement, still: boolean, onChange: (now: 'low' | 'high' | null) => void, onPose: () => void, onFrame: () => void): SwingRide {
  const you = root.querySelector<HTMLElement>('.walk__person--you')
  const canvas = you?.querySelector<HTMLCanvasElement>('[data-swing-seat]')
  const pen = canvas?.getContext('2d') ?? null
  let swing: Swing | null = null
  let [size, ground, frame, before] = [4, 0, 0, 0]
  let raised = false
  const show = () => {
    const [body, figure] = [you?.querySelector<HTMLElement>('.walk__body'), you?.querySelector<HTMLElement>('.walk__figure')]
    if (!swing || !body || !figure) return
    const { dx, up } = feetOf(swing)
    body.style.transform = `translate(${Math.round(dx) * size}px, ${-Math.round(ground + up) * size}px)`
    // 人跟着椅子歪，一次歪十五度
    figure.style.transform = `rotate(${Math.round((-swing.a * 180) / Math.PI / 15) * 15}deg)`
    if (pen) paintSwing(pen, swing)
    onFrame()
    const now = Math.abs(swing.a) > HIGH * 0.8
    if (now !== raised) { raised = now; onPose() }
  }
  const tick = (now: number) => {
    if (!swing) return
    const side = Math.sign(swing.a)
    sway(swing, (now - before) / 1000)
    before = now
    // 荡过最底下的时候吱呀一声
    if (side !== Math.sign(swing.a) && Math.abs(swing.v) > 1.6) playWalkSound('pop')
    show()
    onChange(reachOf(swing) > HIGH ? 'high' : 'low')
    frame = requestAnimationFrame(tick)
  }
  const stop = () => { cancelAnimationFrame(frame); frame = 0 }
  return {
    on: () => swing !== null,
    sit: (unit, floor) => {
      swing = seated()
      size = unit
      ground = floor
      raised = false
      if (canvas) canvas.style.bottom = `calc(var(--u) * ${floor + 1 - SWING_SINK})`
      root.dataset.swinging = ''
      show()
      onChange('low')
      before = performance.now()
      if (!still) frame = requestAnimationFrame(tick)
    },
    fit: (unit) => { size = unit; show() },
    pump: (way) => { if (!swing || still) return; pump(swing, way); playWalkSound('slime') },
    high: () => raised,
    leave: (way) => {
      const last = swing ?? seated()
      stop()
      swing = null
      raised = false
      delete root.dataset.swinging
      const figure = you?.querySelector<HTMLElement>('.walk__figure')
      if (figure) figure.style.transform = ''
      onChange(null)
      return way === 0 || still ? { ...feetOf(last), vy: 0, boost: 1 } : flingOf(last, way)
    },
    stop,
  }
}
