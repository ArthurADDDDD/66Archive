import type { SpriteName } from './pixel-art'
import { SITE_COPY } from './site-copy'
import { LINES, QUIZ, type WalkLine } from './walk-play'
import { PROPS } from './walk-props'
import { LEGS, TAXI } from './walk-taxi'

/**
 * 小游戏的「剧本」：每一场在哪一章、哪一站。给后台「现场编辑」用（见 live-edit-session），普通访客不会下载。
 *
 * 一场 = `SITE_COPY.texts` 里的一个分组（名字以「小游戏」开头），有哪几句、按什么顺序，都以那边的登记为准，
 * 这里只补上「画面该跳到哪儿」。加了新的分组却没写在这儿，`npm run test:live-script` 会拦下来。
 */
export type SceneSpot =
  /** 那条路上：站在这一站，再往前 `spot` 格 */
  | { stop: string; spot?: number }
  /** 时光机里停在这一段；空字符串是刚进去 */
  | { trip: string }
  /** 六六夜空 */
  | { hill: true }

export type LiveScene = { id: string; chapter: 1 | 2 | 3; title: string; spot: SceneSpot; texts: string[] }

const CHAPTERS = { 小游戏一: 1, 小游戏二: 2, 小游戏三: 3 } as const

export const SCENE_SPOTS: Record<string, SceneSpot> = {
  '小游戏一 · 按钮和提示': { stop: 'first-video-chronicle', spot: -60 },
  '小游戏一 · 一起走的人': { stop: 'back-maple' },
  '小游戏一 · 2010 书桌': { stop: 'first-video-chronicle' },
  '小游戏一 · 2013 风之旅人': { stop: 'journey-video-2013' },
  '小游戏一 · 2015 斗鱼开播': { stop: 'door-156277' },
  '小游戏一 · 2015 心灵砒霜': { stop: 'xinling-first' },
  '小游戏一 · 2015 大周': { stop: 'dazhou-formed' },
  '小游戏一 · 2016 黑暗之魂': { stop: 'darksouls-3' },
  '小游戏一 · 2016 创世小玩家': { stop: 'dq-builders', spot: 39 },
  '小游戏一 · 2016 复兴大周': { stop: 'dazhou-revival-2016' },
  '小游戏一 · 2016 壮壮来了': { stop: 'brother-first' },
  '小游戏一 · 2017 小猫钓鱼': { stop: 'cat-fishing' },
  '小游戏一 · 2017 寻找霹雳侠': { stop: 'cat-fishing', spot: 300 },
  '小游戏一 · 2017 大周城门': { stop: 'dazhou-mc' },
  '小游戏一 · 2017 导师和三本书': { stop: 'dazhou-mc', spot: 379 },
  '小游戏一 · 2017 掘地求生': { stop: 'getting-over-it' },
  '小游戏一 · 2018 结石记：打车去医院': { stop: 'zhushi-ji' },
  '小游戏一 · 2018 结石记：医院里跑腿': { stop: 'zhushi-ji', spot: 228 + TAXI.road },
  '小游戏一 · 2018 结石记：大夫': { stop: 'zhushi-ji', spot: 560 + TAXI.road },
  '小游戏一 · 2018 石狮子': { stop: 'shishizi' },
  '小游戏一 · 2020 动森': { stop: 'animal-crossing' },
  '小游戏一 · 2020 科目二': { stop: 'kemu-2' },
  '小游戏一 · 2022 拿到驾照': { stop: 'licence' },
  '小游戏一 · 2022 双人模式': { stop: 'double-mode' },
  '小游戏一 · 2023 最后一场': { stop: 'see-you-around' },
  '小游戏一 · 2024 抖音开播': { stop: 'back-again' },
  '小游戏一 · 2025 朵朵': { stop: 'duoduo-lail' },
  '小游戏一 · 2026 回冒险岛': { stop: 'back-maple' },
  '小游戏一 · 2026 家族联盟': { stop: 'maple-alliance' },
  '小游戏一 · 2026 新地图': { stop: 'maple-orbis' },
  '小游戏一 · 2026 打扎昆': { stop: 'zakum-raid' },
  '小游戏二 · 按钮和牌子': { trip: '' },
  '小游戏二 · 2026 时之笛': { trip: 'ocarina-remake-launch' },
  '小游戏二 · 2025 产后首播': { trip: 'postpartum' },
  '小游戏二 · 2025 双影奇境': { trip: 'split-fiction-2025' },
  '小游戏二 · 2024 黑神话': { trip: 'black-myth-era' },
  '小游戏二 · 2023 八周年': { trip: 'anniversary-2023-eight-years' },
  '小游戏二 · 2022 婚礼': { trip: 'wedding-2022' },
  '小游戏二 · 2022 生日': { trip: 'birthday-2022-pikachu' },
  '小游戏二 · 2022 暖风': { trip: 'anniversary-2022-warm-wind' },
  '小游戏二 · 2021 七二三': { trip: 'number-723' },
  '小游戏二 · 2020 跨年': { trip: 'kuanian-2020' },
  '小游戏二 · 2019 跳舞': { trip: 'spring-dance-2019' },
  '小游戏二 · 2018 三周年': { trip: 'anniversary-2018-gala' },
  '小游戏二 · 2017 生日': { trip: 'birthday-2017-dazhou-song' },
  '小游戏二 · 2017 京都': { trip: 'morimi-2017' },
  '小游戏二 · 2017 几何冲刺': { trip: 'geometry-dash-2017' },
  '小游戏二 · 2010 变态人生大冒险': { trip: 'binge-game' },
  '小游戏二 · 2007 清华': { trip: 'tsinghua-arch' },
  '小游戏二 · 晒黑': { trip: 'school-tan' },
  '小游戏二 · 小时候的冒险岛': { trip: 'maplestory-memory' },
  '小游戏二 · 数手指头': { trip: 'count-fingers' },
  '小游戏二 · 小霸王': { trip: 'nes-night' },
  '小游戏三 · 六六夜空': { hill: true },
}

/** 剧本，按登记的先后。 */
export function liveScenes(texts: readonly { id: string; group: string }[] = SITE_COPY.texts): LiveScene[] {
  return Object.entries(SCENE_SPOTS).flatMap(([group, spot]) => {
    const [chapter, title] = group.split(' · ') as [keyof typeof CHAPTERS, string]
    const ids = texts.filter((item) => item.group === group).map((item) => item.id)
    return ids.length ? [{ id: group, chapter: CHAPTERS[chapter], title, spot, texts: ids }] : []
  })
}

const spoken: readonly WalkLine[] = [
  ...Object.values(LINES).flat(),
  ...QUIZ.wrong.flat(),
  ...QUIZ.right,
  ...PROPS.flatMap((prop) => [...Object.values(prop.says ?? {}).flat(), ...(prop.later ?? [])]),
  ...LEGS.flatMap((leg) => [...(leg.says ?? []), ...(leg.waits ?? [])]),
]

/** 每句台词是谁说的：停住的时候要挂在他头顶。不在这里的（招牌、字幕、按钮）没有人说。 */
export const SPEAKERS: Readonly<Record<string, SpriteName>> = {
  ...Object.fromEntries(spoken.flatMap((line) => (line.text ? [[line.text, line.who]] : []))),
  'home-hill-meow-cat': 'xiaowo',
  'home-hill-meow-her': 'nvliu',
  'home-hill-gimme': 'duoduo',
  'home-hill-honest': 'paopao',
  'home-hill-brush': 'nvliu',
  'home-hill-again': 'nvliu',
}
