import { eraColors } from '@/config/site'
import type { SpriteName } from './pixel-art'
import type { WalkArtName } from './walk-art'
import { TOWN_STEPS } from './walk-dazhou'
import { ERRAND_VOICES } from './walk-errand'
import { TAXI, TAXI_VOICES } from './walk-taxi'
import { CALL_VOICES } from './walk-friends'

/**
 * 首页那条路上能玩的部分：谁站在哪、走到了说什么、跳一下会掉出什么。
 * 台词只用直播里真说过的，或者已经成了梗的；没有出处的话不替他们编，只冒一个小表情。
 */

/**
 * 半路上加入的家人：没走到之前在自己的位置上等，她走到 `join` 就跟上来，从此一直跟着，往回走也跟着。
 * `spot`、`join` 相对那一站，`lift` 是离地几格。壮壮在枫树下等着组队，最后一家人一起走到头。
 * 排在后面的挨她更近：小涡写在最后，谁加入都挤不走它；朵朵挨着小涡，歇下来两个一起玩毛线球。
 */
export const FAMILY: readonly { who: SpriteName; stop: string; spot: number; lift: number; join: number }[] = [
  { who: 'paopao', stop: 'double-mode', spot: 30, lift: 0, join: -14 },
  { who: 'zhuang', stop: 'back-maple', spot: 76, lift: 0, join: 58 },
  { who: 'duoduo', stop: 'duoduo-lail', spot: 27.5, lift: 11, join: -14 },
  { who: 'xiaowo', stop: 'shishizi', spot: 153, lift: 4, join: 134 },
]

/**
 * 谁哪天第一次出现在直播间：头顶一颗星、一个日子、一句话，人走了牌子还在。
 * `lift` 是字离地几格。日期出自画廊「首次入镜」那几张：BV1Ls411b7dG P3 56:43、BV1MW411G7H4 1:02。
 */
export const DEBUTS: readonly { stop: string; spot: number; lift: number; date: string; text: string }[] = [
  { stop: 'brother-first', spot: 48, lift: 20, date: '2016.10.03', text: 'home-walk-debut-zhuang' },
  { stop: 'shishizi', spot: 162, lift: 21, date: '2018.05.04', text: 'home-walk-debut-wo' },
]

/** 陪她走一段的人：在 `spot` 等着，她走过去就跟上来（往回走也跟着），一直送到 `until` 才留下（相对那一站）。 */
export const ESCORTS: readonly { who: SpriteName; stop: string; spot: number; until: number }[] = [
  { who: 'zhuangGrey', stop: 'zhushi-ji', spot: 17, until: 533 + TAXI.road },
]

/** 路上才会遇见的人：她往前走过 `appear` 才出来（不写就一直在那儿），走到跟前碰上了才开口（台词在 LINES 里按人名找），`early` 是提早几格就开口。 */
export const MEETS: readonly { who: SpriteName; stop: string; spot: number; appear?: number; early?: number }[] = [
  { who: 'musketeer', stop: 'cat-fishing', spot: 348, early: 34 },
  { who: 'tutor', stop: 'dazhou-mc', spot: 340 },
  { who: 'doctor', stop: 'zhushi-ji', spot: 549 + TAXI.road, appear: 448 + TAXI.road },
]

/** 有些站后面的路要长一点，给路边的东西（walk-props）腾地方。单位是格。带着疼得走不动的壮壮，到大夫跟前要三四秒。 */
export const EXTRA_ROAD: Record<string, number> = { 'journey-video-2013': 148, 'door-156277': 146, 'xinling-first': 84, 'dazhou-formed': 132, 'dq-builders': 310, 'dazhou-revival-2016': 140, 'brother-first': 112, 'cat-fishing': 462, 'dazhou-mc': 372, 'getting-over-it': 108, 'zhushi-ji': 602 + TAXI.road, shishizi: 300, 'animal-crossing': 140, 'back-maple': 132, 'maple-alliance': 176, 'maple-orbis': 372, 'kemu-2': 244, licence: 500, 'double-mode': 36, 'back-again': 44, 'duoduo-lail': 150 }

