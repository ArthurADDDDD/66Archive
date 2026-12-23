'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { drawSprite, type SpriteFrame, type SpriteName } from './pixel-art'
import { playWalkSound } from './walk-sound'

/**
 * 最后一幕里自己会发生的几件小事：
 * - 天上隔一会儿掉一颗鱼丸，小涡跑过去叼回来（鱼丸是斗鱼送的礼物；小涡是她家的猫）
 * - 朵朵一指小涡，小涡「喵」，她跟着「喵～」，朵朵乐得蹦一下（BV12Z6cBwETG 2026-01 前后直播里的一幕，画的，不放原话）
 * - 待久了，她说一句「睡觉之前记得刷牙。」，整场只说一次
 *
 * 只在这一幕看得见的时候走表；系统设了减少动画就不掉鱼丸，也不蹦。
 */
export type HillLine = { who: SpriteName; id: string }

/** 秒：第一颗鱼丸、隔多久一颗；第一次喵、隔多久一次；什么时候提醒刷牙 */
const BALL = { first: 5, every: 15 } as const
const MEOW = { first: 11, every: 47 } as const
const BRUSH = 38
/** 鱼丸落在离正中几格，轮着来；都在一家人前面的草地上 */
export const BALL_SPOTS = [46, -62] as const
/** 小涡站的地方，和它跑到前面那排要往下几格 */
export const CAT_HOME = -11
const CAT_LANE = 6
const CAT_SPEED = 46

const quiet = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const shift = (x: number, y: number) => `translate(calc(var(--u) * ${x}), calc(var(--u) * ${y}))`

