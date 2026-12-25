import type { WalkStop } from './home-walk'
import { WALK_ART, type WalkArt, type WalkArtName } from './walk-art'
import { PIECES, STOP_ART, STOP_SIGNS } from './walk-dazhou'
import { HIDDEN, type HiddenBlock } from './walk-secrets'
import type { Block, Bouncy, Ledge } from './walk-leap'
import { EXTRA_ROAD, LEDGES, ROADSIDE, SIGNS, SKIN_BOX, SLIMES } from './walk-play'
import { PAL, PROPS, type WalkProp } from './walk-props'
import { TAXI } from './walk-taxi'
import { groundOf, slopesOf, type Ground } from './walk-terrain'
import { topsOf } from './walk-tops'

/** 那条路上每样东西摆在第几格、哪儿能站人。以「格」为单位，和画面、动画都没关系，测试也用这一份。 */

export const START = 30
const STEP = 92
export const FIRST = START + 66
/** 每一站的主角从它的第几格开始画 */
export const HERO = 10

/** 最后一站往后几格是武器架、扎昆的场子；再走几格就是尽头。书桌在她前面几格，抽屉口离桌子左边几格 */
/** 架子紧挨着扎昆：手机上拿起武器的时候，它也已经在画面里了 */
export const RACK_AT = 226
export const FIELD_AT = 180
export const EXIT = 572
export const DESK_AT = 12
export const DRAWER_AT = 24

/** 皮套那只箱子，在 LeapWorld 里叫这个 */
export const BOX = 'skins'

type Spot = Pick<WalkStop, 'id' | 'art' | 'date'>
/** `base`：脚下那块地多高 */
export type Thing = { art: WalkArtName; x: number; base: number; drives?: number }
export type PlacedProp = WalkProp & { x: number; w: number; base: number }

/** 每一站她站在第几格 */
export function placesOf(stops: readonly Pick<WalkStop, 'id'>[]): number[] {
  let x = FIRST
  return stops.map((stop) => {
    const here = x
    x += STEP + (EXTRA_ROAD[stop.id] ?? 0)
    return here
  })
}

/** 路上每一格的地面多高，见 walk-terrain */
export const groundAlong = (stops: readonly Pick<WalkStop, 'id'>[], places: readonly number[]): Ground => groundOf(slopesOf(stops, places))
/** 从第 `x` 格起、`w` 格宽的一件东西，底下那块地多高（东西都摆在平的地方） */
export const baseOf = (ground: Ground, x: number, w: number): number => ground(x + w / 2)

export const artOf = (stop: Pick<WalkStop, 'id' | 'art'>): WalkArt => STOP_ART[stop.id] ?? WALK_ART[stop.art as WalkArtName]
export const signsOf = (stop: Pick<WalkStop, 'id' | 'art'>) => STOP_SIGNS[stop.id] ?? [SIGNS[stop.art as WalkArtName]].flatMap((sign) => (sign ? [sign] : []))

/** 路边的零碎：每一站后半截放一样，让路不空。时期不同，摆的东西不同。 */
export function scenery(stops: readonly Spot[], places: readonly number[]): Thing[] {
  const ground = groundAlong(stops, places)
  const out: Omit<Thing, 'base'>[] = [{ art: 'tree', x: 4 }, { art: 'grass', x: 56 }]
  stops.forEach((stop, i) => {
    const planned = ROADSIDE[stop.id]
    if (planned) { out.push(...planned.map((thing) => ({ art: thing.art, x: places[i] + thing.spot, drives: thing.drives }))); return }
    const { w } = artOf(stop)
    const x = places[i] + HERO + w
    const room = STEP - HERO - w
    out.push({ art: 'grass', x: x + Math.round(room * 0.22) })
    if (room < 28) return
    const year = Number(stop.date.slice(0, 4))
    if (stop.art === 'doorDark') out.push({ art: 'lampDark', x: x + 14 })
    else if (year >= 2015 && year < 2025) out.push({ art: 'lamp', x: x + 14 })
    else if (i < stops.length - 1) out.push({ art: 'tree', x: x + 8 })
  })
  const end = places.at(-1) ?? START
  out.push({ art: 'grass', x: end + 176 }, { art: 'lamp', x: end + EXIT - 9 }, { art: 'slimeJar', x: end + EXIT + 86 }, { art: 'tree', x: end + EXIT + 112 })
  return out.map((thing) => ({ ...thing, base: baseOf(ground, thing.x, WALK_ART[thing.art].w) }))
}