/**
 * 加长的那段路上摆什么（`spot` 相对那一站）。《结石记》里先打车（见 walk-taxi），到了又跑了两家：先去急诊，碎石机坏了，再转去碎石中心，大夫在第二家。
 * `sign` 是写在上面的字，SITE_COPY.texts 的 id；`dx`、`dy` 从这件东西的左上角算。`drives`：她走过来的时候往前开多少格。
 */
export const ROADSIDE: Record<string, readonly { art: WalkArtName; spot: number; drives?: number; signs?: readonly { text: string; dx: number; dy: number; color: string }[] }[]> = {
  // 沙丘上不长草也没有路灯，只有风和几根挂着红布的石柱（见 walk-dunes）
  'journey-video-2013': [],
  'xinling-first': [
    { art: 'lamp', spot: 58 },
    { art: 'grass', spot: 136 },
  ],
  'darksouls-3': [{ art: 'grass', spot: 76 }],
  'dq-builders': [{ art: 'grass', spot: 78 }, { art: 'grass', spot: 228 }, { art: 'grass', spot: 272 }, { art: 'grass', spot: 382 }],
  'dazhou-formed': [
    { art: 'grass', spot: 58 },
    { art: 'grass', spot: 96 },
    { art: 'tree', spot: 108 },
    { art: 'grass', spot: 148 },
    { art: 'tree', spot: 160 },
  ],
  'dazhou-revival-2016': [
    { art: 'grass', spot: 56 },
    { art: 'grass', spot: 204 },
  ],
  'brother-first': [{ art: 'grass', spot: 86 }],
  // 前半截是水（见 walk-boat）；上了岸路边空着，远处那座城从后面慢慢过去
  'cat-fishing': [
    { art: 'grass', spot: 236 },
    { art: 'grass', spot: 398 },
    { art: 'fishCrates', spot: 412 },
    { art: 'tree', spot: 458 },
    { art: 'grass', spot: 506 },
  ],
  'getting-over-it': [
    { art: 'grass', spot: 2 },
    { art: 'grass', spot: 156 },
  ],
  'animal-crossing': [],
  'dazhou-mc': [
    { art: 'grass', spot: 148 },
    { art: 'lamp', spot: 232 },
    { art: 'grass', spot: 302 },
    { art: 'grass', spot: 446 },
  ],
  shishizi: [
    { art: 'lamp', spot: 42 },
    { art: 'catBed', spot: 139 },
    { art: 'grass', spot: 131 },
    { art: 'grass', spot: 288 },
  ],
  'kemu-2': [
    { art: 'grass', spot: 148 },
    { art: 'lamp', spot: 256 },
  ],
  licence: [
    { art: 'grass', spot: 58 },
    { art: 'grass', spot: 176 },
    { art: 'tree', spot: 420 },
    { art: 'grass', spot: 438 },
    { art: 'grass', spot: 526 },
  ],
  // 门开了，等着她的人站在门后面这一段（见 walk-doors）
  // 冒险岛后来那三段，东西都写在 walk-props、walk-dazhou 里，这里只添几丛草
  'back-maple': [{ art: 'grass', spot: 104 }, { art: 'grass', spot: 206 }],
  'maple-alliance': [{ art: 'grass', spot: 41 }, { art: 'grass', spot: 178 }, { art: 'grass', spot: 256 }],
  'maple-orbis': [{ art: 'grass', spot: 140 }],
  'back-again': [
    { art: 'lamp', spot: 103 },
    { art: 'grass', spot: 98 },
  ],
  'zhushi-ji': [
    { art: 'grass', spot: 128 },
    { art: 'tree', spot: 180 },
    { art: 'grass', spot: 226 },
    { art: 'lamp', spot: 300 },
    { art: 'grass', spot: 322 },
    { art: 'tree', spot: 390 },
    { art: 'hospital', spot: 58 + TAXI.road, signs: [{ text: 'home-walk-roof-hospital', dx: 47, dy: 0, color: '#ff6b6b' }, { text: 'home-walk-emergency', dx: 84, dy: 28, color: '#fff6e6' }] },
    { art: 'ambulance', spot: 64 + TAXI.road, drives: 408 },
    { art: 'grass', spot: 222 + TAXI.road },
    { art: 'lamp', spot: 302 + TAXI.road },
    { art: 'grass', spot: 402 + TAXI.road },
    { art: 'stoneCenter', spot: 512 + TAXI.road, signs: [{ text: 'home-walk-stone-center', dx: 7, dy: 0, color: '#ffc22e' }] },
    { art: 'waterDesk', spot: 562 + TAXI.road },
    { art: 'grass', spot: 606 + TAXI.road },
  ],
}

