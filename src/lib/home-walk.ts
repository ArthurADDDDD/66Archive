import type { ResolvedAct, ResolvedBeat } from './narrative'
import type { TripStop } from './tunnel'
import type { WalkArtName } from './walk-art'

/**
 * 首页的那条路：从 2010 年的书桌走到现在，一路遇到的都是具体的一件事。
 *
 * 首屏的原则没有变——只有人和记忆，没有场次、天数、时长这类「结算她做了多少」的数字。
 * 挑哪几件是编辑判断：能让没见过她的人想认识她，也让她自己看到会笑一下的。
 * 文字直接取自大事件的同一张卡（后台改了那边，下次构建这里跟着变），不另写一份。
 */
export type WalkStop = {
  id: string
  art: WalkArtName
  date: string
  color: string
  kicker: string | null
  title: string
  body: string | null
  href: string | null
  external: boolean
  cover: string | null
}

/** `cover`：大事件那张卡没有配图时，对话框里用的图。 */
const STOPS: readonly { id: string; art: WalkArtName; cover?: string }[] = [
  { id: 'first-video-chronicle', art: 'desk' },
  { id: 'journey-video-2013', art: 'dune' },
  { id: 'door-156277', art: 'door' },
  { id: 'xinling-first', art: 'mailbox' },
  { id: 'darksouls-3', art: 'bonfire' },
  { id: 'brother-first', art: 'birthday' },
  { id: 'dazhou-mc', art: 'castle' },
  { id: 'zhushi-ji', art: 'clinic' },
  { id: 'shishizi', art: 'lion' },
  { id: 'kemu-2', art: 'car' },
  { id: 'double-mode', art: 'arch' },
  { id: 'see-you-around', art: 'doorDark' },
  { id: 'back-again', art: 'doorAgain' },
  { id: 'duoduo-lail', art: 'pram', cover: '/images/home/duoduo.jpg' },
  { id: 'back-maple', art: 'maple' },
]

/** 某张卡在大事件里没了就跳过那一站，不拿别的顶上。 */
export function homeWalkStops(acts: readonly ResolvedAct[], colorOf: (beat: ResolvedBeat) => string): WalkStop[] {
  const byId = new Map(acts.flatMap((act) => act.beats).map((beat) => [beat.id, beat]))
  return STOPS.flatMap(({ id, art, cover }) => {
    const beat = byId.get(id)
    if (!beat) return []
    return [{
      id,
      art,
      date: beat.date,
      color: colorOf(beat),
      kicker: beat.kicker ?? null,
      title: beat.title,
      body: beat.body?.trim() || null,
      href: beat.href,
      external: beat.external,
      cover: beat.cover ?? cover ?? null,
    }]
  })
}

/**
 * 时光隧道里飞过的回忆：都是路上没走到的那些事，同样取自大事件，从现在往回排（画在 tunnel-art.ts，键是同一个 id）。
 * 小时候那一段是后来在直播里讲起的，不写讲它的日期。
 */
const TRIP: readonly { id: string; undated?: true }[] = [
  { id: 'ocarina-remake-launch' },
  { id: 'feeding-milk' },
  { id: 'split-fiction-2025' },
  { id: 'black-myth-era' },
  { id: 'anniversary-2023-eight-years' },
  { id: 'kuanian-2020' },
  { id: 'jump-king' },
  { id: 'nasdaq' },
  { id: 'celeste-chronicle' },
  { id: 'getting-over-it' },
  { id: 'first-chicken-2017' },
  { id: 'morimi-2017' },
  { id: 'geometry-dash-2017' },
  { id: 'anniversary-2016-live' },
  { id: 'taiwan-2013' },
  { id: 'tsinghua-arch' },
  { id: 'maplestory-memory', undated: true },
]

export function homeTripStops(acts: readonly ResolvedAct[], colorOf: (beat: ResolvedBeat) => string): TripStop[] {
  const byId = new Map(acts.flatMap((act) => act.beats).map((beat) => [beat.id, beat]))
  return TRIP.flatMap(({ id, undated }) => {
    const beat = byId.get(id)
    return beat ? [{ id, date: undated ? null : beat.date, color: colorOf(beat), title: beat.title, body: beat.body?.trim() || null }] : []
  })
}
