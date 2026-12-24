'use client'

import { memo, useMemo, type CSSProperties } from 'react'
import { BIG, HER, paintRod, pressRod, REACH, reelIn, resting, ROD_H, ROD_UNDER, ROD_W, stepRod, type AnglingEvent } from '@/lib/walk-angling'
import { BOAT_W, BOATS, FLOAT, MOGA, SHOAL } from '@/lib/walk-boat'
import { GRIP, HAMMERS, POT, POT_REST, POT_ROAD } from '@/lib/walk-pot'
import { BROOK, groundOf, slopeArt, slopesOf, SOAKED, waterOf, WATER } from '@/lib/walk-terrain'
import { PixelArt } from './PixelArt'

type Stops = readonly { id: string }[]
const cells = (n: number) => `calc(var(--u) * ${n})`
const along = (stops: Stops, places: readonly number[], road: { stop: string; from: number; to: number }) => {
  const i = stops.findIndex((stop) => stop.id === road.stop)
  return i < 0 ? null : { from: places[i] + road.from, to: places[i] + road.to, at: places[i] }
}

/** 路面高出来的地方、那段水、小河、没人坐的罐子：都在路上，跟着路滚。形状见 walk-terrain */
export const WalkTerrain = memo(function WalkTerrain({ stops, places }: { stops: Stops; places: readonly number[] }) {
  const slopes = useMemo(() => slopesOf(stops, places).map((slope) => ({ x: slope.from, art: slopeArt(slope) })), [places, stops])
  const lake = along(stops, places, WATER)
  const brook = along(stops, places, BROOK)
  const pot = along(stops, places, POT_ROAD)
  return (
    <>
      {lake && (
        <div aria-hidden className="walk__water" style={{ left: cells(lake.from), width: cells(lake.to - lake.from) }}>
          {SHOAL.map((fish) => <span key={fish.at} style={{ left: cells(fish.at), bottom: cells(fish.deep), '--way': fish.way, '--slow': `${fish.slow}s`, '--turn': Math.sign(fish.way) } as CSSProperties}><PixelArt art={fish.art} /></span>)}
        </div>
      )}
      {brook && <div aria-hidden className="walk__water walk__water--brook" style={{ left: cells(brook.from), width: cells(brook.to - brook.from) }} />}
      {slopes.map(({ x, art }) => <PixelArt key={x} art={art} className="walk__thing" style={{ left: cells(x) }} />)}
      {pot && <span aria-hidden data-pot-rest className="walk__thing" style={{ left: cells(pot.at + POT_REST.before) }}><PixelArt art={POT} /></span>}
    </>
  )
})

/** 船和一直跟着船的那条鱼：和她在同一层，她在画面里不动，它们也就不抖 */
export const WalkBoat = memo(function WalkBoat({ name }: { name: string }) {
  return (
    <>
      <span aria-hidden data-moga className="walk__moga">
        <span className="walk__moga-body"><PixelArt art={MOGA[0]} /><PixelArt art={MOGA[1]} /><b>{name}</b></span>
      </span>
      <span aria-hidden data-boat className="walk__boat">{BOATS.map((art, i) => <PixelArt key={i} art={art} />)}</span>
      <canvas aria-hidden data-rod width={ROD_W} height={ROD_H} className="walk__rod" style={{ width: cells(ROD_W), height: cells(ROD_H), bottom: `calc(var(--floor) - ${cells(ROD_UNDER)})` }} />
    </>
  )
})

/** 她坐进去的那口罐子，和手里那把锤子 */
export function WalkPot() {
  return (
    <span className="walk__pot">
      <PixelArt art={POT} className="walk__pot-iron" />
      <span className="walk__hammer" style={{ '--grip': GRIP } as CSSProperties}>{HAMMERS.map((art, i) => <PixelArt key={i} art={art} />)}</span>
    </span>
  )
}

