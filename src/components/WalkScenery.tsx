'use client'

import { memo, type CSSProperties } from 'react'
import type { WalkStop } from '@/lib/home-walk'
import { WALK_ART } from '@/lib/walk-art'
import { LAMPS, seatOf, TREAT, TREATS } from '@/lib/walk-car'
import { FLAG, PIECES, type StopSign } from '@/lib/walk-dazhou'
import { DOORS } from '@/lib/walk-doors'
import { RIDE } from '@/lib/walk-licence'
import { DEBUTS, ROADSIDE, SLIMES, type WalkFind } from '@/lib/walk-play'
import { PAL } from '@/lib/walk-props'
import { artOf, baseOf, signsOf, type PlacedProp, type Thing } from '@/lib/walk-road'
import { TAXI } from '@/lib/walk-taxi'
import type { Ground } from '@/lib/walk-terrain'
import { PixelArt } from './PixelArt'
import { WalkFindIcon } from './WalkFindIcon'
import { FIRST_SIGHT, WalkChassis } from './WalkRides'

/**
 * 路上的摆设。都是「跟谁有关才重画」的小块：她每走到一站、每说一句话，HomeWalk 都要重算一遍，
 * 这几百件东西里通常只有一两件变样，别的不用跟着算。
 *
 * `reach`：路铺到第几格了。服务端和刚打开时只铺眼前这一段，后面的等页面能动了再分几批接上（见 HomeWalk），
 * 首页的 HTML 因此小了一半多。接上来的先带着 `data-far`，不占排版，走近了才放出来（见 lib/walk-sight）。
 */

/** 路面厚几格，名字和年份写在上面（和 globals.css 的 --floor 是同一个数） */
export const FLOOR = 13
/** 底离路面几格；就在路面上的不用写 */
const up = (high: number): CSSProperties => (high ? { bottom: `calc(var(--u) * ${FLOOR + high})` } : {})
const cells = (n: number) => `calc(var(--u) * ${n})`
const dim = (x: number) => (x > FIRST_SIGHT ? '' : undefined)
/** 跳板、鱼丸、一盏盏亮起来的灯都摆在这一站后面 */
const RIDE_STOP = 'licence'
/** 会自己挪地方的几样，不归 walk-sight 管 */
const ROAMS: ReadonlySet<string> = new Set([PAL, RIDE.id, TAXI.id])

type Words = (id: string) => string
type Along = { stops: readonly WalkStop[]; places: readonly number[]; reach: number }

/** 大周的几样大件、塔顶的旗、树和灯、屋顶上的大字。`out`：哪几盏灯被踩灭了；`dark`：斗鱼那扇门关上了 */
export const WalkBackdrop = memo(function WalkBackdrop({ stops, places, ground, things, flag, out, dark, reach, t }: Along & { ground: Ground; things: readonly Thing[]; flag: boolean; out: Readonly<Record<number, true>>; dark: boolean; t: Words }) {
  return (
    <>
      {stops.flatMap((item, i) => PIECES.filter((piece) => piece.stop === item.id && places[i] + piece.spot < reach).map((piece) => <PixelArt key={`${piece.stop}:${piece.spot}`} art={piece.art} data-far={dim(places[i] + piece.spot)} className="walk__thing" style={{ left: cells(places[i] + piece.spot), ...up(baseOf(ground, places[i] + piece.spot, piece.art.w) + (piece.lift ?? 0)) }} />))}
      {stops.flatMap((item, i) => (item.id === FLAG.stop && places[i] < reach ? [places[i] + FLAG.spot] : [])).map((x) => <PixelArt key={x} art={FLAG.art} data-far={dim(x)} className="walk__thing walk__flag" data-up={flag ? '' : undefined} style={{ left: cells(x), '--low': FLAG.low, '--high': FLAG.high } as CSSProperties} />)}
      {things.map((thing, i) => thing.x < reach && (
        <PixelArt
          key={i}
          // 斗鱼的灯，等门关上才灭
          name={thing.art === 'lamp' || thing.art === 'lampDark' ? ((thing.art === 'lampDark' && dark) !== (out[i] ?? false) ? 'lampDark' : 'lamp') : thing.art}
          data-thing={i}
          data-far={dim(thing.x)}
          className="walk__thing"
          style={{ left: cells(thing.x), ...up(thing.base), ...(thing.drives ? { '--drives': thing.drives } : {}) } as CSSProperties}
          {...(thing.drives ? { 'data-drives': '', 'data-at': thing.x } : {})}
        />
      ))}
      {stops.flatMap((item, i) => (places[i] < reach ? ROADSIDE[item.id] ?? [] : []).flatMap((thing) => (thing.signs ?? []).map((sign) => (
        <span key={sign.text} aria-hidden data-far={dim(places[i])} className="walk__sign walk__sign--roof" style={{ left: cells(places[i] + thing.spot + sign.dx), bottom: cells(FLOOR + WALK_ART[thing.art].h - sign.dy - 12), color: sign.color }}>{t(sign.text)}</span>
      ))))}
    </>
  )
})