/** 能跳上去站着的地方，`from`、`to` 从那一站算，`top` 离地几格 */
export const LEDGES: Record<string, readonly { id: string; from: number; to: number; top: number }[]> = {
  'dazhou-mc': TOWN_STEPS,
}

/** 路边的史莱姆，点一下会蹦，踩一脚会把人弹起来（睡着的那只不弹）。`spot` 相对那一站，都放在两站之间空着的地方。 */
export type RoadSlime = { art: Extract<WalkArtName, `slime${string}`>; spot: number }
export const SLIMES: Record<string, readonly RoadSlime[]> = {
  'door-156277': [{ art: 'slimeBlue', spot: 57 }],
  'darksouls-3': [{ art: 'slimeTower', spot: 55 }],
  shishizi: [{ art: 'slimePlush', spot: 107 }],
  'see-you-around': [{ art: 'slimeAsleep', spot: 57 }],
  'back-again': [{ art: 'slimeCoral', spot: 106 }],
  // 他们在「绿水灵」区，2026.08.04 那场的标题就写着
  'back-maple': [{ art: 'slimeGreen', spot: 138 }, { art: 'slimeGreen', spot: 160 }, { art: 'slimeGreen', spot: 182 }],
}

/**
 * 彩蛋：半空一只问号箱，要自己跳起来顶到才换皮套，顶一下换一个，轮完变回她自己；不给提示。
 * 摆在领证和熄灯之间——她挂皮套是 2023 年 9 月到 10 月。`spot` 相对那一站，`lift` 是箱底离地几格（她站着的头顶是 17）。
 */
export const SKIN_BOX = { stop: 'double-mode', spot: 59, lift: 29 } as const

/**
 * 每一站的招牌。字都出自大事件那张卡的原文；门牌上本来就写着房间号的、花门上挂着 2P 的，不再另挂一块。
 * `x` 是字的正中，`y` 是牌子顶边，都从那件东西的左上角算，负数是高过它。`on`：字直接写在它身上，不另立牌子。
 */
export const SIGNS: Partial<Record<WalkArtName, { text: string; x: number; y: number; on?: string }>> = {
  desk: { text: 'home-walk-sign-desk', x: 19.5, y: -10 },
  dune: { text: 'home-walk-sign-dune', x: 26, y: -9 },
  mailbox: { text: 'home-walk-sign-mailbox', x: 11, y: -8 },
  bonfire: { text: 'home-walk-sign-bonfire', x: 12, y: -11 },
  birthday: { text: 'home-walk-sign-birthday', x: 13, y: -8 },
  clinic: { text: 'home-walk-sign-clinic', x: 27, y: 15.5, on: '#fff6e6' },
  lion: { text: 'home-walk-sign-lion', x: 12, y: 28.5, on: eraColors.video },
  car: { text: 'home-walk-sign-car', x: 19, y: -10 },
  doorAgain: { text: 'home-walk-sign-again', x: 15, y: 0.5, on: eraColors.douyin },
  pram: { text: 'home-walk-sign-pram', x: 14, y: -11 },
  maple: { text: 'home-walk-sign-maple', x: 23.5, y: 29 },
}

/** 脚下写的名字，SITE_COPY.texts 的 id；她自己的用站点配置里的名字。 */
export const NAMES: Partial<Record<SpriteName, string>> = {
  paopao: 'home-walk-name-pao',
  duoduo: 'home-walk-name-duoduo',
  zhuang: 'home-walk-name-zhuang',
  zhuangGrey: 'home-walk-name-zhuang',
  doctor: 'home-walk-name-dr',
  musketeer: 'home-walk-name-zhuang',
  tutor: 'home-walk-name-tutor',
  xiaowo: 'home-walk-name-wo',
}

