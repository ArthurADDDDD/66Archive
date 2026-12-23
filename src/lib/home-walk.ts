import type { ResolvedAct, ResolvedBeat } from './narrative'
import type { TripStop } from './tunnel'
import type { WalkArtName } from './walk-art'

/**
 * 首页的那条路：从 2010 年的书桌走到现在，一路遇到的都是具体的一件事。
 *
 * 首屏的原则没有变——只有人和记忆，没有场次、天数、时长这类「结算她做了多少」的数字。
 * 挑哪几件是编辑判断：能让没见过她的人想认识她，也让她自己看到会笑一下的。
 * 日期、标题、配图、链接取自大事件的同一张卡；正文这里另有一份短的（`home-stop-*`），大事件页上还是原来的长文。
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
  /** 这里另有一份更短的字时：SITE_COPY.texts 的 id，没有就用上面大事件那份 */
  words: { title?: string; body?: string }
}

/** `cover`：大事件那张卡没有配图时，对话框里用的图。`title`、`body`：这里自己的字，短到手机上三行放得下。 */
const STOPS: readonly { id: string; art: WalkArtName; cover?: string; title?: string; body?: string }[] = [
  { id: 'first-video-chronicle', art: 'desk', body: 'home-stop-first-video' },
  { id: 'journey-video-2013', art: 'dune', body: 'home-stop-journey' },
  { id: 'door-156277', art: 'door', body: 'home-stop-door' },
  { id: 'xinling-first', art: 'mailbox', body: 'home-stop-xinling' },
  { id: 'darksouls-3', art: 'bonfire' },
  { id: 'brother-first', art: 'birthday', body: 'home-stop-brother' },
  { id: 'dazhou-mc', art: 'castle', body: 'home-stop-dazhou', title: 'home-stop-dazhou-title' },
  { id: 'zhushi-ji', art: 'clinic', body: 'home-stop-jieshi' },
  { id: 'shishizi', art: 'lion', body: 'home-stop-lion' },
  { id: 'kemu-2', art: 'car', body: 'home-stop-kemu' },
  { id: 'double-mode', art: 'arch', body: 'home-stop-double' },
  { id: 'see-you-around', art: 'doorDark', body: 'home-stop-bye' },
  { id: 'back-again', art: 'doorAgain', body: 'home-stop-again' },
  { id: 'duoduo-lail', art: 'pram', cover: '/images/home/duoduo.jpg' },
  { id: 'back-maple', art: 'maple', body: 'home-stop-maple' },
]

/** 某张卡在大事件里没了就跳过那一站，不拿别的顶上。 */
export function homeWalkStops(acts: readonly ResolvedAct[], colorOf: (beat: ResolvedBeat) => string): WalkStop[] {
  const byId = new Map(acts.flatMap((act) => act.beats).map((beat) => [beat.id, beat]))
  return STOPS.flatMap(({ id, art, cover, title, body }) => {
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
      words: { ...(title ? { title } : {}), ...(body ? { body } : {}) },
    }]
  })
}

/**
 * 时光隧道里飞过的回忆，从现在往回排。大多有几秒她的画面（trip-clips.ts），小时候的那几段是画出来的小剧场（trip-scenes.ts）。
 * 标题取自大事件；`date` 和 `own` 是大事件里没有卡片的，字写在 SITE_COPY.texts。小时候那几段是后来在直播里讲起的，不写讲它的日期。
 * 第一幕已经有的站（壮壮第一次来、2024 年回来）这里不重复。
 */
const TRIP: readonly { id: string; date?: string; undated?: true; own?: true }[] = [
  { id: 'ocarina-remake-launch' },
  { id: 'postpartum' },
  { id: 'split-fiction-2025' },
  { id: 'black-myth-era' },
  { id: 'anniversary-2023-eight-years' },
  { id: 'wedding-2022', date: '2022.11' },
  { id: 'birthday-2022-pikachu' },
  { id: 'anniversary-2022-warm-wind' },
  { id: 'number-723' },
  { id: 'kuanian-2020' },
  { id: 'jump-king' },
  { id: 'spring-dance-2019', date: '2019.06' },
  { id: 'anniversary-2018-gala' },
  { id: 'getting-over-it' },
  { id: 'birthday-2017-dazhou-song' },
  { id: 'morimi-2017' },
  { id: 'geometry-dash-2017' },
  { id: 'binge-game' },
  { id: 'tsinghua-arch' },
  { id: 'maplestory-memory', undated: true },
  { id: 'nes-night', own: true },
  { id: 'apricot-yard', own: true },
]

export function homeTripStops(acts: readonly ResolvedAct[], colorOf: (beat: Pick<ResolvedBeat, 'date' | 'storyYear'>) => string): TripStop[] {
  const byId = new Map(acts.flatMap((act) => act.beats).map((beat) => [beat.id, beat]))
  return TRIP.flatMap(({ id, date, undated, own }) => {
    if (own) return [{ id, date: null, color: colorOf({ date: '2010' }), title: '', body: null }]
    if (date) return [{ id, date, color: colorOf({ date }), title: '', body: null }]
    const beat = byId.get(id)
    return beat ? [{ id, date: undated ? null : beat.date, color: colorOf(undated ? { date: '2010' } : beat), title: beat.title, body: beat.body?.trim() || null }] : []
  })
}