/** 路边碰得动的一样东西。`low`：放在地上的艾瑞克；`hint`：旁边挂一块「按 E」 */
/** 演过、说过一遍的，远远地先冒三个点 */
export const DOTS = '…'
export const WalkDots = () => <span className="walk__dots"><i /><i /><i /></span>

export const WalkRoadProp = memo(function WalkRoadProp({ prop, look, low, hint, t }: { prop: PlacedProp; look: number; low: boolean; hint: string | null; t: Words }) {
  const roams = ROAMS.has(prop.id)
  return (
    <span data-prop={prop.id} data-roams={roams ? '' : undefined} data-far={roams ? undefined : dim(prop.x)} aria-hidden className="walk__thing walk__prop px-pick" style={{ left: cells(prop.x), ...up(prop.base + (prop.lift ?? 0)), ...(low ? { zIndex: 2 } : {}) }}>
      {prop.id === RIDE.id ? <><i className="walk__bay" style={{ width: cells(prop.w), height: cells(prop.looks[0].h), '--seat': seatOf(0) } as CSSProperties} /><WalkChassis /></> : <PixelArt art={prop.looks[look]} />}
      {(prop.signs ?? []).map((sign, n) => sign.plate && sign.y < 0 && (sign.look === undefined || sign.look === look) && <i key={`${n}-post`} aria-hidden className="walk__post" style={{ left: cells(sign.x), top: cells(sign.y) }} />)}
      {(prop.signs ?? []).map((sign, n) => (sign.look === undefined || sign.look === look) && look >= (sign.from ?? 0) && <span key={n} aria-hidden className={`walk__sign ${sign.plate ? 'walk__sign--plate' : ''} ${sign.left ? 'walk__sign--left' : ''} ${sign.tag ? 'walk__sign--tag' : ''} ${sign.small ? 'walk__sign--small' : ''} ${sign.cover ? 'walk__sign--cover' : ''}`} style={{ left: cells(sign.x), top: cells(sign.y), color: sign.color }}>{t(sign.text)}</span>)}
      {prop.name && <span aria-hidden className="walk__name">{t(prop.name)}</span>}
      {hint && (hint === DOTS ? <WalkDots /> : hint === 'home-walk-again-show' ? <span data-again className="walk__tap walk__again"><b>{t(hint)}</b><kbd>V</kbd></span> : <span className={`walk__tap ${hint === 'home-walk-again-ride' ? 'walk__again' : ''}`}><b>{t(hint)}</b><kbd>E</kbd></span>)}
      {prop.names?.map((one) => <span key={one.text} aria-hidden className="walk__name" style={{ left: cells(one.x) }}>{t(one.text)}</span>)}
    </span>
  )
})

export const WalkSlimes = memo(function WalkSlimes({ stops, places, reach }: Along) {
  return stops.flatMap((item, i) => (places[i] < reach ? SLIMES[item.id] ?? [] : []).map((slime, n) => ({ ...slime, id: `${item.id}-${n}`, x: places[i] + slime.spot }))).map((slime) => (
    <span key={slime.x} data-slime={slime.id} data-far={dim(slime.x)} className="walk__thing px-pick" style={{ left: cells(slime.x) }}><PixelArt name={slime.art} /></span>
  ))
})