/**
 * 直播里的原声：科目二那句是考完当天喊的；大夫的几句是她在《结石记》那一场里学的；「姐，疼」是壮壮自己说的——
 * 他后来重温这一段，学自己当年捂着腰子往姐姐屋里钻；炮炮那句是他自己直播时说的。
 * 出处：BV1hg4y1q7Rm 0:10、BV1PW411x7Td 26:42、BV185dYB7EHj 9:57、BV1RA4f6bEyT 0:51。`ms` 是这一段的长度。
 */
const VOICES = {
  kemu: { src: '/audio/voice-kemu-even.mp3', ms: 2400 },
  brother: { src: '/audio/voice-zhuang.mp3', ms: 2480 },
  hold: { src: '/audio/voice-doctor-1-even.mp3', ms: 1950 },
  stone: { src: '/audio/voice-doctor-2-even.mp3', ms: 2980 },
  honest: { src: '/audio/voice-paopao-even.mp3', ms: 820 },
  // 《寻找霹雳侠》，都是节目里壮壮和她自己的声音
  talk: { src: '/audio/voice-quiz-talk.mp3', ms: 2680 },
  sure: { src: '/audio/voice-quiz-sure.mp3', ms: 2900 },
  promised: { src: '/audio/voice-quiz-promised.mp3', ms: 1750 },
  trust: { src: '/audio/voice-quiz-trust.mp3', ms: 1630 },
  hard: { src: '/audio/voice-quiz-brother.mp3', ms: 2500 },
  dropped: { src: '/audio/voice-quiz-dropped.mp3', ms: 1390 },
  brain: { src: '/audio/voice-quiz-brain.mp3', ms: 2900 },
  // 打扎昆那晚，出处见 walk-sound 的 BATTLE
  quiet: { src: '/audio/voice-zakum-quiet.mp3', ms: 2440 },
  sing: { src: '/audio/voice-zakum-sing.mp3', ms: 5750 },
  own: { src: '/audio/voice-zakum-own.mp3', ms: 3720 },
  // 同一场，BV1QxUxzcEiy P1 30:19
  warm: { src: '/audio/voice-zakum-warm.mp3', ms: 4940 },
  // 打完合影那会儿，P2 40:07
  thanks: { src: '/audio/voice-zakum-thanks.mp3', ms: 1860 },
} as const

export const VOICE_FILES: readonly string[] = [...Object.values(VOICES), ...Object.values(ERRAND_VOICES), ...Object.values(TAXI_VOICES), ...CALL_VOICES].map((voice) => voice.src)

/** `back`：话往身后铺开，别挡住前面的东西 */
export type WalkLine = { who: SpriteName; text?: string; mark?: string; back?: boolean; voice?: { src: string; ms: number } }

/** 《寻找霹雳侠》那道题：答错一次，壮壮挨一下皮筋、抱怨一句；答对了他说最后那句。都是那期节目里的原话，BV1S5CYY9EMS 24:37、24:44、47:00、1:22:02 */
export const QUIZ: { wrong: readonly (readonly WalkLine[])[]; right: readonly WalkLine[] } = {
  wrong: [
    [{ who: 'musketeer', text: 'home-walk-say-quiz-promised', voice: VOICES.promised }, { who: 'nvliu', text: 'home-walk-say-quiz-trust', voice: VOICES.trust }],
    [{ who: 'musketeer', text: 'home-walk-say-quiz-brother', voice: VOICES.hard }],
    [{ who: 'musketeer', text: 'home-walk-say-quiz-dropped', voice: VOICES.dropped }],
  ],
  right: [{ who: 'musketeer', text: 'home-walk-say-quiz-brain', voice: VOICES.brain }],
}

/** 武器架前那几句 */
export const ZAKUM_TUNE = 'zakum-tune'

/** `text` 是 SITE_COPY.texts 的 id（后台可以改），`mark` 是不用文字的小表情；带 `voice` 的，字要和声音里说的一样。
    键是某一站的 id，或者 MEETS 里那个人的名字。 */
