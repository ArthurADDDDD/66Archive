/**
 * 首页那条路的地形：每样东西都摆在平地上；坡和坡不叠；每个顶都跳得上去；从头走到尾哪儿也不会卡住。
 * 台子、地面都用路上真正在用的那一份（walk-road、walk-terrain）。
 */
import assert from 'node:assert/strict'
import { STOPS } from '../src/lib/home-walk'
import { SITE_COPY } from '../src/lib/site-copy'
import { WALK_ART } from '../src/lib/walk-art'
import { PIECES } from '../src/lib/walk-dazhou'
import { FANS, BACK_DOOR } from '../src/lib/walk-doors'
import { advance, press, standing, stepOff, tread, type Ledge, type LeapWorld } from '../src/lib/walk-leap'
import { DEBUTS, ESCORTS, FAMILY, MEETS, SLIMES } from '../src/lib/walk-play'
import { POT_REST, POT_ROAD } from '../src/lib/walk-pot'
import * as road from '../src/lib/walk-road'
import { slopesOf, waterOf } from '../src/lib/walk-terrain'

const words = (id: string) => SITE_COPY.texts.find((one) => one.id === id)?.text ?? id
/** 路边默认摆什么要看年份；没写在 STOPS 里的几站按大事件的日子补上 */
const YEARS: Readonly<Record<string, string>> = { 'first-video-chronicle': '2010', 'journey-video-2013': '2013', 'see-you-around': '2023', 'back-again': '2024', 'duoduo-lail': '2025', 'back-maple': '2026', 'maple-alliance': '2026', 'maple-orbis': '2026', 'zakum-raid': '2026' }
const stops = STOPS.map((stop) => ({ id: stop.id, art: stop.art, date: stop.own?.date ?? YEARS[stop.id] ?? '2017' }))
const places = road.placesOf(stops)
const at = (id: string) => { const i = stops.findIndex((stop) => stop.id === id); assert.ok(i >= 0, `没有这一站：${id}`); return places[i] }
const ground = road.groundAlong(stops, places)
const things = road.scenery(stops, places)
const props = road.placedProps(stops, places)
const box = road.skinBoxAt(stops, places)
const end = places[places.length - 1] + road.EXIT

/* 坡 */
const slopes = slopesOf(stops, places)
slopes.forEach(({ soil, from, heights }, i) => {
  const next = slopes[i + 1]
  assert.ok(heights.every((high) => high >= 0 && Number.isFinite(high)), `${soil} 有一格不是数`)
  if (next) assert.ok(from + heights.length <= next.from, `${soil} 和后面的 ${next.soil} 叠在一起`)
})

/* 摆东西的地方是平的 */
const uneven: string[] = []
const flat = (name: string, x: number, w: number, high?: number) => {
  const here = Array.from({ length: Math.ceil(w) }, (_, i) => ground(x + i + 0.5))
  if (!here.every((one) => one === here[0])) uneven.push(`${name} 底下不平：${[...new Set(here)].join("、")}`)
  else if (high !== undefined && here[0] !== high) uneven.push(`${name} 得放在路面上`)
}
stops.forEach((stop, i) => flat(`站 ${stop.id}`, places[i] + road.HERO, road.artOf(stop).w))
things.forEach((thing) => flat(`路边 ${thing.art} ${thing.x}`, thing.x, WALK_ART[thing.art].w))
props.filter((prop) => !prop.lift).forEach((prop) => flat(`东西 ${prop.id}`, prop.x, prop.w))
// 出租车开过去停下的地方
road.withCab(props, true).filter((prop) => prop.id === 'taxi').forEach((prop) => flat('开过去的出租车', prop.x, prop.w, 0))
PIECES.filter((piece) => !piece.lift).forEach((piece) => flat(`大件 ${piece.stop}`, at(piece.stop) + piece.spot, piece.art.w))
;[...FAMILY, ...ESCORTS, ...MEETS].forEach((one) => flat(`人 ${one.who}`, at(one.stop) + one.spot - 6, 12))
// 这几样没算脚下的地有多高，只能放在路面上
Object.entries(SLIMES).forEach(([id, all]) => all.forEach((slime) => flat(`史莱姆 ${id}`, at(id) + slime.spot, WALK_ART[slime.art].w, 0)))
DEBUTS.forEach((one) => flat(`牌子 ${one.text}`, at(one.stop) + one.spot - 4, 8, 0))
FANS.forEach((fan) => flat(`粉丝 ${fan.spot}`, at(BACK_DOOR) + fan.spot, fan.art.w, 0))
if (box !== null) flat('皮套箱子', box - 7, 14, 0)
flat('罐子', at(POT_ROAD.stop) + POT_REST.before, 18, 0)
flat('罐子（翻过山）', at(POT_ROAD.stop) + POT_REST.after, 18, 0)
assert.deepEqual(uneven, [])
const lake = waterOf(stops, places)
assert.ok(lake && lake.to - lake.from > 100, '水面太短')
for (const thing of [...things.map((one) => ({ x: one.x, w: WALK_ART[one.art].w })), ...props]) assert.ok(thing.x + thing.w <= lake.from || thing.x >= lake.to, `水里有东西：${thing.x}`)

