'use client'

import { clanFlags, CROWD, hairOf, lookOf, playerArt, snowmanArt, STAGE, TIERS, tinySnowman } from '@/lib/maple-art'
import { FOLLOWERS, liftOf, moveCrowd, newCrowd, settleCrowd } from '@/lib/maple-crowd'
import type { Ground } from '@/lib/walk-terrain'
import type { Rect, WalkArt } from '@/lib/walk-art'
import { playWalkSound } from '@/lib/walk-sound'
import { PixelArt } from './PixelArt'

/** 画布多高、脚离画布底几格 */
const [TALL, FOOT] = [44, 4]

/** 冒险岛跟着她走的那群水友：一张画布，一格一像素，排在路上的东西前面、她一家人后面 */
export const MapleCrowd = () => <canvas data-crowd aria-hidden className="walk__crowd" style={{ height: `calc(var(--u) * ${TALL})`, bottom: `calc(var(--floor) - var(--u) * ${FOOT})` }} />

export type Crowd = {
  /** 她走到第 `x` 格；`from` 是画面左边在第几格，`wide` 是画面多宽（格） */
  place: (x: number, from: number, wide: number, unit: number) => void
  /** 大家一起蹦一下 */
  cheer: () => void
  reset: () => void
  stop: () => void
}

const cache = new Map<string, HTMLCanvasElement>()
/** `make`：没画过才去算这张画长什么样 */
function sprite(make: () => WalkArt, key: string): HTMLCanvasElement {
  const kept = cache.get(key)
  if (kept) return kept
  const art = make()
  const canvas = document.createElement('canvas')
  canvas.width = art.w
  canvas.height = art.h
  const ctx = canvas.getContext('2d')
  for (const [x, y, w, h, color] of art.rects as readonly Rect[]) if (ctx) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h) }
  cache.set(key, canvas)
  return canvas
}

/** `homes`：每个人在第几格等着；`low`～`high`：这群人只在这一段路上走 */
export function crowdOf(root: HTMLElement, homes: readonly number[], ground: Ground, low: number, high: number, still: boolean): Crowd {
  const canvas = root.querySelector<HTMLCanvasElement>('[data-crowd]')
  const pen = canvas?.getContext('2d') ?? null
  const fans = newCrowd(homes.slice(0, FOLLOWERS))
  const arts = fans.map((_, i) => playerArt(lookOf(i)))
  let [here, left, span, frame, before, started] = [0, 0, 0, 0, 0, false]
  let size = 0
  const draw = (now: number) => {
    if (!canvas || !pen) return
    const wide = Math.ceil(span) + 1
    if (canvas.width !== wide || canvas.height !== TALL) { canvas.width = wide; canvas.height = TALL }
    canvas.style.width = `${wide * size}px`
    pen.clearRect(0, 0, wide, TALL)
    // 画布按整格画，零头用 transform 补上，跟路一起走才不抖
    const edge = Math.floor(left)
    canvas.style.transform = `translateX(${(edge - left) * size}px)`
    fans.forEach((fan, i) => {
      const x = Math.round(fan.m - edge)
      if (x < -10 || x > wide + 10) return
      const step = fan.moving && Math.floor(now * 7 + i) % 2 === 1
      const art = arts[i][step ? 1 : 0]
      const drawn = sprite(() => art, `${i}:${step ? 1 : 0}`)
      const y = TALL - FOOT - Math.round(liftOf(fan, ground, now)) - drawn.height + 1
      if (fan.facing > 0) { pen.drawImage(drawn, x - Math.floor(drawn.width / 2), y); return }
      pen.save()
      pen.translate(x + Math.ceil(drawn.width / 2), y)
      pen.scale(-1, 1)
      pen.drawImage(drawn, 0, 0)
      pen.restore()
    })
  }
  const tick = (at: number) => {
    const now = at / 1000
    const busy = moveCrowd(fans, here, Math.min(0.05, now - before), now, low, high)
    before = now
    draw(now)
    frame = busy ? requestAnimationFrame(tick) : 0
  }
  const near = () => here > low - 340 && here < high + 420
  return {
    place: (x, from, wide, unit) => {
      if (!canvas) return
      const far = Math.abs(x - here) > 60
      ;[here, left, span, size] = [x, from, wide, unit]
      const seen = near()
      // 头一回走近（或者从头再走一遍）才把人摆好
      const jumped = seen && (!started || far)
      if (seen) started = true
      canvas.toggleAttribute('data-far', !seen)
      if (!seen) { if (frame) { cancelAnimationFrame(frame); frame = 0 } return }
      if (jumped || still) settleCrowd(fans, x, low, high)
      if (still) { draw(0); return }
      if (!frame) { before = performance.now() / 1000; frame = requestAnimationFrame(tick) }
    },
    cheer: () => { const now = performance.now() / 1000; fans.forEach((fan, i) => { if (fan.joined) fan.hopAt = now + (i % 5) * 0.07 }); if (!still && near() && !frame) { before = now; frame = requestAnimationFrame(tick) } },
    reset: () => { settleCrowd(fans, 0, low, high); started = false },
    stop: () => { cancelAnimationFrame(frame); frame = 0 },
  }
}