export const LINES: Record<string, readonly WalkLine[]> = {
  'zhushi-ji': [{ who: 'zhuangGrey', text: 'home-walk-say-teng', voice: VOICES.brother }],
  doctor: [
    { who: 'doctor', text: 'home-walk-say-doctor', voice: VOICES.hold },
    { who: 'doctor', text: 'home-walk-say-stone', voice: VOICES.stone },
  ],
  'kemu-2': [{ who: 'nvliu', text: 'home-walk-say-kemu', voice: VOICES.kemu }],
  'double-mode': [{ who: 'paopao', text: 'home-walk-say-honest', voice: VOICES.honest }],
  'see-you-around': [{ who: 'nvliu', text: 'home-walk-say-bye' }],
  'zakum-raid': [{ who: 'nvliu', text: 'home-walk-say-warm', voice: VOICES.warm }],
  // 合影照完了，见 MapleCrowd 的 photoOf
  'maple-photo': [{ who: 'nvliu', text: 'home-walk-say-thanks', voice: VOICES.thanks }],
  'duoduo-lail': [{ who: 'duoduo', mark: '♥' }],
  musketeer: [{ who: 'musketeer', text: 'home-walk-say-quiz-talk', voice: VOICES.talk }, { who: 'nvliu', text: 'home-walk-say-quiz-sure', voice: VOICES.sure }],
  // 2017.11，BV12Y411F7WZ。就这几个字，不补全：懂的人自己会接；是哪三本，去点书
  tutor: [{ who: 'tutor', text: 'home-walk-say-recommend' }],
  // 扎昆跟前没有音乐：说完这几句才响起来
  [ZAKUM_TUNE]: [{ who: 'nvliu', text: 'home-walk-say-tune-quiet', voice: VOICES.quiet }, { who: 'paopao', text: 'home-walk-say-tune-sing', voice: VOICES.sing }, { who: 'nvliu', text: 'home-walk-say-tune-own', voice: VOICES.own }],
  // 点小涡，它应一声
  xiaowo: [{ who: 'xiaowo', text: 'home-walk-say-meow' }],
}

/** 有原声的那几处：走到跟前就开口，每人只自己说一回，想再听就点他。 */
export const hasVoice = (key: string): boolean => (LINES[key] ?? []).some((line) => line.voice)

/** 《结石记》：大夫让他憋住了跳。大夫开口以后才算数，她跳一下他跟着跳一下，跳够三下石头才掉出来。 */
export const STONE_STOP = 'zhushi-ji'
export const STONE_DOCTOR = 'doctor'
/** 石头没抖出来，走到大夫跟前就过不去了（相对那一站）：再往前，手机上弟弟就排到画面外头去了。从这一站前面几格到这儿，在哪儿跳都算数 */
export const STONE_WALL = 534 + TAXI.road
export const STONE_JUMPS = 3

const COLORS: Record<string, string> = {
  w: '#fff6e6', y: '#ffc22e', o: '#ff8a3c', r: '#ff6b6b', d: '#c23a3a', p: '#ff8fb0', g: '#5fae7d', G: '#3f8a63',
  b: '#6cc7e8', B: '#3f8fc4', s: '#a9b1c9', S: '#6f7799', n: '#7a5230', k: '#241d33',
}

