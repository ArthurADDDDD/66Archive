'use client'

import { markEgg } from './egg-book'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MUNCH, OFFER, PAT, SOLO, WAND, type Beat } from './hill-acts'
import { hasTranslate } from './old-browser'
import { drawSprite, type SpriteFrame, type SpriteName } from './pixel-art'
import type { Rect } from './walk-art'
import { playWalkSound } from './walk-sound'

/**
 * 最后一幕里自己会发生的事。平时每个人忙自己的（见 hill-acts），隔几秒凑到一起演一小段。
 * 开头史莱姆往天上拼名字的那十几秒（见 hill-word）谁也不主动开口，除了第 4 秒朵朵要「拿拿」；点他们照样有反应。
 * - 朵朵凑过来「妈妈，拿拿！」，她递一颗果子过去
 * - 炮炮看着一直跳的壮壮，来一句「我说实话真没办法」（他的口头禅，维护者点的）。这一幕都不配原声
 * - 天上掉一颗鱼丸，小涡跑过去叼回来（鱼丸是斗鱼送的礼物；小涡是她家的猫）
 * - 壮壮拿逗猫棒逗小涡；她走过去摸摸它
 * - 朵朵一指小涡，小涡「喵」，她跟着「喵～」，朵朵乐得蹦一下（BV12Z6cBwETG 2026-01 前后直播里的一幕，画的，不放原话）
 * - 待久了，她说一句「睡觉之前记得刷牙。」，整场只说一次
 * - 太阳快炸了（见 hill-sun），大家停下来一起看它；炸完从头来过，她说「太阳炸一次我活一次」（2022.04.06 玩《星际拓荒》时说的，BV1ra411i758）
 *
 * 只在这一幕看得见的时候演；系统设了减少动画就只换姿势、说话，不跑不蹦。
 */
export type HillLine = { who: SpriteName; id: string }
type Scene = 'gimme' | 'honest' | 'ball' | 'tease' | 'pat' | 'meow'

/** 秒：朵朵第一声「拿拿」、名字拼好以后歇多久才接着演、两段之间歇多久、什么时候提醒刷牙 */
const FIRST = 4
const SETTLE = 4
const REST = [5, 8] as const
const BRUSH = 40
/** 名字一直没拼好（图没下完、没开始放），也不能就这么晾着 */
const PATIENCE = 40
/** 朵朵的「拿拿」至少隔这么久才有下一回：太密了吵（维护者定的 20 秒） */
const HUSH = 20
const ORDER: readonly Scene[] = ['gimme', 'honest', 'ball', 'gimme', 'meow', 'tease', 'gimme', 'pat', 'honest', 'ball']
/** 鱼丸落在离正中几格，轮着来；都在一家人前面的草地上 */
export const BALL_SPOTS = [46, -62] as const
/** 小涡站的地方，和它跑到前面那排要往下几格 */
export const CAT_HOME = 1
const CAT_LANE = 6
/** 一秒走几格 */
const PACE: Partial<Record<SpriteName, number>> = { xiaowo: 46, duoduo: 20 }
/** 手上的东西画在一张比人大一圈的布上：往左、往上多出几格 */
export const HANDS = { left: 20, top: 14, w: 54, h: 34 } as const

const quiet = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
/** 走开几格。人还会自己蹦，那是 transform，所以走用单独的 translate；旧内核没有，换成外边距（这些东西都按左边、底边摆） */
const shift = (x: number, y: number) => (hasTranslate() ? { translate: `calc(var(--u) * ${x}) calc(var(--u) * ${y})` } : { marginLeft: `calc(var(--u) * ${x})`, marginBottom: `calc(var(--u) * ${-y})` })