/* 从头走到尾，再走回来：一格一格地走，永远走得过去 */
const ledges: Ledge[] = [...road.steadyLedges(stops, places, things, words), ...road.propLedges(props, {}, words), ...road.propLedges(road.withCab(props, true).filter((prop) => prop.id === 'taxi'), {}, words), ...road.boxLedge(box)]
const world: LeapWorld = { ground, ledges, blocks: [], bouncy: road.roadBouncy(stops, places) }
const PACE = 42
let falls = 0
for (const way of [1, -1]) {
  let x = way > 0 ? road.START : end
  const leap = { ...standing(), y: ground(x) }
  while (way > 0 ? x < end : x > road.START) {
    x += (way * PACE) / 60
    if (leap.airborne) advance(leap, 1 / 60, x, world)
    else if (!stepOff(leap, x) && tread(leap, ground(x)) === 'fell') falls++
    assert.ok(leap.airborne || leap.y >= ground(x), `走到 ${x} 陷进地里了`)
  }
  while (leap.airborne) advance(leap, 1 / 60, x, world)
  assert.equal(leap.y, ground(x))
}
assert.ok(falls >= 1 && falls < 30, `走一个来回掉了 ${falls} 次`)

/* 每个顶都上得去：从地上、从已经上去的地方，各种起跳点、方向、按多久、第二下的时机都试一遍 */
const got = new Set<number>()
const index = new Map(ledges.map((ledge, i) => [ledge, i]))
const tryLeap = (y: number, from: number, way: number, again: number, hold = Infinity) => {
  const leap = { ...standing(), y }
  press(leap)
  let [x, time] = [from, 0]
  while (leap.airborne && time < 6) {
    if (leap.jumps === 1 && time >= again) press(leap)
    if (time >= hold) leap.pressed = false
    x += (way * PACE) / 60
    for (const event of advance(leap, 1 / 60, x, world)) if (event.kind === 'land' && event.ledge) got.add(index.get(event.ledge)!)
    time += 1 / 60
  }
}
let queue: { from: number; to: number; y?: number }[] = Array.from({ length: Math.ceil((end + 8) / 8) }, (_, i) => ({ from: i * 8, to: i * 8 }))
const done = new Set<number>()
while (queue.length) {
  for (const spot of queue) for (let x = spot.from; x <= spot.to; x += Math.max(2, (spot.to - spot.from) / 8)) for (const way of [-1, -0.5, 0, 0.5, 1]) {
    for (const again of [0.2, 0.4, 0.5]) tryLeap(spot.y ?? ground(x), x, way, again)
    // 只轻轻跳一下：上面有顶的矮台子要这样才落得上去
    for (const hold of [0.1, 0.16]) tryLeap(spot.y ?? ground(x), x, way, Infinity, hold)
  }
  const fresh = [...got].filter((i) => !done.has(i))
  fresh.forEach((i) => done.add(i))
  queue = fresh.map((i) => ({ from: ledges[i].from - 2, to: ledges[i].to + 2, y: ledges[i].top }))
}
const missing = ledges.filter((_, i) => !done.has(i))
assert.deepEqual(missing.map((one) => `${one.id} 高 ${one.top}`), [], '有的顶跳不上去')

console.log(`路：${stops.length} 站，${slopes.length} 段坡，${ledges.length} 个落脚的地方，上得去 ${done.size} 个；走一个来回掉下来 ${falls} 次`)
