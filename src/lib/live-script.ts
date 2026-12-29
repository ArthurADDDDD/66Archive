import type { SpriteName } from './pixel-art'
import { LINES, QUIZ, type WalkLine } from './walk-play'
import { PROPS } from './walk-props'
import { LEGS, TAXI } from './walk-taxi'

/**
 * 小游戏的「剧本」：每一场在哪一章、哪一站。给后台「现场编辑」用（见 live-edit-session），普通访客不会下载。
 *
 * 一场 = `SITE_COPY.texts` 里的一个分组（名字以「小游戏」开头）。有哪几句、按什么顺序，以那边的登记为准；
 * 可正式包里那边的分组会被摘掉（slim-site-copy-loader），所以 `SCENE_TEXTS` 照抄一份。两边对不上，
 * `npm run test:live-script` 会拦下来，并印出该抄成什么样。
 */
export type SceneSpot =
  /** 那条路上：站在这一站，再往前 `spot` 格 */
  | { stop: string; spot?: number }
  /** 时光机里停在这一段；空字符串是刚进去 */
  | { trip: string }
  /** 六六夜空 */
  | { hill: true }

export type LiveScene = { id: string; chapter: 1 | 2 | 3; title: string; spot: SceneSpot; texts: readonly string[] }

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

/** 每场有哪几句，照抄 `SITE_COPY.texts` 的分组。 */
export const SCENE_TEXTS: Record<string, readonly string[]> = {
  '小游戏一 · 按钮和提示': ['home-walk-next', 'home-walk-prev', 'home-walk-open', 'home-walk-jump', 'home-walk-skip', 'home-walk-key-space', 'home-walk-key-move', 'home-walk-start', 'home-walk-return', 'home-walk-chapters', 'home-walk-chapter-1', 'home-walk-chapter-2', 'home-walk-chapter-3', 'home-walk-chapter-back', 'home-walk-restart', 'home-walk-restart-ask', 'home-walk-restart-yes', 'home-walk-restart-no', 'home-walk-touch-go', 'home-walk-key-run', 'home-walk-tap', 'home-walk-hop', 'home-walk-haste', 'home-walk-again-talk', 'home-walk-again-show'],
  '小游戏一 · 一起走的人': ['home-walk-name-pao', 'home-walk-name-wo', 'home-walk-name-peiqi', 'home-walk-name-duoduo', 'home-walk-name-zhuang', 'home-walk-id-nvliu', 'home-walk-id-pao', 'home-walk-id-zhuang', 'home-walk-easy', 'home-walk-say-meow'],
  '小游戏一 · 2010 书桌': ['home-walk-sign-desk', 'home-stop-first-video'],
  '小游戏一 · 2013 风之旅人': ['home-walk-sign-dune', 'home-stop-journey'],
  '小游戏一 · 2015 斗鱼开播': ['home-walk-carry', 'home-stop-door', 'home-walk-plate-name', 'home-walk-plate-taken', 'home-walk-plate-66', 'home-walk-name-eric'],
  '小游戏一 · 2015 心灵砒霜': ['home-walk-sign-mailbox', 'home-stop-xinling', 'home-walk-phone'],
  '小游戏一 · 2015 大周': ['home-walk-sign-plot', 'home-walk-rank-pick', 'home-stop-plot-title', 'home-stop-plot'],
  '小游戏一 · 2016 黑暗之魂': ['home-walk-sign-bonfire'],
  '小游戏一 · 2016 创世小玩家': ['home-stop-builder-title', 'home-stop-builder', 'home-walk-builder-66', 'home-walk-builder-hash', 'home-walk-say-digits', 'home-walk-bedroom', 'home-walk-say-know', 'home-walk-say-float', 'home-walk-say-newton-2', 'home-walk-inn', 'home-walk-shop', 'home-walk-say-inn', 'home-walk-say-shop', 'home-walk-rank-wreck', 'home-walk-wreck', 'home-walk-say-wreck', 'home-walk-say-stop', 'home-walk-builder'],
  '小游戏一 · 2016 复兴大周': ['home-walk-sign-kit', 'home-stop-kit', 'home-walk-citizen-chu', 'home-walk-citizen-cat', 'home-walk-citizen-long', 'home-walk-citizen-fish', 'home-walk-citizen-bed'],
  '小游戏一 · 2016 壮壮来了': ['home-walk-sign-birthday', 'home-stop-brother', 'home-walk-debut-zhuang', 'home-walk-tofu-1', 'home-walk-tofu-2'],
  '小游戏一 · 2017 小猫钓鱼': ['home-walk-fishballs', 'home-stop-fishing-title', 'home-stop-fishing', 'home-walk-sign-pier', 'home-walk-cast', 'home-walk-pull', 'home-walk-wait', 'home-walk-moga'],
  '小游戏一 · 2017 寻找霹雳侠': ['home-walk-pili', 'home-walk-pili-ask', 'home-walk-answer-a', 'home-walk-answer-b', 'home-walk-answer-c', 'home-walk-answer-d', 'home-walk-say-quiz-sure', 'home-walk-say-quiz-promised', 'home-walk-say-quiz-brother', 'home-walk-say-quiz-dropped', 'home-walk-say-quiz-trust', 'home-walk-say-quiz-talk', 'home-walk-say-quiz-brain', 'home-walk-name-liang', 'home-walk-name-kai'],
  '小游戏一 · 2017 大周城门': ['home-walk-rank-empress', 'home-walk-town-1', 'home-walk-town-2', 'home-walk-town-3', 'home-stop-dazhou', 'home-stop-dazhou-title', 'home-walk-citizen-bai', 'home-walk-citizen-k'],
  '小游戏一 · 2017 导师和三本书': ['home-walk-name-tutor', 'home-walk-say-recommend', 'home-walk-cover-1', 'home-walk-cover-2', 'home-walk-cover-3'],
  '小游戏一 · 2017 掘地求生': ['home-walk-sign-cairn'],
  '小游戏一 · 2018 结石记：打车去医院': ['home-walk-sign-clinic', 'home-walk-again-ride', 'home-walk-hail-key', 'home-stop-jieshi', 'home-walk-say-cannot', 'home-walk-say-hold-on', 'home-walk-say-200', 'home-walk-say-brow', 'home-walk-say-are-we', 'home-walk-say-arrived'],
  '小游戏一 · 2018 结石记：医院里跑腿': ['home-walk-say-thirsty', 'home-walk-turn-left', 'home-walk-turn-right', 'home-walk-sign-boiler', 'home-walk-say-boiler', 'home-walk-say-buying', 'home-walk-say-fixer', 'home-walk-say-phone', 'home-walk-say-year', 'home-walk-sign-atm', 'home-walk-atm-short', 'home-walk-say-hundred', 'home-walk-roof-hospital', 'home-walk-emergency'],
  '小游戏一 · 2018 结石记：大夫': ['home-walk-say-teng', 'home-walk-say-doctor', 'home-walk-say-stone', 'home-walk-stone-center', 'home-walk-shake', 'home-walk-cane', 'home-walk-name-dr'],
  '小游戏一 · 2018 石狮子': ['home-walk-sign-lion', 'home-stop-lion', 'home-walk-debut-wo', 'home-walk-rank-mop', 'home-walk-rank-jinyue', 'home-walk-nasdaq', 'home-walk-nasdaq-code', 'home-walk-rank-chip'],
  '小游戏一 · 2020 动森': ['home-walk-sit', 'home-walk-swing', 'home-walk-fling', 'home-stop-isle-title', 'home-stop-isle', 'home-walk-sign-isle'],
  '小游戏一 · 2020 科目二': ['home-walk-say-kemu', 'home-walk-sign-car', 'home-stop-kemu', 'home-walk-two', 'home-walk-letter-strong', 'home-walk-letter-chicken', 'home-walk-letter-nature'],
  '小游戏一 · 2022 拿到驾照': ['home-walk-sign-licence', 'home-walk-rank-licence', 'home-walk-passing', 'home-walk-passing-why', 'home-stop-licence-title', 'home-stop-licence', 'home-walk-board', 'home-walk-alight', 'home-walk-honk'],
  '小游戏一 · 2022 双人模式': ['home-walk-say-honest', 'home-stop-double'],
  '小游戏一 · 2023 最后一场': ['home-stop-bye', 'home-walk-say-bye'],
  '小游戏一 · 2024 抖音开播': ['home-walk-sign-again', 'home-stop-again'],
  '小游戏一 · 2025 朵朵': ['home-walk-sign-pram', 'home-walk-call-1', 'home-walk-call-2', 'home-walk-call-3', 'home-walk-name-granny', 'home-walk-name-mom'],
  '小游戏一 · 2026 回冒险岛': ['home-walk-sign-maple', 'home-walk-sign-server', 'home-stop-maple', 'home-walk-rank-brother'],
  '小游戏一 · 2026 家族联盟': ['home-stop-alliance', 'home-walk-sign-clans', 'home-walk-alliance', 'home-walk-clan-1', 'home-walk-clan-2', 'home-walk-clan-3', 'home-walk-clan-4', 'home-walk-clan-5'],
  '小游戏一 · 2026 新地图': ['home-stop-orbis', 'home-walk-sign-orbis', 'home-walk-sign-elnath', 'home-walk-sign-mine'],
  '小游戏一 · 2026 打扎昆': ['home-walk-attack', 'home-walk-say-tune-quiet', 'home-walk-say-tune-sing', 'home-walk-say-tune-own', 'home-walk-name-helmet', 'home-walk-name-helmet-small', 'home-walk-name-bow', 'home-walk-name-claw', 'home-walk-name-zakum', 'home-stop-raid', 'home-walk-sign-raid', 'home-walk-say-thanks', 'home-walk-say-warm', 'home-walk-again-photo', 'home-walk-again-boss'],
  '小游戏二 · 按钮和牌子': ['home-trip-replay', 'home-walk-drawer', 'home-trip-label', 'home-trip-forward', 'home-trip-rush', 'home-trip-back', 'home-trip-slime', 'home-trip-sign-pants', 'home-trip-sign-fish', 'home-trip-sign-note', 'home-trip-leave', 'home-trip-helmet-off', 'home-trip-helmet-on'],
  '小游戏二 · 2026 时之笛': ['home-trip-ocarina-body'],
  '小游戏二 · 2025 产后首播': ['home-trip-postpartum-body', 'home-trip-say-postpartum-1', 'home-trip-say-postpartum-2'],
  '小游戏二 · 2025 双影奇境': ['home-trip-split-body', 'home-trip-say-split-1'],
  '小游戏二 · 2024 黑神话': ['home-trip-wukong-body', 'home-trip-say-wukong-1'],
  '小游戏二 · 2023 八周年': ['home-trip-say-eight-1', 'home-trip-say-eight-2'],
  '小游戏二 · 2022 婚礼': ['home-trip-wedding', 'home-trip-wedding-body', 'home-trip-say-wedding-1'],
  '小游戏二 · 2022 生日': ['home-trip-pikachu-body'],
  '小游戏二 · 2022 暖风': ['home-trip-warm-body'],
  '小游戏二 · 2021 七二三': ['home-trip-723-line', 'home-trip-say-723-game', 'home-trip-say-723-run', 'home-trip-say-723-man', 'home-trip-say-723-boast'],
  '小游戏二 · 2020 跨年': ['home-trip-kuanian-body'],
  '小游戏二 · 2019 跳舞': ['home-trip-dance', 'home-trip-dance-body'],
  '小游戏二 · 2018 三周年': ['home-trip-2018-body', 'home-trip-say-piano-1', 'home-trip-say-piano-2'],
  '小游戏二 · 2017 生日': ['home-trip-2017-body', 'home-trip-say-dad-1', 'home-trip-say-dad-2', 'home-trip-say-dad-3'],
  '小游戏二 · 2017 京都': ['home-trip-morimi-body'],
  '小游戏二 · 2017 几何冲刺': ['home-trip-dash-body'],
  '小游戏二 · 2010 变态人生大冒险': ['home-trip-binge-body', 'home-trip-say-binge-1', 'home-trip-say-binge-2'],
  '小游戏二 · 2007 清华': ['home-trip-school-body'],
  '小游戏二 · 晒黑': ['home-trip-tan', 'home-trip-tan-body', 'home-trip-say-tan-1', 'home-trip-say-tan-2'],
  '小游戏二 · 小时候的冒险岛': ['home-trip-maple-body', 'home-trip-maple-say'],
  '小游戏二 · 数手指头': ['home-trip-fingers', 'home-trip-fingers-body', 'home-trip-say-fingers-1', 'home-trip-say-fingers-2', 'home-trip-say-fingers-3', 'home-trip-say-fingers-4'],
  '小游戏二 · 小霸王': ['home-trip-nes', 'home-trip-nes-body'],
  '小游戏三 · 六六夜空': ['home-hill-meow-cat', 'home-hill-meow-her', 'home-hill-gimme', 'home-hill-honest', 'home-hill-brush', 'home-hill-sun-left', 'home-hill-again', 'home-trip-down', 'home-trip-again'],
}