/** 每一站跳出来的东西，8×8。 */
export const FINDS: Record<'plot' | 'licence' | 'pier' | 'cairn' | 'house' | 'clans' | 'orbis' | 'gate' | Exclude<WalkArtName, 'sign' | 'skinBox' | 'catBed' | 'fishCrates' | 'star' | 'hospital' | 'ambulance' | 'stoneCenter' | 'waterDesk' | 'lamp' | 'lampDark' | 'tree' | 'grass' | 'timeDesk' | 'timeDeskOpen' | `slime${string}`>, readonly string[]> = {
  // 一盘录好的带子
  desk: ['........', 'BBBBBBBB', 'BwwwwwwB', 'BwkwwkwB', 'BwwwwwwB', 'BBssssBB', 'BsssssSB', '........'],
  // 《风之旅人》的红围巾
  dune: ['.rrrr...', 'rrrrrr..', 'rryyrr..', '.rrrrr..', '...rrrr.', '...rrrrr', '....r.rr', '....y..y'],
  // 156277 的钥匙
  door: ['..yyy...', '.y...y..', '.y...y..', '..yyy...', '...y....', '...y....', '...yyy..', '...yy...'],
  // 心灵砒霜的信
  mailbox: ['........', 'wwwwwwww', 'wswwwwsw', 'wwswwsww', 'wwwrrwww', 'wwwrrwww', 'wwwwwwww', '........'],
  // 挖到的钻石
  plot: ['........', '..bbbb..', '.bwwbbB.', 'bwwbbbBB', 'bbbbbbBB', '.bbbbBB.', '..bbBB..', '...BB...'],
  // 小猫钓上来的鱼
  pier: ['........', '..oooo.o', '.ooooooo', 'okoooooo', 'ooooooo.', '.ooooooo', '..oooo.o', '........'],
  // 那把大锤
  cairn: ['.ssssss.', '.swssSS.', '.ssssSS.', '...nn...', '...nn...', '...nn...', '...nn...', '...nn...'],
  // 装着家具的叶子
  house: ['.....gg.', '..ggggg.', '.gggggg.', 'gggggGg.', 'ggggGgg.', 'gggGggg.', '.gGgg...', '.G......'],
  // 那本驾照
  licence: ['........', 'ssssssss', 'syyswwww', 'syyswrrw', 'sssswrrw', 'syyswwww', 'ssssssss', '........'],
  // 传火
  bonfire: ['...o....', '...oo...', '.o.oo...', '.ooyoo..', '.oyyyoo.', 'ooywyyo.', '.oywwyo.', '..oyyo..'],
  // 生日那晚的红纸皇冠
  birthday: ['........', 'r..rr..r', 'r..rr..r', 'rr.rr.rr', 'rrrrrrrr', 'ryrryrrr', 'rrrrrrrr', 'dddddddd'],
  // 大周的旗
  castle: ['w.......', 'wrrrrrr.', 'wryryrr.', 'wryyyrr.', 'wrrrrrr.', 'w.......', 'w.......', 'w.......'],
  // 那颗石头
  clinic: ['........', '..ssss..', '.swssss.', '.ssssSs.', 'sssssSSs', 'sSsssSSs', '.sSSSSs.', '..ssss..'],
  // 石狮子脚下的绣球
  lion: ['..yyyy..', '.yryyry.', 'yyrrrryy', 'yrryyrry', 'yrryyrry', 'yyrrrryy', '.yryyry.', '..yyyy..'],
  // 科目二，一百分
  car: ['wwwwwwww', 'wwwwwwww', 'wrwrwrww', 'wrwrwrrw', 'wrwrwrww', 'wwwwwwww', 'wrrrrrww', 'wwwwwwww'],
  arch: ['.rr..rr.', 'rwrrrrrr', 'rrrrrrrr', 'rrrrrrrr', '.rrrrrr.', '..rrrr..', '...rr...', '........'],
  // 熄灯那晚的月亮
  doorDark: ['..yyy...', '.yyy....', 'yyy.....', 'yyy.....', 'yyy.....', 'yyyy...y', '.yyyyyy.', '..yyyy..'],
  // 又亮起来的灯
  doorAgain: ['..yyyy..', '.yywwyy.', '.ywwwyy.', '.yywyyy.', '..yyyy..', '...ss...', '...SS...', '...ss...'],
  // 朵朵的花
  pram: ['..pp....', '.pppp.pp', '.ppyyppp', 'ppyyyypp', 'pppyypp.', 'pp.pppp.', '...gpp..', '...g....'],
  maple: ['...o....', '.o.o.o..', '.ooooo..', 'oooroooo', '.oorooo.', '..ooroo.', '...oro..', '....r...'],
  // 联盟的小旗
  clans: ['n.......', 'nrrooyyg', 'nrrooyyg', 'nrrooyyg', 'nrrooyyg', 'nr.o.y.g', 'n.......', 'n.......'],
  // 冰封雪域的雪花
  orbis: ['...bb...', '.b.bb.b.', '..bwwb..', 'bbwwwwbb', 'bbwwwwbb', '..bwwb..', '.b.bb.b.', '...bb...'],
  // 扎昆的石头脸
  gate: ['.ssssss.', 'ssssssss', 'skksskks', 'skrssrks', 'ssssssss', 'skkkkkks', 'skwkwkws', '.kkkkkk.'],
}

export type WalkFind = keyof typeof FINDS

export const findColor = (cell: string): string | undefined => COLORS[cell]
export const isFind = (name: string): name is WalkFind => name in FINDS