export function placedProps(stops: readonly Pick<WalkStop, 'id'>[], places: readonly number[]): PlacedProp[] {
  const ground = groundAlong(stops, places)
  return PROPS.flatMap((prop) => {
    const index = stops.findIndex((stop) => stop.id === prop.stop)
    const [x, { w }] = [(places[index] ?? 0) + prop.spot, prop.looks[0]]
    return index < 0 ? [] : [{ ...prop, x, w, base: baseOf(ground, x, w) }]
  })
}

/** 艾瑞克被抱着，或者放在了路上第几格（`x` 是左边那一格；没动过是空的） */
export type Pal = { readonly held: boolean; readonly x: number | null }
export const PAL_HOME: Pal = { held: false, x: null }
export function withPal(props: readonly PlacedProp[], pal: Pal, ground: Ground): readonly PlacedProp[] {
  if (pal.held) return props.filter((prop) => prop.id !== PAL)
  const { x } = pal
  return x === null ? props : props.map((prop) => (prop.id === PAL ? { ...prop, x, base: baseOf(ground, x, prop.w) } : prop))
}

/** 那辆出租车开过去了：停在堵着的地方（见 walk-taxi） */
export const withCab = (props: readonly PlacedProp[], hired: boolean): readonly PlacedProp[] => (hired ? props.map((prop) => (prop.id === TAXI.id ? { ...prop, x: prop.x + TAXI.far } : prop)) : props)

/** 牌子有多宽：一个汉字 6 格，字母数字算半个 */
const PLATE = 6
const wide = (words: string) => [...words].reduce((sum, char) => sum + (char.charCodeAt(0) < 256 ? 0.5 : 1), 0) * PLATE
const plate = (id: string, middle: number, top: number, words: string): Ledge => ({ id, from: middle - wide(words) / 2 - 1, to: middle + wide(words) / 2 + 1, top })
const standOn = (id: string, art: WalkArt, x: number, lift = 0): Ledge[] => topsOf(art).map((one) => ({ id, from: x + one.from, to: x + one.to, top: lift + one.top }))

/** 一直在那儿的：每一站的主角和招牌、路边的东西、大周城里自己记着的台子、尽头的书桌 */
export function steadyLedges(stops: readonly Spot[], places: readonly number[], things: readonly Thing[], words: (id: string) => string): Ledge[] {
  const end = places.at(-1) ?? START
  const ground = groundAlong(stops, places)
  /** 摆在坡上、台地上的，连同脚下那块地一起算高 */
  const on = (x: number, w: number, ledges: readonly Ledge[]): Ledge[] => { const base = baseOf(ground, x, w); return ledges.map((one) => ({ ...one, top: one.top + base })) }
  return [
    ...stops.flatMap((stop, i) => {
      const own = LEDGES[stop.id]
      if (own) return own.map((one) => ({ ...one, from: places[i] + one.from, to: places[i] + one.to }))
      const art = artOf(stop)
      return [...on(places[i] + HERO, art.w, [
        ...standOn(`stop:${stop.id}`, art, places[i] + HERO),
        ...signsOf(stop).filter((sign) => !sign.on).map((sign) => plate(`sign:${stop.id}`, places[i] + HERO + sign.x, art.h - sign.y, words(sign.text))),
      ]), ...PIECES.filter((piece) => piece.stop === stop.id).flatMap((piece) => on(places[i] + piece.spot, piece.art.w, standOn(`piece:${stop.id}`, piece.art, places[i] + piece.spot, piece.lift)))]
    }),
    ...things.flatMap((thing, i) => standOn(`thing:${i}`, WALK_ART[thing.art], thing.x + (thing.drives ?? 0), thing.base)),
    // 屋顶上立着的大字
    ...stops.flatMap((stop, i) => (ROADSIDE[stop.id] ?? []).flatMap((thing) => (thing.signs ?? []).filter((sign) => sign.dy <= 0).map((sign) => ({
      id: `roof:${sign.text}`, from: places[i] + thing.spot + sign.dx, to: places[i] + thing.spot + sign.dx + wide(words(sign.text)) * 2, top: WALK_ART[thing.art].h - sign.dy,
    })))),
    ...stops.flatMap((stop, i) => (SLIMES[stop.id] ?? []).filter((one) => one.art === 'slimeAsleep').map((one) => ({ id: `slime:${stop.id}`, from: places[i] + one.spot + 3, to: places[i] + one.spot + WALK_ART.slimeAsleep.w - 3, top: WALK_ART.slimeAsleep.h - 1 }))),
    ...standOn('time-desk', WALK_ART.timeDesk, end + EXIT + DESK_AT),
    ...standOn('start-sign', WALK_ART.sign, START + 14),
  ]
}