/** 兜风那一段：开过去才亮的灯，飘着的鱼丸 */
export const WalkLamps = memo(function WalkLamps({ stops, places, reach }: Along) {
  return stops.flatMap((item, i) => (item.id === RIDE_STOP && places[i] < reach ? [
    ...LAMPS.map((spot) => <span key={`lamp-${spot}`} aria-hidden data-lamp={places[i] + spot} data-far="" className="walk__thing walk__wakes" style={{ left: cells(places[i] + spot) }}><PixelArt name="lampDark" /><PixelArt name="lamp" /></span>),
    ...TREATS.map(({ spot, lift }) => <span key={`treat-${spot}`} aria-hidden data-treat={places[i] + spot} data-lift={lift} data-far="" className="walk__thing walk__treat" style={{ left: cells(places[i] + spot - TREAT.w / 2), bottom: cells(FLOOR + lift), animationDelay: `${-(spot % 5) * 0.16}s` }}><PixelArt art={TREAT} /></span>),
  ] : []))
})

/** 一站的主角，点一下走过去。`bare`：还没铺到这儿，先只有一颗念得出名字的按钮 */
export const WalkStopThing = memo(function WalkStopThing({ item, index, x, base, door, here, popped, bare, t }: { item: WalkStop; index: number; x: number; base: number; door: number | undefined; here: boolean; popped: { name: WalkFind; id: number } | null; bare: boolean; t: Words }) {
  return (
    <button
      type="button"
      data-stop={index}
      data-door={door}
      data-far={dim(x)}
      tabIndex={-1}
      aria-label={`${item.date} ${item.title}`}
      className={`walk__thing px-pick ${here ? 'walk__thing--here' : ''}`}
      style={{ left: cells(x), ...up(base) }}
    >
      {!bare && <PixelArt art={DOORS[item.id]?.[door ?? 0] ?? artOf(item)} />}
      {!bare && signsOf(item).map((sign) => <Sign key={sign.text} sign={sign} words={t} />)}
      {popped && <span key={popped.id} className="walk__pop"><WalkFindIcon name={popped.name} size="calc(var(--u) * 9)" /></span>}
    </button>
  )
})

/** 写在路面上的：壮壮的名字、第一次出现的日子、年份 */
export const WalkMarks = memo(function WalkMarks({ stops, places, at, reach, t }: Along & { at: number; t: Words }) {
  return (
    <>
      {/* 画在背景里的壮壮：第一次来过生日的那晚 */}
      {stops.flatMap((item, i) => (item.art === 'birthday' && places[i] < reach ? [places[i] + 48] : [])).map((x) => (
        <span key={x} aria-hidden data-far={dim(x)} className="walk__name walk__name--ground" style={{ left: cells(x) }}>{t('home-walk-name-zhuang')}</span>
      ))}
      {stops.flatMap((item, i) => DEBUTS.filter((one) => one.stop === item.id && places[i] < reach).map((one) => (
        <span key={one.text} aria-hidden data-far={dim(places[i])} className="walk__debut" style={{ left: cells(places[i] + one.spot), bottom: cells(FLOOR + one.lift) }}><PixelArt name="star" /><b>{one.date}</b>{t(one.text)}</span>
      )))}
      {stops.map((item, i) => {
        const year = item.date.slice(0, 4)
        if (places[i] > reach || stops[i - 1]?.date.startsWith(year)) return null
        return <span key={item.id} aria-hidden data-far={dim(places[i])} className="walk__year" style={{ left: cells(places[i] + 10), color: i === at ? item.color : 'rgb(var(--c-muted))' }}>{year}</span>
      })}
    </>
  )
})

/** 一站的招牌：一块钉在杆子上的木牌，或者直接写在那件东西身上。 */
function Sign({ sign, words }: { sign: StopSign; words: Words }) {
  const place = { left: cells(sign.x), top: cells(sign.y) }
  if (sign.on) return <span aria-hidden className="walk__sign" style={{ ...place, color: sign.on }}>{words(sign.text)}</span>
  return (
    <>
      {sign.y < 0 && <i aria-hidden className="walk__post" style={place} />}
      <span aria-hidden className="walk__sign walk__sign--plate" style={place}>{words(sign.text)}</span>
    </>
  )
}