/** 掉进水里的人套的小鸭子圈 */
export const WalkFloat = () => <PixelArt art={FLOAT} className="walk__float" />

export type Rides = {
  /** 这一格的人该站多高：船上、水里、坡上 */
  lay: (m: number) => number
  /** 她走到第 `x` 格了 */
  place: (x: number, screen: (m: number) => number, facing: 'left' | 'right', unit: number) => void
  /** 迈到第几拍；不在走就是 null */
  swing: (beat: number | null, airborne: boolean) => void
  /** 在船上跳了一下：船跟着一沉，竿子也收了 */
  jump: () => void
  /** 她离开脚下几格：竿子在她手里，跟着上去 */
  raise: (high: number) => void
  /** 在船上：那个键管甩竿、提竿。不在船上就不接，返回 false */
  angle: () => boolean
  /** 坐在罐子里 */
  potted: () => boolean
  reset: () => void
}

export type RodSay = AnglingEvent | 'moga'

/** 坐船、坐罐子这两段，怎么跟着她动。都是直接改节点，不过 React。`onRod`：钓鱼钓到哪一步了；`onKey`：那个键这会儿管什么 */
export function ridesOf(root: HTMLElement, stops: Stops, places: readonly number[], still: boolean, onRod: (what: RodSay) => void, onKey: (key: 'cast' | 'pull' | null) => void): Rides {
  const ground = groundOf(slopesOf(stops, places))
  const water = waterOf(stops, places)
  const road = along(stops, places, POT_ROAD)
  const boat = root.querySelector<HTMLElement>('[data-boat]')
  const moga = root.querySelector<HTMLElement>('[data-moga]')
  const body = moga?.firstElementChild as HTMLElement | null | undefined
  const rest = root.querySelector<HTMLElement>('[data-pot-rest]')
  const you = root.querySelector<HTMLElement>('.walk__person--you')
  const half = BOAT_W / 2
  let hull = water ? water.from + half : 0
  let afloat = false
  let sitting = false
  let size = 4
  const canvas = root.querySelector<HTMLCanvasElement>('[data-rod]')
  const pen = canvas?.getContext('2d') ?? null
  const rod = resting()
  let key: 'cast' | 'pull' | null = null
  let spot = { x: 0, way: 1, screen: (m: number) => m }
  /** 甩竿那一下她在第几格：走开了就收竿 */
  let stood = 0
  let running = 0
  let ticked = 0
  let high = 0
  const dip = () => { if (!still) boat?.animate([{ translate: '0 0' }, { translate: `0 ${2 * size}px` }, { translate: '0 0' }], { duration: 380, easing: 'steps(4)' }) }
  /** 鱼竿朝哪边：平时朝她脸对着的那边，前面快到岸了就换一边 */
  const facingWater = (x: number, way: number) => (water && way > 0 && x + REACH + 3 > water.to ? -1 : water && way < 0 && x - REACH - 3 < water.from ? 1 : way)
  const swim = () => {
    if (!water || !moga) return
    // 咬钩的是它，就游到鱼漂底下去；平时慢半拍跟在船后面
    const called = rod.fish === BIG && (rod.phase === 'bite' || rod.phase === 'haul')
    const near = called ? spot.x + REACH * spot.way : Math.max(water.from + 16, Math.min(water.to - 16, spot.x - 38 * spot.way))
    moga.style.transform = `translateX(${spot.screen(near - 15)}px)`
    moga.dataset.way = spot.way < 0 ? 'left' : 'right'
  }
  const label = () => {
    const now = !afloat ? null : rod.phase === 'idle' || rod.phase === 'show' ? 'cast' : 'pull'
    if (now !== key) { key = now; onKey(now) }
  }
  const draw = () => {
    if (canvas) canvas.style.transform = `translate(${spot.screen(spot.way > 0 ? spot.x - HER.x : spot.x - ROD_W + HER.x)}px, ${-high * size}px)${spot.way > 0 ? '' : ' scaleX(-1)'}`
    if (pen) paintRod(pen, rod, still ? 0 : performance.now() / 1000)
  }
  /** 上钩的是 Moga：从水里蹿起来，越过船，落到另一边 */
  const breach = () => {
    if (!moga || !body) return
    boat?.toggleAttribute('data-tug', true)
    window.setTimeout(() => boat?.toggleAttribute('data-tug', false), 1500)
    if (still) return
    const [far, high] = [-74 * size * spot.way, 50 * size]
    moga.dataset.up = ''
    moga.dataset.way = spot.way < 0 ? 'right' : 'left'
    body.animate([
      { translate: '0 0', rotate: `${50 * spot.way}deg`, easing: 'cubic-bezier(0.2, 0.7, 0.5, 1)' },
      { translate: `${far * 0.5}px ${-high}px`, rotate: '0deg', easing: 'cubic-bezier(0.5, 0, 0.8, 0.4)' },
      { translate: `${far}px 0`, rotate: `${-50 * spot.way}deg` },
    ], { duration: 1500 }).finished.then(() => { delete moga.dataset.up; swim() }, () => { delete moga.dataset.up })
  }
  const told = (what: AnglingEvent | null) => {
    if (!what) return
    if (what === 'hook') { dip(); if (rod.fish === BIG) breach() }
    if (what === 'bite' || what === 'slip') swim()
    onRod((what === 'hook' || what === 'landed') && rod.fish === BIG ? (what === 'hook' ? 'moga' : 'slip') : what)
    label()
  }
  const tick = (now: number) => {
    const dt = Math.min(0.1, (now - ticked) / 1000)
    ticked = now
    told(stepRod(rod, dt, Math.random))
    draw()
    if (rod.phase === 'idle') { running = 0; label(); return }
    running = requestAnimationFrame(tick)
  }
  const reel = () => { cancelAnimationFrame(running); running = 0; reelIn(rod); label() }
  return {
    lay: (m) => (water && m > water.from && m < water.to && Math.abs(m - hull) > half - 2 ? SOAKED : ground(m)),
    place: (x, screen, facing, unit) => {
      size = unit
      if (water && boat && moga) {
        hull = Math.max(water.from + half, Math.min(water.to - half, x))
        boat.style.transform = `translateX(${screen(hull - half)}px)`
        const now = x > water.from && x < water.to
        if (rod.phase !== 'idle' && (!now || Math.abs(x - stood) > 1.5)) reel()
        const way = facing === 'right' ? 1 : -1
        spot = { x, way: rod.phase === 'idle' ? facingWater(x, way) : spot.way, screen }
        if (now !== afloat) { afloat = now; root.toggleAttribute('data-afloat', now); label() }
        swim()
        if (now) draw()
      }
      if (road && rest && you) {
        const now = x >= road.from && x <= road.to
        if (now !== sitting) { sitting = now; you.toggleAttribute('data-potted', now); rest.style.visibility = now ? 'hidden' : '' }
        if (!now) rest.style.left = cells(road.at + (x > road.to ? POT_REST.after : POT_REST.before))
      }
    },
    swing: (beat, airborne) => { if (sitting && you) you.dataset.swing = String(airborne ? 2 : beat === null ? 0 : beat % HAMMERS.length) },
    jump: () => { if (afloat) { dip(); reel(); draw() } },
    raise: (to) => { if (to !== high) { high = to; if (afloat) draw() } },
    angle: () => {
      if (!afloat) return false
      const what = pressRod(rod)
      if (what === 'cast') stood = spot.x
      told(what)
      if (!running && rod.phase !== 'idle') { ticked = performance.now(); running = requestAnimationFrame(tick) }
      draw()
      return true
    },
    potted: () => sitting,
    reset: () => { reel(); Object.assign(rod, resting()); root.removeAttribute('data-afloat'); afloat = false; label() },
  }
}