/** 联盟里的人全来了：一大片雪人，从合影的台子后头一直站到时光机那张书桌后头 */
export const MapleAlliance = ({ left }: { left: string }) => <canvas data-alliance aria-hidden width={CROWD.w} height={CROWD.h} className="walk__thing walk__alliance" style={{ left }} />

/** 打完扎昆的合影：台子一直在，人是打完以后才站上去的 */
export const MaplePhoto = ({ left }: { left: string }) => (
  <span data-photo aria-hidden className="walk__thing walk__photo" style={{ left }}>
    <PixelArt art={TIERS} />
    <canvas width={STAGE.w} height={STAGE.h + 12} />
    <b />
  </span>
)

export type Photo = {
  /** 大家上台子站好；`at once` 是照过的，直接站着 */
  gather: (atOnce: boolean) => void
  /** 她在不在跟前：不在就不画人浪 */
  near: (on: boolean) => void
  /** 三、二、一，闪一下 */
  shoot: (done: () => void) => void
  stop: () => void
}
export function photoOf(root: HTMLElement, still: boolean, asleep: () => boolean): Photo {
  const people = STAGE.rows.flatMap(({ n, up, inset }, row) => Array.from({ length: n }, (_, i) => ({
    // 底下那排让开正中间
    x: row === 2 ? (i < n / 2 ? inset + i * 9 : STAGE.w - inset - 14 - (n - 1 - i) * 9) : inset + Math.round((i * (STAGE.w - inset * 2 - 14)) / (n - 1)),
    up,
  })))
  let [since, jump, frame] = [-1, -9, 0]
  /** 后头那一大片：从最后一排往前画，前排挡着后排 */
  const perRow = Math.ceil(CROWD.total / CROWD.rows)
  const mass = Array.from({ length: CROWD.total }, (_, i) => {
    const row = Math.floor(i / perRow)
    const n = i % perRow
    return { row, x: Math.round((n + (row % 2 ? 0.5 : 0)) * ((CROWD.w - 8) / perRow)) + ((n * 7 + row * 3) % 3) - 1, up: Math.round((CROWD.rows - 1 - row) * CROWD.step), hair: hairOf(i), order: (n * 13 + row * 29) % 97 }
  })
  /** 人浪从左滚到右，隔一会儿一回 */
  const wave = (now: number, x: number) => {
    const at = ((now * 0.16) % 1) * (CROWD.w + 260) - 60
    const near = Math.abs(x - at)
    return near < 22 ? Math.round(Math.cos((near / 22) * (Math.PI / 2)) * 4) : 0
  }
  const drawMass = (now: number) => {
    const canvas = root.querySelector<HTMLCanvasElement>('[data-alliance]')
    const pen = canvas?.getContext('2d')
    if (!canvas || !pen) return
    pen.clearRect(0, 0, canvas.width, canvas.height)
    mass.forEach((one, i) => {
      const age = now - since - one.order * 0.018
      // 五面家族旗插在第三排前头
      if (one.row === 3 && i % perRow === 0) [0, 1, 2, 3, 4].forEach((clan) => { const drawn = sprite(() => clanFlags(clan)[2], `flag${clan}`); pen.drawImage(drawn, 22 + clan * 68, canvas.height - 6 - drawn.height) })
      if (age < 0) return
      const cheer = now - jump - one.x * 0.0016
      const high = age < 0.3 ? Math.sin((age / 0.3) * Math.PI) * 6 : cheer > 0 && cheer < 0.45 ? Math.sin((cheer / 0.45) * Math.PI) * 6 : still ? 0 : wave(now, one.x)
      // 越往后越暗；最前一排也压一点，她一家人才站得出来
      const far = 0.24 + ((CROWD.rows - 1 - one.row) / (CROWD.rows - 1)) * 0.42
      const drawn = sprite(() => tinySnowman(one.hair, far), `tiny${one.hair}${one.row}`)
      pen.drawImage(drawn, one.x, canvas.height - one.up - drawn.height - Math.round(high))
    })
  }
  const timers: number[] = []
  const draw = (now: number) => {
    const canvas = root.querySelector<HTMLCanvasElement>('[data-photo] canvas')
    const pen = canvas?.getContext('2d')
    if (!canvas || !pen) return false
    pen.clearRect(0, 0, canvas.width, canvas.height)
    let busy = false
    people.forEach((one, i) => {
      // 一个一个蹦上来；站着的时候隔一会儿有人蹦一下
      const age = now - since - ((i * 7) % people.length) * 0.05
      if (age < 0) { busy = true; return }
      if (age < 0.4) busy = true
      const cheer = now - jump - (i % 6) * 0.05
      const high = age < 0.4 ? Math.sin((age / 0.4) * Math.PI) * 8 : cheer > 0 && cheer < 0.45 ? Math.sin((cheer / 0.45) * Math.PI) * 7 : 0
      if (cheer < 0.45) busy = true
      const pose = high > 2 ? 1 : 0
      const drawn = sprite(() => snowmanArt(lookOf(i).hair)[pose], `snow${i}:${pose}`)
      pen.drawImage(drawn, one.x, canvas.height - one.up - drawn.height - Math.round(high))
    })
    return busy
  }
  let drew = 0
  /** 她在跟前就一直有人浪；一秒画二十来回够了 */
  let nearby = false
  let nap = 0
  const tick = (at: number) => {
    // 看不见的时候隔一会儿才睁一次眼
    if (asleep()) { frame = 0; nap = window.setTimeout(() => { nap = 0; wake() }, 700); return }
    const busy = draw(at / 1000)
    if (busy || at - drew > 45) { drew = at; drawMass(at / 1000) }
    frame = busy || (nearby && !still) ? requestAnimationFrame(tick) : 0
  }
  const wake = () => { if (!frame && !nap) frame = requestAnimationFrame(tick) }
  return {
    near: (on) => { if (on === nearby) return; nearby = on; if (on && since >= 0) wake() },
    gather: (atOnce) => {
      if (since >= 0 || !root.querySelector('[data-photo]')) return
      since = performance.now() / 1000 - (atOnce || still ? 99 : 0)
      if (!atOnce) playWalkSound('join')
      wake()
    },
    shoot: (done) => {
      const sign = root.querySelector<HTMLElement>('[data-photo] > b')
      const after = (ms: number, run: () => void) => { timers.push(window.setTimeout(run, ms)) }
      ;['3', '2', '1'].forEach((digit, i) => after(i * 620, () => { if (sign) sign.textContent = digit; playWalkSound('pop') }))
      after(3 * 620, () => {
        if (sign) sign.textContent = ''
        if (!still) root.querySelector('.walk')?.animate([{ filter: 'brightness(3.2) saturate(0.2)' }, { filter: 'none' }], { duration: 420, easing: 'steps(6)' })
        playWalkSound('shoot')
        jump = still ? -9 : performance.now() / 1000
        wake()
      })
      after(3 * 620 + 700, done)
    },
    stop: () => { cancelAnimationFrame(frame); frame = 0; window.clearTimeout(nap); for (const timer of timers) window.clearTimeout(timer) },
  }
}