export function useHillPlay(outline: string) {
  const root = useRef<HTMLDivElement>(null)
  const [line, setLine] = useState<HillLine | null>(null)
  const [heart, setHeart] = useState(0)
  /** 正在演哪一出：同一时间只演一出 */
  const busy = useRef(false)
  const timers = useRef<number[]>([])
  const moves = useRef<Animation[]>([])
  const after = useCallback((ms: number, run: () => void) => { timers.current.push(window.setTimeout(run, ms)) }, [])
  const find = useCallback((query: string) => { const hill = root.current; return hill ? hill.querySelector<HTMLElement>(query) : null }, [])
  const node = useCallback((who: string) => find(`[data-who="${who}"]`), [find])
  const pose = useCallback((who: SpriteName, frame: SpriteFrame) => {
    const ctx = node(who)?.querySelector('canvas')?.getContext('2d')
    if (ctx) drawSprite(ctx, who, frame, outline)
  }, [node, outline])
  const jump = useCallback((who: SpriteName, cells = 9) => {
    const target = node(who)
    if (!target || quiet()) return
    moves.current.push(target.animate([{ transform: 'none', easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' }, { transform: shift(0, -cells), easing: 'cubic-bezier(0.6, 0, 0.8, 0.3)' }, { transform: 'none' }], { duration: 430 }))
  }, [node])

  const meow = useCallback(() => {
    if (busy.current) return false
    busy.current = true
    pose('duoduo', 'point')
    playWalkSound('land')
    after(620, () => { setLine({ who: 'xiaowo', id: 'home-hill-meow-cat' }); jump('xiaowo', 4); playWalkSound('meow') })
    after(1900, () => { setLine({ who: 'nvliu', id: 'home-hill-meow-her' }); pose('nvliu', 'right0'); playWalkSound('meowBack') })
    after(3000, () => { pose('duoduo', 'stand'); setHeart((n) => n + 1); jump('duoduo'); playWalkSound('jump') })
    after(3500, () => jump('duoduo'))
    after(4300, () => { setLine(null); pose('nvliu', 'stand'); busy.current = false })
    return true
  }, [after, jump, pose])

  const fetchBall = useCallback((spot: number) => {
    const [ball, cat] = [find('[data-ball]'), node('xiaowo')]
    if (!ball || !cat || busy.current) return
    busy.current = true
    const side = spot > CAT_HOME ? 1 : -1
    ball.style.left = `calc(50% + var(--u) * ${spot})`
    ball.style.visibility = 'visible'
    ball.dataset.flying = ''
    const from = { x: side * 64, y: -92 }
    const fall = ball.animate([
      { transform: shift(from.x, from.y), easing: 'steps(26)', offset: 0 },
      { transform: shift(0, 0), easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)', offset: 0.56 },
      { transform: shift(-side * 5, -15), easing: 'cubic-bezier(0.6, 0, 0.8, 0.3)', offset: 0.7 },
      { transform: shift(-side * 9, 0), easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)', offset: 0.84 },
      { transform: shift(-side * 11, -5), easing: 'cubic-bezier(0.6, 0, 0.8, 0.3)', offset: 0.92 },
      { transform: shift(-side * 13, 0), offset: 1 },
    ], { duration: 1900, fill: 'forwards' })
    after(1060, () => { delete ball.dataset.flying; playWalkSound('land') })
    after(1500, () => playWalkSound('land'))
    // 小涡看见了：抬头，跑过去，叼起来，再跑回来
    const reach = spot - side * 13 - CAT_HOME - (side > 0 ? 10 : -2)
    const run = Math.round((Math.abs(reach) / CAT_SPEED) * 1000)
    const trot = (way: 'right' | 'left', ms: number) => { for (let at = 0; at < ms; at += 100) after(at, () => pose('xiaowo', `${way}${(at / 100) % 2 ? 1 : 2}` as SpriteFrame)) }
    const [there, back] = side > 0 ? ['right', 'left'] as const : ['left', 'right'] as const
    const away = shift(reach, CAT_LANE)
    after(1250, () => {
      cat.dataset.front = ''
      trot(there, run)
      moves.current.push(cat.animate([{ transform: 'none', easing: `steps(${Math.abs(reach)})` }, { transform: away }], { duration: run, fill: 'forwards' }))
    })
    const got = 1250 + run + 60
    after(got, () => { pose('xiaowo', `${there}0`); playWalkSound('talk') })
    after(got + 320, () => {
      // 叼着：鱼丸跟着它一起走
      fall.cancel()
      ball.style.visibility = 'hidden'
      cat.dataset.holding = back
      trot(back, run)
      moves.current.push(cat.animate([{ transform: away, easing: `steps(${Math.abs(reach)})` }, { transform: 'none' }], { duration: run, fill: 'forwards' }))
    })
    after(got + 320 + run + 40, () => {
      for (const move of cat.getAnimations()) move.cancel()
      delete cat.dataset.holding
      delete cat.dataset.front
      pose('xiaowo', 'stand')
      pose('nvliu', 'right0')
      jump('xiaowo', 5)
      playWalkSound('coin')
    })
    after(got + 1400 + run, () => { pose('nvliu', 'stand'); busy.current = false })
    moves.current.push(fall)
  }, [after, find, jump, node, pose])

  useEffect(() => {
    const element = root.current
    if (!element) return
    let shown = true
    const watch = new IntersectionObserver(([entry]) => { shown = entry.isIntersecting })
    watch.observe(element)
    let [seconds, ball, cat, brushed, drops] = [0, BALL.first as number, MEOW.first as number, false, 0]
    const tick = window.setInterval(() => {
      if (document.hidden || !shown) return
      seconds += 1
      if (busy.current) return
      if (!brushed && seconds >= BRUSH) {
        brushed = true
        busy.current = true
        setLine({ who: 'nvliu', id: 'home-hill-brush' })
        playWalkSound('talk')
        after(5200, () => { setLine(null); busy.current = false })
      } else if (seconds >= cat) {
        cat = seconds + MEOW.every
        meow()
      } else if (seconds >= ball && !quiet()) {
        ball = seconds + BALL.every
        fetchBall(BALL_SPOTS[drops++ % BALL_SPOTS.length])
      }
    }, 1000)
    const [waits, running] = [timers, moves]
    return () => {
      watch.disconnect()
      window.clearInterval(tick)
      waits.current.forEach((timer) => window.clearTimeout(timer))
      running.current.forEach((move) => move.cancel())
      waits.current = []
      running.current = []
      busy.current = false
    }
  }, [after, fetchBall, meow])

  return { root, line, heart, meow }
}