/** 路边那些东西会变样子，站得住的地方跟着变；吃完的、顶碎的就没有了 */
export function propLedges(props: readonly PlacedProp[], looks: Readonly<Record<string, number>>, words: (id: string) => string): Ledge[] {
  return props.flatMap((prop) => {
    const look = looks[prop.id] ?? 0
    if (gone(prop, looks)) return []
    const [lift, art] = [prop.base + (prop.lift ?? 0), prop.looks[look]]
    // 顶得到的箱子，上面冒出来的东西不算，站在箱子面上
    const tops = prop.bonk ? [{ id: `prop:${prop.id}`, from: prop.x, to: prop.x + prop.w, top: lift + 14 }]
      : prop.tops ? prop.tops.map((one) => ({ id: `prop:${prop.id}`, from: prop.x + one.from, to: prop.x + one.to, top: lift + one.top })) : standOn(`prop:${prop.id}`, art, prop.x, lift)
    return [...tops, ...(prop.signs ?? []).filter((sign) => sign.plate && sign.y < 0 && (sign.look === undefined || sign.look === look) && look >= (sign.from ?? 0)).map((sign) => plate(`prop:${prop.id}`, prop.x + sign.x, lift + art.h - sign.y, words(sign.text)))]
  })
}

/** 那样东西已经吃完了 */
export const gone = (prop: { id: string; eaten?: true; looks: readonly unknown[] }, looks: Readonly<Record<string, number>>) => prop.eaten === true && (looks[prop.id] ?? 0) === prop.looks.length - 1

export function skinBoxAt(stops: readonly Pick<WalkStop, 'id'>[], places: readonly number[]): number | null {
  const i = stops.findIndex((stop) => stop.id === SKIN_BOX.stop)
  return i < 0 ? null : places[i] + SKIN_BOX.spot
}

/** 看不见的箱子，在路上的第几格；`lift` 已经连脚下的地一起算了 */
export const hiddenBlocks = (stops: readonly Pick<WalkStop, 'id'>[], places: readonly number[]): (HiddenBlock & { x: number })[] => HIDDEN.flatMap((one) => {
  const i = stops.findIndex((stop) => stop.id === one.stop)
  if (i < 0) return []
  const x = places[i] + one.spot
  return [{ ...one, x, lift: one.lift + groundAlong(stops, places)(x + 7) }]
})

export function roadBlocks(props: readonly PlacedProp[], boxAt: number | null): Block[] {
  return [
    ...props.flatMap((prop) => (prop.bonk && prop.lift ? [{ id: prop.id, from: prop.x, to: prop.x + prop.w, bottom: prop.base + prop.lift }] : [])),
    ...(boxAt === null ? [] : [{ id: BOX, from: boxAt - WALK_ART.skinBox.w / 2, to: boxAt + WALK_ART.skinBox.w / 2, bottom: SKIN_BOX.lift }]),
  ]
}

export const boxLedge = (boxAt: number | null): Ledge[] => (boxAt === null ? [] : [{ id: BOX, from: boxAt - WALK_ART.skinBox.w / 2, to: boxAt + WALK_ART.skinBox.w / 2, top: SKIN_BOX.lift + WALK_ART.skinBox.h }])

/** 史莱姆踩一下会把人弹起来，睡着的那只不弹 */
export const roadBouncy = (stops: readonly Pick<WalkStop, 'id'>[], places: readonly number[]): Bouncy[] => stops.flatMap((stop, i) => (SLIMES[stop.id] ?? []).flatMap((slime, n) => (slime.art === 'slimeAsleep' ? [] : [{
  id: `${stop.id}-${n}`, from: places[i] + slime.spot + 2, to: places[i] + slime.spot + WALK_ART[slime.art].w - 2, top: WALK_ART[slime.art].h,
}])))