/** 有几块招牌离这一场的落脚点太远，画面里看不到：点它们的时候再往前站几格（从这一站算起）。 */
export const FAR_LINES: Record<string, number> = {
  'home-walk-fishballs': 410,
  'home-walk-nasdaq': 280,
  'home-walk-nasdaq-code': 280,
  'home-walk-inn': 288,
  'home-walk-citizen-bai': 218,
  'home-walk-citizen-k': 218,
  'home-walk-sign-elnath': 146,
  'home-walk-sign-mine': 289,
  'home-walk-letter-strong': 140,
  'home-walk-letter-chicken': 140,
  'home-walk-letter-nature': 140,
  'home-walk-debut-wo': 136,
}

/** 停住这一句的时候，该站在哪儿。 */
export const spotOf = (scene: LiveScene, text: string | null): SceneSpot =>
  text && text in FAR_LINES && 'stop' in scene.spot ? { stop: scene.spot.stop, spot: FAR_LINES[text] } : scene.spot

/** 剧本，按登记的先后。 */
export function liveScenes(): LiveScene[] {
  return Object.entries(SCENE_SPOTS).flatMap(([group, spot]) => {
    const [chapter, title] = group.split(' · ') as [keyof typeof CHAPTERS, string]
    const texts = SCENE_TEXTS[group]
    return texts ? [{ id: group, chapter: CHAPTERS[chapter], title, spot, texts }] : []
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
