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
/** `plot`、`kit` 是大周那几站，画在 walk-dazhou；`licence` 在 walk-licence；`pier` 在 walk-boat，`cairn` 在 walk-pot，`house` 在 walk-isle，`clans`、`orbis`、`gate` 在 maple-art */
export type StopArt = WalkArtName | 'banner' | 'plot' | 'kit' | 'licence' | 'pier' | 'cairn' | 'house' | 'clans' | 'orbis' | 'gate'

export type WalkStop = {
  id: string
  art: StopArt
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

/** `cover`：对话框里用的图；大事件那张卡没有配图、或者配的不是这件事时才写。`title`、`body`：这里自己的字，短到手机上三行放得下。
 * `own`：大事件里没有这张卡，日期和链接写在这儿。 */
export const STOPS: readonly { id: string; art: StopArt; cover?: string; title?: string; body?: string; own?: { date: string; href: string } }[] = [
  { id: 'first-video-chronicle', art: 'desk', body: 'home-stop-first-video' },
  { id: 'journey-video-2013', art: 'dune', body: 'home-stop-journey' },
  { id: 'door-156277', art: 'door', body: 'home-stop-door' },
  { id: 'xinling-first', art: 'mailbox', body: 'home-stop-xinling' },
  { id: 'dazhou-formed', art: 'plot', cover: '/gallery/photos/g55-t2015_221.thumb.jpg', title: 'home-stop-plot-title', body: 'home-stop-plot', own: { date: '2015.07.28', href: '/e/2015-07-28-live-01/' } },
  { id: 'darksouls-3', art: 'bonfire' },
  // 出处见 walk-builder
  { id: 'dq-builders', art: 'banner', title: 'home-stop-builder-title', body: 'home-stop-builder', cover: 'https://i0.hdslb.com/bfs/archive/2ae0bc31298bb99c3b69f8e0f7be0a53ef3c1b50.jpg@480w_300h_1c.webp', own: { date: '2016.05.10', href: '/e/2016-05-10-live-01/' } },
  { id: 'dazhou-revival-2016', art: 'kit', cover: '/gallery/photos/g55-f20160629_live-01_01.thumb.jpg', body: 'home-stop-kit' },
  { id: 'brother-first', art: 'birthday', body: 'home-stop-brother' },
  // 水路那一段，日期和她说的话见 walk-boat；配图是 BV1Lx41127qP P1 49:55 把它钓上来的那一刻
  { id: 'cat-fishing', art: 'pier', title: 'home-stop-fishing-title', body: 'home-stop-fishing', cover: '/images/home/moga.jpg', own: { date: '2017.02.11', href: '/e/2017-02-11-live-01/' } },
  { id: 'dazhou-mc', art: 'castle', body: 'home-stop-dazhou', title: 'home-stop-dazhou-title' },
  { id: 'getting-over-it', art: 'cairn', cover: '/gallery/photos/g55-bc20171117_BV1vx411L7k1.thumb.jpg' },
  { id: 'zhushi-ji', art: 'clinic', body: 'home-stop-jieshi' },
  { id: 'shishizi', art: 'lion', body: 'home-stop-lion' },
  // 出处见 walk-isle
  { id: 'animal-crossing', art: 'house', title: 'home-stop-isle-title', body: 'home-stop-isle', cover: 'https://i0.hdslb.com/bfs/archive/9855e543a4b83dc599ea2b26fba2daeea8ee9152.png@480w_300h_1c.webp', own: { date: '2020.03.22', href: '/e/2020-03-22-live-01/' } },
  { id: 'kemu-2', art: 'car', body: 'home-stop-kemu' },
  // 日期和出处见 walk-licence
  { id: 'licence', art: 'licence', cover: '/gallery/photos/2022-03-31_1357_706249_01.thumb.jpg', title: 'home-stop-licence-title', body: 'home-stop-licence', own: { date: '2022.03.31', href: '/e/2022-04-01-live-01/' } },
  { id: 'double-mode', art: 'arch', body: 'home-stop-double' },
  { id: 'see-you-around', art: 'doorDark', body: 'home-stop-bye' },
  { id: 'back-again', art: 'doorAgain', body: 'home-stop-again' },
  { id: 'duoduo-lail', art: 'pram', cover: '/images/home/duoduo.jpg' },
  { id: 'back-maple', art: 'maple', body: 'home-stop-maple' },
  // 冒险岛后来的三段：建家族、合成联盟；开了新地图；十二月打扎昆（见 maple-art、maple-crowd）
  { id: 'maple-alliance', art: 'clans', body: 'home-stop-alliance' },
  { id: 'maple-orbis', art: 'orbis', body: 'home-stop-orbis' },
  { id: 'zakum-raid', art: 'gate', body: 'home-stop-raid' },
]

/** 某张卡在大事件里没了就跳过那一站，不拿别的顶上。 */
export function homeWalkStops(acts: readonly ResolvedAct[], colorOf: (beat: Pick<ResolvedBeat, 'date' | 'storyYear'>) => string): WalkStop[] {
  const byId = new Map(acts.flatMap((act) => act.beats).map((beat) => [beat.id, beat]))
  // 雪地、废矿区一路铺到扎昆门口：最后那张卡没了，这一段也不要，不然场子会落在坡上
  const whole = byId.has('zakum-raid')
  return STOPS.filter(({ id }) => id !== 'maple-orbis' || whole).flatMap(({ id, art, cover, title, body, own }) => {
    const words = { ...(title ? { title } : {}), ...(body ? { body } : {}) }
    if (own) return [{ id, art, date: own.date, color: colorOf({ date: own.date }), kicker: null, title: '', body: null, href: own.href, external: false, cover: cover ?? null, words }]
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
      cover: cover ?? beat.cover ?? null,
      words,
    }]
  })
}

/**
 * 时光隧道里飞过的回忆，从现在往回排。大多有几秒她的画面（trip-clips.ts），小时候的那几段是画出来的小剧场（trip-scenes.ts）。
 * 标题取自大事件；`date` 和 `own` 是大事件里没有卡片的，字写在 SITE_COPY.texts。小时候那几段是后来在直播里讲起的，不写讲它的日期。
 * 第一幕已经有的站（壮壮第一次来、2024 年回来）这里不重复；抡大锤两边都有：路上能自己爬一遍，这里是当时的画面。
 */
export const TRIP: readonly { id: string; date?: string; undated?: true; own?: true }[] = [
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
  { id: 'school-tan', own: true },
  { id: 'maplestory-memory', undated: true },
  { id: 'count-fingers', own: true },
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
