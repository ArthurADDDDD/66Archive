'use client'

import { memo, useMemo, type CSSProperties } from 'react'
import { BIG, FISH, HER, paintRod, pressRod, REACH, reelIn, resting, ROD_H, ROD_UNDER, ROD_W, shoalOf, stepRod, stowed, type AnglingEvent, type Swimmer } from '@/lib/walk-angling'
import { BOAT_W, BOATS, DECK, FLOAT, HOLD, MOGA } from '@/lib/walk-boat'
import { CARS, seatOf } from '@/lib/walk-car'
import { GRIP, HAMMERS, POT, POT_REST, POT_ROAD } from '@/lib/walk-pot'
import { BROOK, groundOf, slopeArt, slopesOf, SOAKED, waterOf, WATER } from '@/lib/walk-terrain'
import { animateOver } from '@/lib/old-browser'
import { PixelArt } from './PixelArt'

type Stops = readonly { id: string }[]
/** 一打开就铺好的这一段路有几格：3840 宽的屏幕也只看得到 480 格 */
export const FIRST_SIGHT = 620
/** 离水边多少格以内，看得见水 */
const SIGHT = 260
const cells = (n: number) => `calc(var(--u) * ${n})`
const along = (stops: Stops, places: readonly number[], road: { stop: string; from: number; to: number }) => {
  const i = stops.findIndex((stop) => stop.id === road.stop)
  return i < 0 ? null : { from: places[i] + road.from, to: places[i] + road.to, at: places[i] }
}

/** 路面高出来的地方、那段水、小河、没人坐的罐子：都在路上，跟着路滚。形状见 walk-terrain，`reach` 见 WalkScenery */
export const WalkTerrain = memo(function WalkTerrain({ stops, places, reach }: { stops: Stops; places: readonly number[]; reach: number }) {
  const slopes = useMemo(() => slopesOf(stops, places).map((slope) => ({ x: slope.from, art: slopeArt(slope) })), [places, stops])
  const lake = along(stops, places, WATER)
  const brook = along(stops, places, BROOK)
  const pot = along(stops, places, POT_ROAD)
  return (
    <>
      {lake && (
        <div aria-hidden className="walk__water" style={{ left: cells(lake.from), width: cells(lake.to - lake.from) }}>
          {shoalOf(lake).flatMap((fish) => (fish.art === BIG ? [] : [<span key={fish.art} data-fish={fish.art} style={{ left: cells(fish.home - lake.from - FISH[fish.art].w / 2), top: cells(fish.lane) }}><PixelArt art={FISH[fish.art]} /></span>]))}
        </div>
      )}
      {brook && <div aria-hidden className="walk__water walk__water--brook" style={{ left: cells(brook.from), width: cells(brook.to - brook.from) }} />}
      {slopes.map(({ x, art }) => x < reach && <PixelArt key={x} art={art} data-far={x > FIRST_SIGHT ? '' : undefined} className="walk__thing" style={{ left: cells(x) }} />)}
      {pot && <span aria-hidden data-pot-rest data-roams="" className="walk__thing" style={{ left: cells(pot.at + POT_REST.before) }}><PixelArt art={POT} /></span>}
    </>
  )
})

