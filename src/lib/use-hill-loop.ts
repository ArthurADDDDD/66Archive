'use client'

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { BLAST, BLAST_ORDER, LAST, poked, ROUND, type Blast } from './hill-sun'
import { playWalkSound } from './walk-sound'

/**
 * 66 秒一轮的那只表：走到零太阳就炸，黑一下，睁开眼又是第一秒。
 * 看着照片、翻着手册、切到别的标签页、滚下去看网页的时候，表都停着。
 */
export function useHillLoop(root: RefObject<HTMLElement | null>, { onLast, onDark }: { /** 只剩十秒 */ onLast: () => void; /** 全黑了：趁看不见，把这一幕摆回开头 */ onDark: () => void }) {
  const [left, setLeft] = useState(ROUND)
  const [blast, setBlast] = useState<Blast | null>(null)
  /** 正看着照片：表停着，要说一声 */
  const [held, setHeld] = useState(false)
  /** 第几轮 */
  const [round, setRound] = useState(0)
  const rest = useRef<number>(ROUND)
  const calls = useRef({ onLast, onDark })
  useEffect(() => { calls.current = { onLast, onDark } })

  useEffect(() => {
    const hill = root.current
    if (!hill || blast) return
    let shown = true
    const watch = new IntersectionObserver(([entry]) => { shown = entry.intersectionRatio >= 0.5 }, { threshold: [0, 0.5, 1] })
    watch.observe(hill)
    let before = performance.now()
    let told = Math.ceil(rest.current)
    let looked = false
    const timer = window.setInterval(() => {
      const now = performance.now()
      // 标签页被冻住以后头一下会隔很久，不能一下子全算进去
      const spent = Math.min(0.5, (now - before) / 1000)
      before = now
      const photo = hill.querySelector('.hill__sky [data-show="true"]') !== null
      setHeld(photo)
      if (document.hidden || !shown || photo || hill.querySelector('dialog[open]')) return
      rest.current = Math.max(0, rest.current - spent)
      if (rest.current <= LAST && !looked) { looked = true; calls.current.onLast() }
      const seconds = Math.ceil(rest.current)
      if (seconds !== told) {
        told = seconds
        setLeft(seconds)
        if (seconds > 0 && seconds <= LAST) playWalkSound('tick')
      }
      if (rest.current <= 0) { playWalkSound('nova'); setBlast('shrink') }
    }, 100)
    return () => { watch.disconnect(); window.clearInterval(timer) }
  }, [blast, root])

  useEffect(() => {
    if (!blast) return
    const next = BLAST_ORDER[BLAST_ORDER.indexOf(blast) + 1] ?? null
    const timer = window.setTimeout(() => {
      setBlast(next)
      if (next !== 'dark') return
      rest.current = ROUND
      setLeft(ROUND)
      setRound((n) => n + 1)
      calls.current.onDark()
    }, BLAST[blast])
    return () => window.clearTimeout(timer)
  }, [blast])

  /** 戳太阳：时间快进一截 */
  const poke = useCallback(() => { rest.current = poked(rest.current) }, [])
  return { left, blast, held, round, poke }
}