export function useHillPlay(outline: string) {
  const root = useRef<HTMLDivElement>(null)
  const [line, setLine] = useState<HillLine | null>(null)
  /** 谁头上冒心：`n` 一变就再冒一次 */
  const [heart, setHeart] = useState<{ who: SpriteName; n: number }>({ who: 'duoduo', n: 0 })
  /** 正在演哪一出：同一时间只演一出 */
  const busy = useRef(false)
  /** 正演着的时候又点了谁：记着，这一段演完马上轮到 */
  const wish = useRef<(() => boolean) | null>(null)
  const timers = useRef(new Set<number>())
  /** 天上的名字拼好了没有 */
  const built = useRef(false)
  const onBuilt = useCallback(() => { built.current = true }, [])
  /** 到这一幕多少秒了；朵朵上一回什么时候要的（点出来的也算） */
  const clock = useRef(0)
  const asked = useRef(-1)
  /** 刷牙那句说过了没有：重来多少轮都只说一次 */
  const brushed = useRef(false)
  /** 太阳炸过几回；一变，这一幕从头演 */
  const [round, setRound] = useState(0)

  const stage = useMemo(() => {
    const after = (ms: number, run: () => void) => {
      const timer = window.setTimeout(() => { timers.current.delete(timer); run() }, ms)
      timers.current.add(timer)
    }
    const find = (query: string) => root.current?.querySelector<HTMLElement>(query) ?? null
    /** 这个人，和他头盔带的那几个圈 */
    const nodes = (who: SpriteName) => [...(root.current?.querySelectorAll<HTMLElement>(`[data-who="${who}"], [data-aura="${who}"]`) ?? [])]
    const pose = (who: SpriteName, frame: SpriteFrame) => {
      const ctx = find(`[data-who="${who}"] canvas[data-body]`)
      const pen = ctx instanceof HTMLCanvasElement ? ctx.getContext('2d') : null
      if (pen) drawSprite(pen, who, frame, outline)
    }
    const hands = (who: SpriteName, rects: readonly Rect[] = []) => {
      const sheet = find(`[data-who="${who}"] canvas[data-hands]`)
      const pen = sheet instanceof HTMLCanvasElement ? sheet.getContext('2d') : null
      if (!pen) return
      pen.clearRect(0, 0, HANDS.w, HANDS.h)
      for (const [x, y, w, h, color] of rects) { pen.fillStyle = color; pen.fillRect(x + HANDS.left, y + HANDS.top, w, h) }
    }
    const jump = (who: SpriteName, cells = 9) => {
      if (quiet()) return
      for (const node of nodes(who)) node.animate([
        { transform: 'none', easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' },
        { transform: `translateY(calc(var(--u) * ${-cells}))`, easing: 'cubic-bezier(0.6, 0, 0.8, 0.3)' },
        { transform: 'none' },
      ], { duration: 430 })
    }
    /** 各人离自己站的地方走开了几格 */
    const away: Partial<Record<SpriteName, readonly [number, number]>> = {}
    /** 走到离自己位置几格的地方，返回要走多少毫秒 */
    const walk = (who: SpriteName, x: number, y = 0): number => {
      const [fromX, fromY] = away[who] ?? [0, 0]
      away[who] = [x, y]
      const far = Math.abs(x - fromX)
      const ms = quiet() ? 0 : Math.round((far / (PACE[who] ?? 26)) * 1000)
      for (const node of nodes(who)) {
        Object.assign(node.style, shift(x, y))
        if (ms) node.animate([{ ...shift(fromX, fromY), easing: `steps(${Math.max(1, far)})` }, shift(x, y)], { duration: ms })
      }
      const way = x > fromX ? 'right' : 'left'
      for (let at = 0; at < ms; at += 110) after(at, () => pose(who, `${way}${(at / 110) % 2 ? 1 : 2}` as SpriteFrame))
      after(ms, () => pose(who, ms ? `${way}0` as SpriteFrame : 'stand'))
      return ms
    }

    /** 石头从壮壮身上掉出来，弹两下，滚到旁边；响几回就够了，后面的不出声 */
    const drop = () => {
      const stone = find('[data-stone]')
      if (!stone || quiet()) return
      const move = (x: number, y: number) => `translate(calc(var(--u) * ${x}), calc(var(--u) * ${y}))`
      stone.animate([
        { opacity: 1, transform: move(0, -9), easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)', offset: 0 },
        { opacity: 1, transform: move(4, 0), easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)', offset: 0.12 },
        { opacity: 1, transform: move(8, -6), easing: 'cubic-bezier(0.6, 0, 0.8, 0.3)', offset: 0.22 },
        { opacity: 1, transform: move(12, 0), easing: 'steps(6)', offset: 0.32 },
        { opacity: 1, transform: move(17, 0), offset: 0.5 },
        { opacity: 1, transform: move(17, 0), easing: 'steps(3)', offset: 0.88 },
        { opacity: 0, transform: move(17, 0), offset: 1 },
      ], { duration: 2600 })
      const times = Number(stone.dataset.times ?? 0) + 1
      stone.dataset.times = String(times)
      if (times <= 3 && !document.hidden) after(300, () => playWalkSound(times === 1 ? 'coin' : 'land'))
    }
    /** 每个人手上那件事演到第几回；被叫去演别的，这个数一变，原来那件就停了 */
    const turn: Partial<Record<SpriteName, number>> = {}
    const round: Partial<Record<SpriteName, number>> = {}
    const stop = (who: SpriteName) => { turn[who] = (turn[who] ?? 0) + 1; hands(who); pose(who, 'stand') }
    const solo = (who: SpriteName, wait: number) => {
      const lists = SOLO[who]
      if (!lists) return
      const mine = (turn[who] ?? 0) + 1
      turn[who] = mine
      const act = (beats: readonly Beat[], at: number) => {
        if (turn[who] !== mine) return
        const beat = beats[at]
        if (!beat) { round[who] = (round[who] ?? 0) + 1; after(500 + Math.random() * 900, start); return }
        if (beat.pose) pose(who, beat.pose)
        if (beat.hands) hands(who, beat.hands)
        if (beat.hop) jump(who, beat.hop)
        if (beat.drop) drop()
        after(beat.ms, () => act(beats, at + 1))
      }
      const start = () => {
        if (turn[who] !== mine) return
        const beats = lists[(round[who] ?? 0) % lists.length]
        // 减少动画：东西拿在手里就行，不嚼、不东张西望
        if (quiet()) { hands(who, lists[0][0].hands); return }
        act(beats, 0)
      }
      after(wait, start)
    }
    /** 手上的事全停下，跑开的都算回到自己位置上；`slow`：慢慢走回来，不然直接就在原位 */
    const home = (slow: boolean) => {
      timers.current.forEach((timer) => window.clearTimeout(timer))
      timers.current.clear()
      const [ball, cat] = [find('[data-ball]'), find('[data-who="xiaowo"]')]
      if (ball) { ball.getAnimations().forEach((one) => one.cancel()); ball.style.visibility = 'hidden'; delete ball.dataset.flying }
      if (cat) { delete cat.dataset.holding; delete cat.dataset.front }
      return (Object.keys(SOLO) as SpriteName[]).map((who) => {
        stop(who)
        if (slow) return [who, walk(who, 0)] as const
        delete away[who]
        for (const node of nodes(who)) Object.assign(node.style, shift(0, 0))
        return [who, 0] as const
      })
    }
    return { after, find, pose, hands, jump, walk, stop, solo, home }
  }, [outline])

  /** 叫几个人过来演一段；演完各回各的 */
  const gather = useCallback((cast: readonly SpriteName[], play: (done: (ms: number) => void) => void) => {
    if (busy.current) return false
    busy.current = true
    cast.forEach(stage.stop)
    play((ms) => stage.after(ms, () => {
      setLine(null)
      cast.forEach((who, i) => { stage.stop(who); stage.solo(who, 500 + i * 350) })
      busy.current = false
      // 点过谁就先轮到谁；这一小会儿里又点了别人，它接着排
      if (wish.current) stage.after(250, () => {
        const next = wish.current
        wish.current = null
        if (next && !next()) wish.current = next
      })
    }))
    return true
  }, [stage])

  const love = useCallback((who: SpriteName) => setHeart((one) => ({ who, n: one.n + 1 })), [])

  const meow = useCallback(() => gather(['duoduo', 'xiaowo', 'nvliu'], (done) => {
    const { after, pose, jump } = stage
    pose('duoduo', 'point')
    playWalkSound('land')
    after(620, () => { setLine({ who: 'xiaowo', id: 'home-hill-meow-cat' }); jump('xiaowo', 4); playWalkSound('meow') })
    after(1900, () => { setLine({ who: 'nvliu', id: 'home-hill-meow-her' }); pose('nvliu', 'right0'); playWalkSound('meowBack') })
    after(3000, () => { pose('duoduo', 'stand'); love('duoduo'); jump('duoduo'); playWalkSound('jump') })
    after(3500, () => jump('duoduo'))
    done(4300)
  }), [gather, love, stage])

  /** 「妈妈，拿拿！」 */
  const gimme = useCallback(() => gather(['duoduo', 'nvliu'], (done) => {
    const { after, pose, hands, jump, walk } = stage
    asked.current = clock.current
    const near = walk('duoduo', 5)
    after(near + 80, () => { pose('duoduo', 'point'); setLine({ who: 'duoduo', id: 'home-hill-gimme' }); jump('duoduo', 4); playWalkSound('talk') })
    after(near + 700, () => { pose('nvliu', 'left0'); jump('duoduo', 4) })
    after(near + 1900, () => { hands('nvliu', OFFER); playWalkSound('slime') })
    after(near + 2800, () => {
      setLine(null)
      hands('nvliu')
      pose('duoduo', 'stand')
      hands('duoduo', MUNCH[0])
      love('duoduo')
      jump('duoduo')
      playWalkSound('coin')
    })
    for (let i = 0; i < 6; i++) after(near + 3500 + i * 230, () => hands('duoduo', MUNCH[i % 2]))
    after(near + 4900, () => { hands('duoduo'); walk('duoduo', 0) })
    done(near + 5300)
  }), [gather, love, stage])

  /** 炮炮放下鸭货，扭头看看还在跳的壮壮 */
  const honest = useCallback(() => gather(['paopao'], (done) => {
    const { after, pose, jump } = stage
    pose('paopao', 'right0')
    after(700, () => { setLine({ who: 'paopao', id: 'home-hill-honest' }); playWalkSound('talk') })
    after(1900, () => { pose('paopao', 'blink'); jump('paopao', 3) })
    after(2100, () => pose('paopao', 'right0'))
    done(3900)
  }), [gather, stage])

  /** 壮壮甩逗猫棒，小涡左扑一下右扑一下 */
  const tease = useCallback(() => gather(['zhuang', 'xiaowo'], (done) => {
    const { after, pose, hands, jump, walk } = stage
    after(walk('zhuang', 5) + 60, () => { pose('zhuang', 'left0'); hands('zhuang', WAND.right); pose('xiaowo', 'right0') })
    const steps = [['left', 'left0', -5], ['right', 'right0', 0], ['up', 'left0', -3], ['left', 'left0', -6]] as const
    steps.forEach(([to, face, x], i) => after(900 + i * 760, () => {
      hands('zhuang', WAND[to])
      pose('xiaowo', face)
      after(200, () => { walk('xiaowo', x); jump('xiaowo', to === 'up' ? 11 : 6); playWalkSound('slime') })
    }))
    after(4200, () => { hands('zhuang', WAND.low); walk('xiaowo', -2) })
    after(4600, () => { pose('xiaowo', 'stand'); love('xiaowo'); setLine({ who: 'xiaowo', id: 'home-hill-meow-cat' }); playWalkSound('meow') })
    after(5900, () => { hands('zhuang'); walk('zhuang', 0); walk('xiaowo', 0) })
    done(6300)
  }), [gather, love, stage])

  /** 她走过去摸摸小涡 */
  const pat = useCallback(() => gather(['nvliu', 'xiaowo'], (done) => {
    const { after, pose, hands, walk } = stage
    const near = walk('nvliu', 6)
    after(near + 100, () => pose('nvliu', 'right0'))
    for (let i = 0; i < 8; i++) after(near + 250 + i * 260, () => { hands('nvliu', PAT[i % 2]); pose('xiaowo', 'blink') })
    after(near + 1100, () => { love('xiaowo'); setLine({ who: 'xiaowo', id: 'home-hill-meow-cat' }); playWalkSound('meow') })
    after(near + 2700, () => { setLine(null); hands('nvliu'); pose('xiaowo', 'stand'); walk('nvliu', 0) })
    done(near + 3200)
  }), [gather, love, stage])

  const fetchBall = useCallback((spot: number) => gather(['xiaowo'], (done) => {
    const { after, find, pose, jump, walk } = stage
    const [ball, cat] = [find('[data-ball]'), find('[data-who="xiaowo"]')]
    if (!ball || !cat) { done(0); return }
    const side = spot > CAT_HOME ? 1 : -1
    ball.style.left = `calc(50% + var(--u) * ${spot})`
    ball.style.visibility = 'visible'
    ball.dataset.flying = ''
    const move = (x: number, y: number) => `translate(calc(var(--u) * ${x}), calc(var(--u) * ${y}))`
    const fall = ball.animate([
      { transform: move(side * 64, -92), easing: 'steps(26)', offset: 0 },
      { transform: move(0, 0), easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)', offset: 0.56 },
      { transform: move(-side * 5, -15), easing: 'cubic-bezier(0.6, 0, 0.8, 0.3)', offset: 0.7 },
      { transform: move(-side * 9, 0), easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)', offset: 0.84 },
      { transform: move(-side * 11, -5), easing: 'cubic-bezier(0.6, 0, 0.8, 0.3)', offset: 0.92 },
      { transform: move(-side * 13, 0), offset: 1 },
    ], { duration: 1900, fill: 'forwards' })
    after(1060, () => { delete ball.dataset.flying; playWalkSound('land') })
    after(1500, () => playWalkSound('land'))
    // 小涡看见了：抬头，跑过去，叼起来，再跑回来
    const reach = spot - side * 13 - CAT_HOME - (side > 0 ? 10 : -2)
    const run = Math.round((Math.abs(reach) / (PACE.xiaowo ?? 46)) * 1000)
    const [there, back] = side > 0 ? ['right', 'left'] as const : ['left', 'right'] as const
    after(1250, () => { cat.dataset.front = ''; walk('xiaowo', reach, CAT_LANE) })
    const got = 1250 + run + 60
    after(got, () => { pose('xiaowo', `${there}0`); playWalkSound('talk') })
    after(got + 320, () => {
      // 叼着：鱼丸跟着它一起走
      fall.cancel()
      ball.style.visibility = 'hidden'
      cat.dataset.holding = back
      walk('xiaowo', 0)
    })
    after(got + 320 + run + 40, () => {
      delete cat.dataset.holding
      delete cat.dataset.front
      pose('xiaowo', 'stand')
      jump('xiaowo', 5)
      playWalkSound('coin')
    })
    done(got + 1100 + run)
  }), [gather, stage])

  /** 只剩十秒：谁也不忙了，一起扭头看左上角的太阳 */
  const gaze = useCallback(() => {
    busy.current = true
    wish.current = null
    setLine(null)
    for (const [who, ms] of stage.home(true)) stage.after(ms + 120, () => stage.pose(who, 'left0'))
  }, [stage])
  /** 全黑的时候把一切摆回第一秒 */
  const restart = useCallback(() => {
    setLine(null)
    stage.home(false)
    setRound((n) => n + 1)
  }, [stage])

  useEffect(() => {
    const element = root.current
    if (!element) return
    let shown = true
    const watch = new IntersectionObserver(([entry]) => { shown = entry.isIntersecting })
    watch.observe(element)
    ;(Object.keys(SOLO) as SpriteName[]).forEach((who, i) => stage.solo(who, 700 + i * 420))
    clock.current = 0
    asked.current = -1
    // 眼睛睁开了，她先开口
    if (round > 0) stage.after(2600, () => gather(['nvliu'], (done) => { stage.pose('nvliu', 'left0'); setLine({ who: 'nvliu', id: 'home-hill-again' }); playWalkSound('talk'); done(4200) }))
    let [next, rest, played, drops] = [Infinity, SETTLE as number, 0, 0]
    const tick = window.setInterval(() => {
      if (document.hidden || !shown) return
      const seconds = (clock.current += 0.5)
      // 歇多久从上一段演完算起
      if (busy.current || wish.current) { if (next !== Infinity) next = seconds + rest; return }
      if (asked.current < 0 && seconds >= (round > 0 ? FIRST + 4 : FIRST)) { gimme(); return }
      if (next === Infinity) {
        if (built.current || seconds >= PATIENCE) next = seconds + rest
        return
      }
      if (seconds < next) return
      rest = REST[0] + Math.random() * (REST[1] - REST[0])
      next = seconds + rest
      if (!brushed.current && seconds >= BRUSH) {
        brushed.current = true
        gather(['nvliu'], (done) => { setLine({ who: 'nvliu', id: 'home-hill-brush' }); markEgg('brush'); playWalkSound('talk'); done(5200) })
      } else {
        let scene = ORDER[played++ % ORDER.length]
        if (scene === 'gimme' && seconds - asked.current < HUSH) scene = ORDER[played++ % ORDER.length]
        if (scene === 'gimme') gimme()
        else if (scene === 'honest') honest()
        else if (scene === 'meow') meow()
        else if (quiet()) return
        else if (scene === 'tease') tease()
        else if (scene === 'pat') pat()
        else fetchBall(BALL_SPOTS[drops++ % BALL_SPOTS.length])
      }
    }, 500)
    const waits = timers.current
    return () => {
      watch.disconnect()
      window.clearInterval(tick)
      waits.forEach((timer) => window.clearTimeout(timer))
      waits.clear()
      busy.current = false
      wish.current = null
      built.current = false
    }
  }, [fetchBall, gather, gimme, honest, meow, pat, round, stage, tease])

  /** 点出来的：手上正忙就排在后面，返回 false（先蹦一下，算是听见了） */
  const ask = useCallback((play: () => boolean) => { if (play()) return true; wish.current = play; return false }, [])

  return { root, line, heart, meow, gimme, ask, onBuilt, gaze, restart }
}