/** 船、鱼竿和 Moga：和她在同一层，她在画面里不动，船也就不抖 */
export const WalkBoat = memo(function WalkBoat({ name }: { name: string }) {
  return (
    <>
      <span aria-hidden data-moga className="walk__moga">
        <span className="walk__moga-body"><PixelArt art={MOGA[0]} /><PixelArt art={MOGA[1]} /><b>{name}</b></span>
      </span>
      <span aria-hidden data-boat className="walk__boat">
        {FISH.map((art, i) => <span key={i} data-kept={i} className="walk__kept" style={{ left: cells(HOLD.small[i]), bottom: cells(DECK - 3) }}><PixelArt art={art} /></span>)}
        <span data-kept={BIG} className="walk__kept walk__kept--moga" style={{ left: cells(HOLD.moga), bottom: cells(DECK - 2) }}><PixelArt art={MOGA[0]} /><b>{name}</b></span>
        {BOATS.map((art, i) => <PixelArt key={i} art={art} />)}
      </span>
      {/* 它在水里的时候名字写在船前面：游到船底下，船和猫也挡不住 */}
      <span aria-hidden data-moga-tag className="walk__moga walk__moga--tag">
        <span className="walk__moga-body" style={{ width: cells(MOGA[0].w), height: cells(MOGA[0].h) }}><b>{name}</b></span>
      </span>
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

/** 车身：坐几个人就露出哪一辆（外层的 `data-seats`），都对着她那个位子摆，车头朝哪、斜多少由外层说了算 */
export const WalkChassis = memo(function WalkChassis() {
  return <span className="walk__chassis">{CARS.map((art, n) => <PixelArt key={n} art={art} data-size={n} style={{ left: `calc(var(--u) * ${-seatOf(n)})` }} />)}<i className="walk__rush" /></span>
})

/** 她开着的那辆车：和她在同一层，跟着她走才不会抖。没在开的时候停在路上，见 HomeWalk */
export const WalkCar = memo(function WalkCar() {
  return <span aria-hidden data-car data-seats={0} className="walk__car"><WalkChassis /></span>
})

/** 掉进水里的人套的小鸭子圈 */
export const WalkFloat = () => <PixelArt art={FLOAT} className="walk__float" />

export type Rides = {
  /** 这一格的人该站多高：船上、水里、坡上 */
  lay: (m: number) => number
  /** 她走到第 `x` 格了 */
  place: (x: number, screen: (m: number) => number, facing: 'left' | 'right', unit: number) => void
  /** 迈到第几拍；不在走就是 null */
  swing: (beat: number | null, airborne: boolean) => void
  /** 跳了一下，`again` 是空中那一下。在船上：船跟着一沉，竿子也收了；在罐子里：抡锤子撑起来 */
  jump: (again: boolean) => void
  /** 她离开脚下几格：竿子在她手里，跟着上去 */
  raise: (high: number) => void
  /** 在船上：那个键管甩竿、提竿。不在船上就不接，返回 false */
  angle: () => boolean
  /** 坐在罐子里 */
  potted: () => boolean
  reset: () => void
  /** 接着上次玩：Moga 已经在船上了 */
  stow: () => void
}

export type RodSay = AnglingEvent | 'moga' | 'aboard'
/** 那个键这会儿管什么：丢饵、等着、拉上来 */
export type RodKey = 'cast' | 'wait' | 'pull'

/** 坐船、坐罐子这两段，怎么跟着她动。都是直接改节点，不过 React。`onRod`：钓鱼钓到哪一步了；`onKey`：那个键这会儿管什么 */
export function ridesOf(root: HTMLElement, stops: Stops, places: readonly number[], still: boolean, onRod: (what: RodSay) => void, onKey: (key: RodKey | null) => void): Rides {
  const ground = groundOf(slopesOf(stops, places))
  const water = waterOf(stops, places)
  const road = along(stops, places, POT_ROAD)
  const boat = root.querySelector<HTMLElement>('[data-boat]')
  const moga = root.querySelector<HTMLElement>('[data-moga]')
  const tag = root.querySelector<HTMLElement>('[data-moga-tag]')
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
  const shoal = [...root.querySelectorAll<HTMLElement>('[data-fish]')]
  const rod = resting(water ?? { from: 0, to: 400 })
  const big = rod.fish[rod.fish.length - 1]
  let key: RodKey | null = null
  /** 那片水在不在眼前：不在就不用算鱼游到哪儿了 */
  let nigh = false
  let leaping: Animation | null = null
  /** 锤子正撑着，先别换姿势 */
  let shoving = 0
  let spot = { x: 0, way: 1, screen: (m: number) => m }
  /** 没人坐的那口罐子摆在哪头 */
  let parkedAt = ''
  /** 甩竿那一下她在第几格：走开了就收竿 */
  let stood = 0
  let running = 0
  let ticked = 0
  let high = 0
  const dip = () => { if (!still && boat) animateOver(boat, [{ transform: 'none' }, { transform: `translateY(${2 * size}px)` }, { transform: 'none' }], { duration: 380, easing: 'steps(4)' }) }
  /** 鱼竿朝哪边：平时朝她脸对着的那边，前面快到岸了就换一边 */
  const facingWater = (x: number, way: number) => (water && way > 0 && x + REACH + 3 > water.to ? -1 : water && way < 0 && x - REACH - 3 < water.from ? 1 : way)
  /** 鱼各游各的，画到它们这会儿该在的地方 */
  const swim = () => {
    if (!water) return
    const show = (node: HTMLElement | undefined, one: Swimmer) => {
      if (!node) return
      node.style.visibility = one.mood === 'gone' ? 'hidden' : ''
      node.style.transform = `translate(${Math.round((one.x - one.home) * size)}px, ${Math.round((one.y - one.lane) * size)}px) scaleX(${one.way})`
    }
    for (const node of shoal) show(node, rod.fish[Number(node.dataset.fish)])
    if (!moga || leaping) return
    moga.style.visibility = big.mood === 'gone' ? 'hidden' : ''
    moga.style.transform = `translateX(${spot.screen(big.x - 15)}px)`
    if (tag) Object.assign(tag.style, { visibility: moga.style.visibility, transform: moga.style.transform })
    moga.dataset.way = big.way < 0 ? 'left' : 'right'
  }
  const label = () => {
    const now = !afloat ? null : rod.phase === 'idle' || rod.phase === 'show' ? 'cast' : rod.phase === 'bite' ? 'pull' : 'wait'
    if (now !== key) { key = now; onKey(now) }
  }
  const draw = () => {
    if (canvas) canvas.style.transform = `translate(${spot.screen(spot.way > 0 ? spot.x - HER.x : spot.x - ROD_W + HER.x)}px, ${-high * size}px)${spot.way > 0 ? '' : ' scaleX(-1)'}`
    if (pen) paintRod(pen, rod, still ? 0 : performance.now() / 1000)
  }
  const kept = (art: number, on: boolean) => boat?.querySelector(`[data-kept="${art}"]`)?.toggleAttribute('data-on', on)
  /** 上钩的是 Moga：从水里蹿起来，落在船尾，就搁在那儿了 */
  const breach = () => {
    if (!moga || !body) return
    boat?.toggleAttribute('data-tug', true)
    window.setTimeout(() => boat?.toggleAttribute('data-tug', false), 1500)
    if (still) return
    const far = hull - half + HOLD.moga + 15 - big.x
    const side = far < 0 ? -1 : 1
    moga.dataset.up = ''
    moga.dataset.way = side < 0 ? 'left' : 'right'
    leaping = body.animate([
      { transform: `translate(0, 0) rotate(${-50 * side}deg)`, easing: 'cubic-bezier(0.2, 0.7, 0.5, 1)' },
      { transform: `translate(${far * size * 0.5}px, ${-54 * size}px) rotate(0deg)`, easing: 'cubic-bezier(0.5, 0, 0.8, 0.4)' },
      { transform: `translate(${far * size}px, ${-15 * size}px) rotate(0deg)` },
    ], { duration: 1500, fill: 'forwards' })
  }
  /** 落到船上：水里那条不见了，船上多了一条 */
  const settle = () => {
    leaping?.cancel()
    leaping = null
    if (moga) delete moga.dataset.up
    if (big.mood === 'gone') kept(BIG, true)
    swim()
  }
  const told = (what: AnglingEvent | null) => {
    if (!what) return
    const caught = rod.mate?.art === BIG
    if (what === 'hook') { dip(); if (caught) breach() }
    if (what === 'landed' && caught) { settle(); dip() }
    onRod((what === 'hook' || what === 'landed') && caught ? (what === 'hook' ? 'moga' : 'aboard') : what)
    label()
  }
  const tick = (now: number) => {
    const dt = Math.min(0.1, (now - ticked) / 1000)
    ticked = now
    const { phase: before, mate } = rod
    told(stepRod(rod, dt, Math.random, still))
    if (before === 'show' && rod.phase === 'idle' && mate) kept(mate.art, true)
    swim()
    if (before !== 'idle') { draw(); label() }
    running = nigh && (!still || rod.phase !== 'idle') ? requestAnimationFrame(tick) : 0
  }
  const wake = () => { if (!running) { ticked = performance.now(); running = requestAnimationFrame(tick) } }
  const reel = () => {
    if (rod.phase !== 'idle') {
      if (rod.mate?.mood === 'gone') kept(rod.mate.art, true)
      reelIn(rod)
      settle()
    }
    label()
  }
  /** 走进、走出坐罐子那一段 */
  const pots = (x: number) => {
    if (!road || !rest || !you) return
    const now = x >= road.from && x <= road.to
    if (now !== sitting) { sitting = now; you.toggleAttribute('data-potted', now); rest.style.visibility = now ? 'hidden' : '' }
    const left = now ? null : cells(road.at + (x > road.to ? POT_REST.after : POT_REST.before))
    if (left && left !== parkedAt) { parkedAt = left; rest.style.left = left }
  }
  return {
    lay: (m) => (water && m > water.from && m < water.to && Math.abs(m - hull) > half - 2 ? SOAKED : ground(m)),
    place: (x, screen, facing, unit) => {
      size = unit
      if (water && boat && moga) {
        hull = Math.max(water.from + half, Math.min(water.to - half, x))
        const now = x > water.from && x < water.to
        nigh = x > water.from - SIGHT && x < water.to + SIGHT
        // 水不在眼前：船和 Moga 整个收起来，不跟着每一帧挪
        for (const node of [boat, moga, tag]) node?.toggleAttribute('data-far', !nigh)
        if (!nigh && !afloat) return pots(x)
        boat.style.transform = `translateX(${screen(hull - half)}px)`
        if (nigh && !still) wake()
        if (rod.phase !== 'idle' && (!now || Math.abs(x - stood) > 1.5)) reel()
        const way = facing === 'right' ? 1 : -1
        spot = { x, way: rod.phase === 'idle' ? facingWater(x, way) : spot.way, screen }
        if (now !== afloat) { afloat = now; root.toggleAttribute('data-afloat', now); label() }
        swim()
        if (now) draw()
      }
      pots(x)
    },
    swing: (beat, airborne) => { if (sitting && you && !shoving) you.dataset.swing = String(airborne || beat === null ? 0 : beat % 4) },
    jump: (again) => {
      if (afloat) { dip(); reel(); draw() }
      if (!sitting || !you) return
      // 地上那一下锤子砸在脚边，空中那一下杵在罐子底下；撑起来了再举回头顶
      window.clearTimeout(shoving)
      you.dataset.swing = again ? '4' : '2'
      shoving = window.setTimeout(() => { shoving = 0; you.dataset.swing = '0' }, again ? 260 : 200)
    },
    raise: (to) => { if (to !== high) { high = to; if (afloat) draw() } },
    angle: () => {
      if (!afloat) return false
      const { mate } = rod
      const what = pressRod(rod, spot.x, spot.way < 0 ? -1 : 1)
      if (what === 'cast' && mate) kept(mate.art, true)
      if (what === 'cast') stood = spot.x
      told(what)
      wake()
      draw()
      return true
    },
    potted: () => sitting,
    reset: () => { reel(); cancelAnimationFrame(running); running = 0; nigh = false; rod.caught = 0; for (const one of rod.fish) Object.assign(one, { x: one.home, y: one.lane, mood: 'swim', shy: 0 }); for (const node of boat?.querySelectorAll('[data-kept]') ?? []) node.removeAttribute('data-on'); swim(); root.removeAttribute('data-afloat'); afloat = false; label() },
    stow: () => { stowed(rod); kept(BIG, true); swim() },
  }
}
