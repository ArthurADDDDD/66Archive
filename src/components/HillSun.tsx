'use client'

import { useEffect, useLayoutEffect, useRef } from 'react'
import { BLAST, frontAt, LAST, paintNova, paintSun, reachesAt, SUN_BOX, type Blast } from '@/lib/hill-sun'
import { hasTranslate } from '@/lib/old-browser'
import { playWalkSound } from '@/lib/walk-sound'
import { useSiteTexts } from './LiveContentProvider'

const quiet = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
/** 一秒画几帧：像素画，太顺了反而不像 */
const FPS = 16

/** 太阳本身，画在照片后面 */
export function SunDisc({ left, blast }: { left: number; blast: Blast | null }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const now = useRef(left)
  useEffect(() => { now.current = left }, [left])
  const gone = blast === 'burst' || blast === 'dark'
  useEffect(() => {
    const pen = ref.current?.getContext('2d')
    if (!pen || gone) return
    const image = pen.createImageData(SUN_BOX, SUN_BOX)
    const still = quiet()
    const from = performance.now()
    let shown = now.current
    let [frame, last] = [0, -Infinity]
    const draw = (at: number) => {
      frame = requestAnimationFrame(draw)
      if (at - last < 1000 / FPS) return
      // 整秒整秒地跳，太阳就一顿一顿地胀；这里慢慢跟上
      shown += (now.current - shown) * (still ? 1 : 0.12)
      last = at
      paintSun(image.data, { t: at / 1000, left: shown, fall: blast === 'shrink' && !still ? Math.min(1, (at - from) / BLAST.shrink) : 0, still })
      pen.putImageData(image, 0, 0)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [blast, gone])
  return <canvas ref={ref} aria-hidden width={SUN_BOX} height={SUN_BOX} className="hill__sun" style={{ visibility: gone ? 'hidden' : undefined }} />
}

/** 倒计时：只有数字。上头盖着一块看不见的按钮，戳太阳时间就快进一截 */
export function SunCount({ left, blast, held, onPoke }: { left: number; blast: Blast | null; held: boolean; onPoke: () => void }) {
  const t = useSiteTexts()
  return (
    <>
      <button type="button" tabIndex={-1} aria-hidden className="hill__star" onClick={() => { playWalkSound('slime'); onPoke() }} />
      <p className="hill__count" role="timer" aria-label={`${t('home-hill-sun-left')} ${left}`} data-last={left <= LAST || undefined} data-held={held || undefined} hidden={blast !== null}>
        <span key={left <= LAST ? left : 'calm'} aria-hidden>{left}</span>
      </p>
    </>
  )
}

/** 会被炸飞的东西：山坡上的，和留在页面里以后露在外头的导航、小音箱、右边那排小杠 */
const LOOSE = [
  '.hill__thing', '.hill__tree', '.hill__moon', '.hill__balloon', '.hill__city', '.hill__foot .px-btn', '.hill__down', '.hill__book > button', '.hill__trophies > button',
].map((one) => `.hill ${one}`).concat('.home-head [data-live-status-slot]', '.home-head nav > *', '.home-head > :not(:first-child)', '.sound-dock', 'aside.fixed a', 'aside.fixed button').join(', ')

/** 塌下去的时候先往太阳那边吸一点；浪头推到跟前，就被顶着翻着跟头飞出画面 */
function fling(sun: readonly [number, number], blast: Blast): readonly Animation[] {
  const [wide, high] = [window.innerWidth, window.innerHeight]
  const full = Math.hypot(Math.max(sun[0], wide - sun[0]), Math.max(sun[1], high - sun[1]))
  return [...document.querySelectorAll<HTMLElement>(LOOSE)].flatMap((node, i) => {
    const box = node.getBoundingClientRect()
    if (!box.width || box.bottom < 0 || box.top > high || box.right < 0 || box.left > wide) return []
    const [dx, dy] = [box.left + box.width / 2 - sun[0], box.top + box.height / 2 - sun[1]]
    const far = Math.max(1, Math.hypot(dx, dy))
    const [ux, uy] = [dx / far, dy / far]
    const pull = Math.min(16, far * 0.05)
    const near = { translate: `${-ux * pull}px ${-uy * pull}px`, rotate: '0deg' }
    if (blast === 'shrink') return [node.animate([{ translate: '0px 0px' }, near], { duration: BLAST.shrink, easing: 'cubic-bezier(0.6, 0, 0.9, 0.6)', fill: 'forwards' })]
    const ahead = Math.max(box.width, box.height) / 2 + 8
    const start = Math.min(0.94, reachesAt(full, far - ahead))
    const [side, spin] = [((i * 37) % 11 - 5) * 14, (i % 2 ? 1 : -1) * (160 + ((i * 53) % 7) * 70)]
    const path = Array.from({ length: 13 }, (_, n) => {
      const k = n / 12
      const gone = Math.max(0, frontAt(full, start + (1 - start) * k) + ahead - far)
      return n === 0 ? near : { translate: `${ux * gone - uy * side * k}px ${uy * gone + ux * side * k}px`, rotate: `${spin * k}deg` }
    })
    return [node.animate(path, { delay: start * BLAST.burst, duration: (1 - start) * BLAST.burst, fill: 'both' })]
  })
}

/** 炸开那一下：冲击波盖住整个屏幕，连导航、按钮、小音箱一起；全黑和睁眼在样式里 */
export function SunNova({ blast }: { blast: Blast }) {
  const box = useRef<HTMLDivElement>(null)
  const ref = useRef<HTMLCanvasElement>(null)
  // 弹到最上面一层，才盖得住导航和 dialog 外头的东西；旧内核没有 popover，就只盖住山坡这一块
  useLayoutEffect(() => { try { box.current?.showPopover?.() } catch { /* 盖不到最上面也照样演 */ } }, [])
  useEffect(() => {
    const canvas = ref.current
    const hill = canvas?.closest<HTMLElement>('.hill')
    const star = hill?.querySelector('.hill__star')?.getBoundingClientRect()
    if ((blast !== 'shrink' && blast !== 'burst') || !canvas || !hill || !star || quiet()) return
    const sun = [star.left + star.width / 2, star.top + star.height / 2] as const
    const root = document.documentElement
    root.dataset.nova = ''
    const flying = hasTranslate() ? fling(sun, blast) : []
    let frame = 0
    const pen = canvas.getContext('2d')
    if (blast === 'burst' && pen) {
      const unit = parseFloat(getComputedStyle(hill).getPropertyValue('--u')) || 4
      const area = canvas.getBoundingClientRect()
      canvas.width = Math.ceil(area.width / unit)
      canvas.height = Math.ceil(area.height / unit)
      const image = pen.createImageData(canvas.width, canvas.height)
      const from = performance.now()
      let last = -Infinity
      const draw = (at: number) => {
        const k = Math.min(1, (at - from) / BLAST.burst)
        if (k < 1) frame = requestAnimationFrame(draw)
        if (at - last < 1000 / 24 && k < 1) return
        last = at
        paintNova(image.data, canvas.width, canvas.height, (sun[0] - area.left) / unit, (sun[1] - area.top) / unit, Math.max(0, k))
        pen.putImageData(image, 0, 0)
      }
      frame = requestAnimationFrame(draw)
    }
    return () => {
      cancelAnimationFrame(frame)
      // 这时候已经全黑了，东西悄悄回到原位
      flying.forEach((one) => one.cancel())
      delete root.dataset.nova
    }
  }, [blast])
  return <div ref={box} popover="manual" aria-hidden className="hill__nova" data-blast={blast}><canvas ref={ref} /></div>
}
