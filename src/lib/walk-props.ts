import { GROUP, ORE } from './dazhou-town'
import type { Rect, WalkArt } from './walk-art'
import { BELT, CARS, carWidth, RAMP, RAMP_ART } from './walk-car'
import { RIDE, SALUTE } from './walk-licence'
import { BEDROOM, BUILDER, FLOATING, HOUSE } from './walk-builder'
import { ALLIANCE, clanFlags, CLANS, POST } from './maple-art'
import { CALL_VOICES, CITIZENS, CITIZEN_TAGS, DORM, DORM_TAGS, GRANNY_CALL, NASDAQ, PILI_BOARD, PILI_TABLE, RIGHT, TOFU, answerArt, type Answer } from './walk-friends'
import { ATM, BOILER, ERRAND_VOICES, SHORT_OF, SIGNPOST, SIGNPOST_WAYS, VENDING } from './walk-errand'
import { BALLOON, PEAR_TREE } from './walk-isle'
import { CAB, JAM, JAM_AT, LIGHT, LIGHTS, PLATE, PLATES, TAXI } from './walk-taxi'
import { LETTER_LEFT, LETTER_LOOKS } from './walk-letters'
import type { SpriteName } from './pixel-art'
import type { RainKind } from './walk-secrets'
import type { WalkLine } from './walk-play'
import type { WalkSound } from './walk-sound'
import type { Top } from './walk-tops'

/**
 * 路边能碰的小东西：走过去、跳一下、点一下才动，动一下换一个样子；不配说明文字，认得的人自己会笑。
 * 每件后面写着出处。拿不准的（没人认、找不到原话的）不放。
 */
const COLORS: Record<string, string> = {
  K: '#241d33', W: '#fff6e6', T: '#c9a27a', D: '#a67f58', L: '#e6c8a2', N: '#2b2230', R: '#e0483e', B: '#7a5230', b: '#a9713f', c: '#c98d55',
  P: '#fbeed6', p: '#d9c3a0', S: '#6f7799', s: '#a9b1c9', C: '#3f8fc4', y: '#ffc22e', G: '#5fae7d', g: '#8fdc7a', V: '#6b2f55', v: '#8d4672', h: '#d8a5c4', r: '#ff6b6b',
}

/** 字符画转成矩形：同一行里连着的同色格子并成一条 */
function drawn(rows: readonly string[], dx = 0, dy = 0): Rect[] {
  const out: Rect[] = []
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      let end = x + 1
      while (row[end] === row[x]) end++
      if (row[x] !== '.') out.push([x + dx, y + dy, end - x, 1, COLORS[row[x]]])
      x = end
    }
  })
  return out
}

/** 悬着的门牌 */
const plate = (face: string, edge: string): WalkArt => ({ w: 38, h: 14, rects: [[0, 0, 38, 14, '#241d33'], [1, 1, 36, 12, edge], [2, 2, 34, 10, face], [3, 3, 1, 1, edge], [34, 3, 1, 1, edge], [3, 10, 1, 1, edge], [34, 10, 1, 1, edge]] })

/** 玩偶狗艾瑞克：浅棕的绒毛，耳朵耷拉着，大黑鼻子；第二张吐着长舌头 */
const DOG_TOP = ['....TTTTTT....', '..TTTTTTTTTT..', 'DDTTTTTTTTTTDD', 'DDTTKTTTTKTTDD', 'DDTTKTTTTKTTDD', 'DDTLLNNNNLLTDD', 'DDLLLNNNNLLLDD']
const dog = (tongue: boolean): WalkArt => ({
  w: 14,
  h: 14,
  rects: drawn([...DOG_TOP, ...(tongue
    ? ['.DLLLLNNLLLLD.', '..LLLRRRRLLL..', '...TTRRRRTT...', '..TTTRRRRTTT..', '..TLTTRRTTLT..', '..TLTTTTTTLT..', '...LLL..LLL...']
    : ['.DLLLLNNLLLLD.', '..LLLNNNNLLL..', '...TTTTTTTT...', '..TTTTTTTTTT..', '..TLTTTTTTLT..', '..TLTTTTTTLT..', '...LLL..LLL...'])]),
})

export const PAL_ART = dog(true)

/** 屏风一扇：木框，纸格子 */
const leaf = (x: number, w: number): Rect[] => [
  [x, 0, w, 34, '#7a5230'], [x + 1, 1, w - 2, 30, '#fbeed6'],
  ...(w > 8 ? [x + 5, x + 9].map((at) => [at, 1, 1, 30, '#d9c3a0'] as Rect) : []),
  ...[7, 13, 19, 25].map((y) => [x + 1, y, w - 2, 1, '#d9c3a0'] as Rect),
]
const DESK: readonly Rect[] = [
  [6, 28, 34, 2, '#a9713f'], [8, 30, 2, 6, '#7a5230'], [36, 30, 2, 6, '#7a5230'],
  [12, 14, 22, 12, '#241d33'], [13, 15, 20, 10, '#26326a'], [21, 26, 4, 2, '#241d33'], [15, 20, 16, 4, '#5fae7d'], [15, 17, 3, 2, '#fff6e6'], [24, 18, 3, 2, '#ffc22e'],
]
const screen = (open: boolean): WalkArt => ({
  w: 46,
  h: 36,
  rects: open
    ? [...leaf(0, 16), ...leaf(15, 16), ...leaf(30, 16), ...DESK, [11, 10, 6, 4, '#17131f'], [12, 11, 2, 2, '#8fe3ff'], [13, 14, 2, 1, '#17131f']]
    : [...leaf(20, 6), ...leaf(26, 6), ...leaf(32, 6), ...DESK],
  // 摄像头上那盏小灯：开播了
  ...(open ? { flicker: [[[15, 11, 1, 1, '#ff6b6b']], [[15, 11, 1, 1, '#7a2a2a']]] as const } : {}),
})

/** 投币电话 */
const phone = (up: boolean): WalkArt => ({
  w: 18,
  h: 31,
  rects: [
    [8, 18, 3, 13, '#6f7799'], [6, 29, 7, 2, '#6f7799'], [1, 1, 16, 17, '#e0483e'], [2, 0, 14, 1, '#e0483e'], [3, 3, 12, 13, '#fff6e6'], [3, 15, 12, 1, '#c9b99a'],
    [7, 4, 7, 10, '#3f8fc4'], [8, 5, 5, 2, '#c9f0ff'], ...[8, 10, 12].flatMap((y) => [8, 10, 12].map((x) => [x, y, 1, 1, '#fff6e6'] as Rect)),
    ...(up ? [[2, 1, 3, 2, '#241d33'], [3, 3, 1, 5, '#241d33'], [2, 8, 3, 2, '#241d33']] as Rect[] : [[4, 4, 2, 2, '#241d33'], [4, 6, 1, 6, '#241d33'], [4, 12, 2, 2, '#241d33']] as Rect[]),
  ],
})

/** 书：竖着立在地上，封面朝外，书名由网页写在封面上；底下一小幅画各一样 */
const book = (w: number, h: number, cover: string, dark: string, mark: readonly Rect[]): WalkArt => ({ w, h, rects: [[0, 0, w - 1, h, dark], [2, 0, w - 3, h - 1, cover], [w - 1, 1, 1, h - 2, '#fff6e6'], [2, h - 1, w - 2, 1, '#fff6e6'], [3, 1, w - 5, 1, dark], ...mark] })

/** 一捆甘蔗：啃一口矮一截 */
function cane(bites: number): WalkArt {
  const rects: Rect[] = []
  const tall = [36, 26, 15, 0][bites]
  ;[[3, 0], [9, 3], [15, 1]].forEach(([x, shorter], i) => {
    const h = tall - shorter
    if (h <= 0) return
    const top = 40 - h
    rects.push([x, top, 4, h, '#6b2f55'], [x, top, 1, h, '#8d4672'])
    for (let y = 40 - 7 - i * 2; y > top + 1; y -= 8) rects.push([x, y, 4, 1, '#d8a5c4'])
    if (bites) rects.push([x, top, 4, 1, '#fff6e6'], [x + 1, top + 1, 2, 1, '#eef4c8'])
    else rects.push([x - 1, top - 3, 2, 4, '#5fae7d'], [x + 2, top - 2, 3, 2, '#8fdc7a'], [x + 4, top - 1, 2, 3, '#5fae7d'])
  })
  // 吐出来的渣
  if (bites) for (let i = 0; i < bites * 4; i++) rects.push([1 + ((i * 7) % 20), 39 - (i % 5 === 4 ? 1 : 0), 2, 1, i % 2 ? '#fff6e6' : '#d9dba8'])
  else rects.push([2, 27, 18, 2, '#e0483e'])
  return { w: 22, h: 40, rects }
}

/** 挂着几块外号的木架子；`lit` 是正顶在她头上的那块 */
const rack = (lit: number): WalkArt => ({
  w: 44,
  h: 42,
  rects: [
    [3, 0, 3, 42, '#7a5230'], [38, 0, 3, 42, '#7a5230'], [0, 1, 44, 3, '#a9713f'], [0, 1, 44, 1, '#c98d55'],
    ...[0, 1, 2].flatMap((row) => [[10, 4 + row * 11, 1, 3, '#c9b99a'], [33, 4 + row * 11, 1, 3, '#c9b99a'], [4, 6 + row * 11, 36, 9, row === lit ? '#ffc22e' : '#fff6e6'], [4, 14 + row * 11, 36, 1, row === lit ? '#c98a1c' : '#c9b99a']] as Rect[]),
  ],
})

/** 指路牌上的字：箭头朝哪边就写哪边 */
const SIGNPOST_WORDS = SIGNPOST_WAYS.flatMap((ways, look) => ways.map((way, i) => ({ text: way > 0 ? 'home-walk-turn-right' : 'home-walk-turn-left', x: way > 0 ? 15.5 : 14.5, y: 3 + i * 11, look, color: '#fff6e6' })))

export type WalkProp = {
  id: string
  /** 摆在哪一站的第几格（左边），离地几格 */
  stop: string
  spot: number
  lift?: number
  looks: readonly WalkArt[]
  /** 写在它身上的字，SITE_COPY.texts 的 id。`look`：只有这个样子时才写；`from`：从这个样子起一直写着；`left`：`x` 是字的左边，不是正中；`tag`：头顶的名牌；`cover`：书名，照换行一行一行写 */
  signs?: readonly { text: string; x: number; y: number; color: string; look?: number; from?: number; left?: true; plate?: true; tag?: true; small?: true; cover?: true }[]
  /** 只有这几截站得住人（在它自己的第几格、离它底下几格）；不写就顺着轮廓找 */
  tops?: readonly Top[]
  /** 走过去它自己先动几下 */
  greets?: number
  /** 一小段戏：她走近了（或者点一下）就从头演到尾。每一项是换到下一个样子之前等多久、换的时候响什么、谁跟着蹦一下 */
  plays?: readonly (readonly [ms: number, sound?: WalkSound, hops?: SpriteName, voice?: string])[]
  /** 离它还有几格就开演；不写就看有没有话说，有话的走到跟前才演 */
  near?: number
  /** 动到头以后停在最后一个样子，不再从头来 */
  stays?: true
  /** 换到第几个样子时，她头顶亮出什么称号 */
  ranks?: Readonly<Record<number, string>>
  /** 换到第几个样子时，谁说什么 */
  says?: Readonly<Record<number, readonly WalkLine[]>>
  /** 一小段戏演完、她已经能走了，边走边说的一句 */
  later?: readonly WalkLine[]
  /** 一站一站往前走的时候，在它跟前停一下；按着不放就直接走过去 */
  halts?: true
  /** 挡在路当中：没换到最后一个样子就过不去，往前顶一下算碰它一下 */
  bars?: true
  /** 换到最后一个样子就是吃完了，不再理人 */
  eaten?: true
  /** 换到最后一个样子时放一阵烟花 */
  party?: true
  /** 换到最后一个样子时，天上落下来一阵 */
  rain?: RainKind
  /** 悬在半空，从底下跳起来顶到才算（和 `lift` 一起用） */
  bonk?: true
  /** 是一道题的哪个答案：对错见 walk-friends 的 RIGHT，之后谁说什么见 walk-play 的 QUIZ */
  answer?: Answer
  /** 脚下的名字；几个人站在一起的，各写各的，`x` 是第几格 */
  name?: string
  names?: readonly { text: string; x: number }[]
  sound: WalkSound
}

/** 一台分屏的电视：先亮一边，再亮两边，最后中间那条线没了，两个小人站到一起 */
const duo = (look: 0 | 1 | 2): WalkArt => {
  const kid = (x: number, hair: Rect, shirt: string): Rect[] => [[x, 12, 4, 3, '#ffdcc4'], hair, [x, 15, 4, 4, shirt], [x, 19, 1, 2, '#3a4a86'], [x + 3, 19, 1, 2, '#3a4a86']]
  const her = (x: number) => kid(x, [x - 1, 10, 6, 2, '#241d33'], '#ffc22e').concat([[x - 1, 12, 1, 4, '#241d33'], [x + 4, 12, 1, 4, '#241d33']])
  const him = (x: number) => kid(x, [x, 10, 4, 2, '#241d33'], '#d9403c')
  return {
    w: 36,
    h: 36,
    rects: [
      [0, 2, 36, 23, '#241d33'], [2, 4, 32, 19, look ? '#7fc4e8' : '#17131f'], [2, 4, look === 0 ? 16 : 32, 19, '#7fc4e8'], [2, 20, look === 0 ? 16 : 32, 3, '#5fae7d'],
      ...(look === 2 ? [...her(12), ...him(19), [16, 5, 2, 1, '#ff6f83'], [19, 5, 2, 1, '#ff6f83'], [16, 6, 5, 1, '#ff6f83'], [17, 7, 3, 1, '#ff6f83'], [18, 8, 1, 1, '#ff6f83']] as Rect[] : [...her(8), ...(look ? him(25) : []), [17, 4, 2, 19, '#241d33']] as Rect[]),
      // 柜子上两只手柄
      [15, 25, 6, 2, '#241d33'], [2, 27, 32, 3, '#c98d55'], [4, 30, 3, 6, '#7a5230'], [29, 30, 3, 6, '#7a5230'],
      [8, 25, 6, 2, '#ffc22e'], [22, 25, 6, 2, look ? '#ff6f83' : '#6f7799'],
    ],
  }
}

/** 悬着的一箱鱼丸：顶一下冒出来几颗 */
const ball = (x: number, y: number): Rect[] => [[x + 1, y, 3, 1, '#fff6e6'], [x, y + 1, 5, 3, '#fff6e6'], [x + 1, y + 4, 3, 1, '#e6d8c0'], [x + 1, y + 1, 1, 1, '#ffffff'], [x + 4, y + 3, 1, 1, '#e6d8c0']]
const fishballs = (open: boolean): WalkArt => {
  const [face, edge, top] = open ? ['#a9713f', '#7a5230', '#c98d55'] : ['#ff8a3c', '#c9602a', '#ffc08a']
  return { w: 14, h: 30, rects: [[0, 16, 14, 14, '#241d33'], [1, 17, 12, 12, face], [1, 17, 12, 1, top], [1, 28, 12, 1, edge], ...(open ? [...ball(-3, 8), ...ball(4, 3), ...ball(12, 9), ...ball(5, 10)] : ball(4, 20))] }
}

/** 双人模式门口的一只礼物盒，打开是两只手柄 */
const gift = (open: boolean): WalkArt => ({
  w: 14,
  h: 18,
  rects: [
    [1, 9, 12, 9, '#ff8fb0'], [1, 16, 12, 2, '#d9607f'], [6, 9, 2, 9, '#fff6e6'],
    ...(open
      ? [[2, 4, 5, 3, '#fff6e6'], [3, 5, 1, 1, '#ff6b6b'], [8, 2, 5, 3, '#ffc22e'], [9, 3, 1, 1, '#3f8fc4'], [4, 7, 1, 2, '#c9b99a'], [10, 5, 1, 4, '#c98a1c']]
      : [[0, 6, 14, 3, '#ffb3c7'], [6, 6, 2, 3, '#fff6e6'], [3, 3, 3, 3, '#fff6e6'], [8, 3, 3, 3, '#fff6e6'], [6, 4, 2, 2, '#d9cfbb']]) as Rect[],
  ],
})

const ANSWERS: Readonly<Record<Answer, string>> = { a: 'home-walk-answer-a', b: 'home-walk-answer-b', c: 'home-walk-answer-c', d: 'home-walk-answer-d' }
/** 桌子后面那两位：答对了一起挥手 */
export const PILI_CREW = 'pili-crew'

/** 能抱起来带走的那一只：艾瑞克 */
export const PAL = 'eric'

export const PROPS: readonly WalkProp[] = [
  { id: 'gift', stop: 'double-mode', spot: 84, looks: [gift(false), gift(true)], stays: true, sound: 'coin' },
  // 拿到驾照那一站：两只礼花筒，走过去就点着；那辆车能开（见 walk-licence、walk-car）
  { id: 'salute', stop: 'licence', spot: 64, looks: SALUTE, greets: 1, party: true, sound: 'clear' },
  { id: RIDE.id, stop: 'licence', spot: 84, looks: [CARS[0]], tops: [{ from: 1, to: carWidth(0) - 2, top: BELT }], sound: 'dress', ranks: { 0: 'home-walk-rank-licence' } },
  { id: RAMP.id, stop: 'licence', spot: 262, looks: [RAMP_ART], tops: [{ from: RAMP.w - 6, to: RAMP.w, top: RAMP.h }], sound: 'land' },
  { id: 'salute-2', stop: 'licence', spot: 548, looks: SALUTE, greets: 1, party: true, sound: 'clear' },
  // 2015.07.13 那场的标题。顶三下，矿石就碎了
  { id: 'ore', stop: 'dazhou-formed', spot: 68, lift: 29, looks: ORE, bonk: true, stays: true, eaten: true, sound: 'crumble', ranks: { 3: 'home-walk-rank-pick' } },
  // 2017.06.09 直播间的鱼丸攒到 200T（大事件 fishball-200t）
  { id: 'fishballs', stop: 'cat-fishing', spot: 436, lift: 29, looks: [fishballs(false), fishballs(true)], bonk: true, stays: true, sound: 'coin', signs: [{ text: 'home-walk-fishballs', x: 7, y: -7, color: '#fff6e6', plate: true, look: 1 }] },
  // 《66小百科》BV1x54y1V7Qk 1:37 她自己讲的：注册的时候「女流」被人占了，才有了后面的 66
  {
    id: 'plate', stop: 'door-156277', spot: -46, lift: 28, greets: 2, stays: true, sound: 'dress',
    looks: [plate('#fff6e6', '#c9b99a'), plate('#ff6b6b', '#a8323c'), plate('#ffc22e', '#c98a1c')],
    signs: [
      { text: 'home-walk-plate-name', x: 19, y: 4, color: '#241d33', look: 0 },
      { text: 'home-walk-plate-taken', x: 19, y: 4, color: '#fff6e6', look: 1 },
      { text: 'home-walk-plate-66', x: 19, y: 4, color: '#241d33', look: 2 },
    ],
  },
  // 不露脸的那段日子，镜头里只有手和它：画廊 2015.01.26、01.27 几张
  { id: PAL, stop: 'door-156277', spot: 86, looks: [dog(false), dog(true)], greets: 1, sound: 'slime', name: 'home-walk-name-eric' },
  // 开播前先聊一会儿天，大家管这叫「聊10块钱的」——按时长收费的年代，10 块钱能聊很久。2017 年的录像里这一段就叫这个名字
  { id: 'phone', stop: 'xinling-first', spot: -34, looks: [phone(false), phone(true)], greets: 1, sound: 'coin', signs: [{ text: 'home-walk-phone', x: 9, y: -11, color: '#fff6e6', plate: true }] },
  // BV1EfzQBGEP4 0:59：摄像头往显示器左上角一挂，身后一个屏风就开播
  { id: 'screen', stop: 'xinling-first', spot: 82, looks: [screen(false), screen(true)], greets: 1, stays: true, sound: 'drawer' },
  // 《创世小玩家》那半个月：起名字、两张床、悬空的木块、旅馆手滑做成了道具店又改回来、拆迁办主任（出处见 walk-builder）
  {
    id: 'builder', stop: 'dq-builders', spot: 39, looks: BUILDER, stays: true, halts: true, sound: 'coin',
    plays: [[500, 'hit'], [2300, 'coin']],
    signs: [
      { text: 'home-walk-builder-66', x: 19, y: 3.5, color: '#fff6e6', look: 0 },
      { text: 'home-walk-builder-hash', x: 19, y: 3.5, color: '#ff9fb4', look: 1 },
      { text: 'home-walk-builder', x: 19, y: 3.5, color: '#fff6e6', look: 2 },
    ],
    says: { 1: [{ who: 'nvliu', text: 'home-walk-say-digits', back: true }] },
  },
  {
    id: 'bedroom', stop: 'dq-builders', spot: 124, looks: BEDROOM, stays: true, halts: true, sound: 'land',
    plays: [[700, 'land'], [900, 'talk']],
    signs: [{ text: 'home-walk-bedroom', x: 23, y: -7, color: '#fff6e6', plate: true }],
    says: { 2: [{ who: 'nvliu', text: 'home-walk-say-know' }] },
  },
  {
    id: 'floating', stop: 'dq-builders', spot: 192, lift: 29, looks: FLOATING, bonk: true, stays: true, sound: 'hit',
    says: { 1: [{ who: 'nvliu', text: 'home-walk-say-float' }], 2: [{ who: 'nvliu', text: 'home-walk-say-newton-2' }] },
  },
  {
    id: 'inn', stop: 'dq-builders', spot: 314, looks: HOUSE, stays: true, halts: true, sound: 'crumble', ranks: { 5: 'home-walk-rank-wreck' },
    // 要改成旅馆 → 手滑成了道具店 → 改回旅馆；演完以后踩屋顶才会塌
    plays: [[2100, 'crumble', 'nvliu'], [3300, 'join', 'nvliu']],
    signs: [
      { text: 'home-walk-shop', x: 24, y: 6, color: '#ffe39a', look: 1, small: true },
      ...[2, 3].map((look) => ({ text: 'home-walk-inn', x: 24, y: 14.5, color: '#ffe39a', look, small: true as const })),
      { text: 'home-walk-wreck', x: 30, y: -5, color: '#fff6e6', look: 5, tag: true },
    ],
    says: { 0: [{ who: 'nvliu', text: 'home-walk-say-inn', back: true }], 1: [{ who: 'nvliu', text: 'home-walk-say-shop', back: true }], 5: [{ who: 'nvliu', text: 'home-walk-say-wreck' }, { who: 'nvliu', text: 'home-walk-say-stop' }] },
  },
  {
    id: 'tofu', stop: 'brother-first', spot: 114, looks: TOFU, stays: true, tops: [{ from: 0, to: 42, top: 39 }, { from: 0, to: 42, top: 13 }], sound: 'land',
    plays: [[1000, 'land'], [170, 'land'], [170, 'land'], [170, 'crumble']],
    signs: [{ text: 'home-walk-tofu-1', x: 21, y: 2, color: '#fff6e6', look: 0 }, ...[1, 2, 3].map((look) => ({ text: 'home-walk-tofu-1', x: 21, y: 2, color: '#fff6e6', look })), { text: 'home-walk-tofu-2', x: 21, y: 2, color: '#ffe39a', look: 4 }, { text: 'home-walk-name-zhuang', x: 21, y: 31.5, color: '#ffe3a3', small: true }],
  },
  {
    id: 'granny-call', stop: 'duoduo-lail', spot: 98, looks: GRANNY_CALL, near: -13, sound: 'talk', names: [{ text: 'home-walk-name-granny', x: 29 }, { text: 'home-walk-name-mom', x: 88 }],
    plays: [[400, 'talk'], [160], [160, 'talk'], [160], [420, 'dress', 'paopao', CALL_VOICES[0].src], [2800, undefined, 'paopao', CALL_VOICES[1].src], [CALL_VOICES[1].ms + 60, undefined, undefined, CALL_VOICES[2].src], [CALL_VOICES[2].ms + 500, 'land']],
    signs: [{ text: 'home-walk-call-1', x: 29, y: 2, color: '#fff6e6', tag: true, look: 5 }, { text: 'home-walk-call-2', x: 77, y: 4, color: '#ffe39a', tag: true, look: 6 }, { text: 'home-walk-call-3', x: 77, y: -4, color: '#ffe39a', tag: true, look: 7 }],
  },
  // 冒险岛怀旧服：他们在「绿水灵」区；五个家族的旗一面面升起来，走过联盟的拱门就亮（见 maple-art）
  { id: 'server', stop: 'back-maple', spot: 110, looks: [POST], sound: 'land', signs: [{ text: 'home-walk-sign-server', x: 9, y: -9, color: '#d5f5c0', plate: true }] },
  ...CLANS.map((clan, i): WalkProp => ({
    id: `clan-${clan.id}`, stop: 'maple-alliance', spot: 50 + i * 26, looks: clanFlags(i), greets: 2, stays: true, sound: 'join',
    signs: [{ text: clan.text, x: 10.5, y: 5, color: '#fff6e6', look: 2, cover: true }],
  })),
  { id: 'alliance', stop: 'maple-alliance', spot: 188, looks: ALLIANCE, greets: 1, stays: true, party: true, sound: 'clear', tops: [{ from: 0, to: 64, top: 46 }], signs: [{ text: 'home-walk-alliance', x: 32, y: 4, color: '#8d84ad', look: 0 }, { text: 'home-walk-alliance', x: 32, y: 4, color: '#ffcf4d', look: 1 }] },
  { id: 'elnath', stop: 'maple-orbis', spot: 172, looks: [POST], sound: 'land', signs: [{ text: 'home-walk-sign-elnath', x: 9, y: -9, color: '#e6f3ff', plate: true }] },
  { id: 'mine', stop: 'maple-orbis', spot: 315, looks: [POST], sound: 'land', signs: [{ text: 'home-walk-sign-mine', x: 9, y: -9, color: '#ffcf4d', plate: true }] },
  // 2017.04.22《寻找霹雳侠》：画架上一道题，头上四个答案，顶哪个算选哪个（出处见 walk-friends）
  {
    id: 'pili', stop: 'cat-fishing', spot: 246, looks: [PILI_BOARD], halts: true, sound: 'land',
    signs: [{ text: 'home-walk-pili', x: 23, y: 4, color: '#ffe3a3' }, { text: 'home-walk-pili-ask', x: 23, y: 15, color: '#fff6e6', small: true }],
  },
  // 桌子、盔甲都跳不上去：站上去正好把大梁和凯源挡住
  {
    id: PILI_CREW, stop: 'cat-fishing', spot: 312, looks: PILI_TABLE, tops: [], greets: 1, stays: true, sound: 'join',
    names: [{ text: 'home-walk-name-liang', x: 11 }, { text: 'home-walk-name-kai', x: 62 }],
  },
  // 两个两个挨着，中间空出一段给壮壮站
  ...(['a', 'b', 'c', 'd'] as const).map((letter, i): WalkProp => ({
    id: `answer-${letter}`, stop: 'cat-fishing', spot: 313 + i * 16 + (i > 1 ? 10 : 0), lift: 29, looks: answerArt(letter), bonk: true, stays: true, sound: letter === RIGHT ? 'coin' : 'hit', answer: letter,
    signs: [{ text: ANSWERS[letter], x: 7, y: 4, color: '#fff6e6', tag: true, small: true, look: 0 }],
  })),
  // 2016.06.29 大周的集体宿舍：一人挑一个床号，4 号留给她（出处见 walk-friends）
  {
    id: 'dorm', stop: 'dazhou-revival-2016', spot: 84, looks: DORM, greets: 1, stays: true, halts: true, sound: 'dress',
    signs: [
      ...DORM_TAGS.map(([text, x]) => ({ text, x, y: 13.5, color: '#fff6e6', tag: true as const, small: true as const })),
      { text: 'home-walk-citizen-bai', x: 77, y: 13.5, color: '#fff6e6', look: 0, tag: true, small: true },
      { text: 'home-walk-citizen-bed', x: 79, y: 11, color: '#fff6e6', look: 1, plate: true, small: true },
    ],
  },
  {
    id: 'citizens', stop: 'dazhou-mc', spot: 244, looks: CITIZENS, greets: 2, stays: true, halts: true, sound: 'land',
    signs: [
      ...CITIZEN_TAGS.map((y, look) => ({ text: 'home-walk-citizen-bai', x: 10, y, look, color: '#fff6e6', tag: true as const })),
      { text: 'home-walk-citizen-k', x: 31, y: 10, color: '#fff6e6', tag: true },
    ],
  },
  // 动森那座岛上的梨树、飘过来的礼物（出处见 walk-isle）
  { id: 'pear-tree', stop: 'animal-crossing', spot: 138, looks: PEAR_TREE, stays: true, sound: 'slime' },
  { id: 'balloon', stop: 'animal-crossing', spot: 124, lift: 23, looks: BALLOON, bonk: true, stays: true, eaten: true, rain: 'bell', sound: 'coin' },
  {
    id: 'nasdaq', stop: 'shishizi', spot: 306, looks: NASDAQ, greets: 1, stays: true, halts: true, sound: 'clear',
    signs: [{ text: 'home-walk-nasdaq', x: 29, y: -6, color: '#fff6e6', plate: true }, { text: 'home-walk-nasdaq-code', x: 29, y: 30.5, color: '#a9b9ee' }],
  },
  // 「我推荐你读……」：BV12Y411F7WZ，同一条推荐被水友刷了四千遍
  // 书名直接写在封面上，不用一本一本点开
  {
    id: 'book-solitude', stop: 'dazhou-mc', spot: 358, sound: 'dress',
    looks: [book(19, 28, '#4f9a6c', '#2f6a49', [[6, 20, 3, 2, '#ffc22e'], [11, 20, 3, 2, '#ffc22e'], [7, 22, 2, 2, '#ffc22e'], [11, 22, 2, 2, '#ffc22e'], [9, 20, 2, 5, '#241d33']])],
    signs: [{ text: 'home-walk-cover-1', x: 10, y: 4, color: '#fff6e6', cover: true }],
  },
  {
    id: 'book-city', stop: 'dazhou-mc', spot: 379, sound: 'dress',
    looks: [book(23, 28, '#3a7fb5', '#235a85', [[5, 22, 3, 5, '#c9f0ff'], [8, 19, 3, 8, '#fff6e6'], [11, 23, 3, 4, '#c9f0ff'], [14, 18, 4, 9, '#fff6e6'], [18, 21, 2, 6, '#c9f0ff'], [15, 20, 1, 1, '#235a85'], [15, 23, 1, 1, '#235a85'], [9, 22, 1, 1, '#235a85']])],
    signs: [{ text: 'home-walk-cover-2', x: 12, y: 4, color: '#fff6e6', cover: true }],
  },
  {
    id: 'book-death-life', stop: 'dazhou-mc', spot: 404, sound: 'dress',
    looks: [book(29, 34, '#cf4238', '#932b26', [[4, 28, 22, 4, '#241d33'], [6, 30, 3, 1, '#ffc22e'], [12, 30, 3, 1, '#ffc22e'], [18, 30, 3, 1, '#ffc22e'], [23, 26, 1, 3, '#fff6e6'], [22, 26, 3, 1, '#ffe39a']])],
    signs: [{ text: 'home-walk-cover-3', x: 15, y: 4, color: '#fff6e6', cover: true }],
  },
  // 2018.08.25 大周最终回，大家坐成一排拍的合影：BV1hW411D7qV P1 1:02:58 起
  { id: 'group', stop: 'shishizi', spot: 182, looks: GROUP, greets: 1, sound: 'join' },
  // 《结石记》里打车去医院那一段，怎么开、谁说什么见 walk-taxi
  ...LIGHTS.map((one): WalkProp => ({ id: one.id, stop: TAXI.stop, spot: one.spot, looks: LIGHT, sound: 'dress' })),
  ...PLATES.map((spot, i): WalkProp => ({ id: `plate-${i + 1}`, stop: TAXI.stop, spot, looks: [PLATE], sound: 'land' })),
  // 两辆车排在红绿灯和牌子后面写：杆子要在车后头
  { id: 'jam', stop: TAXI.stop, spot: JAM_AT, looks: [JAM], sound: 'honk' },
  { id: TAXI.id, stop: TAXI.stop, spot: TAXI.spot, looks: [CAB], sound: 'honk' },
  // 《结石记》里她一个人跑的那几趟：找水、碰上修售货机的、取钱（出处见 walk-errand）
  {
    id: 'signpost', stop: 'zhushi-ji', spot: 182 + TAXI.road, looks: SIGNPOST, stays: true, sound: 'land',
    plays: [[1900, 'land'], [240, 'land'], [240, 'land'], [240, 'land']],
    signs: SIGNPOST_WORDS,
    says: { 0: [{ who: 'zhuangGrey', text: 'home-walk-say-thirsty' }] },
  },
  {
    id: 'boiler', stop: 'zhushi-ji', spot: 240 + TAXI.road, looks: BOILER, stays: true, sound: 'drawer', greets: 1,
    signs: [{ text: 'home-walk-sign-boiler', x: 22, y: 1.5, color: '#fff6e6' }],
    says: { 1: [{ who: 'nvliu', text: 'home-walk-say-boiler', voice: ERRAND_VOICES.boiler }] },
  },
  {
    id: 'vending', stop: 'zhushi-ji', spot: 322 + TAXI.road, looks: VENDING, stays: true, sound: 'land', greets: 1,
    says: {
      1: [{ who: 'nvliu', text: 'home-walk-say-buying', voice: ERRAND_VOICES.buying }, { who: 'nvliu', text: 'home-walk-say-fixer', voice: ERRAND_VOICES.fixer }],
      2: [{ who: 'nvliu', text: 'home-walk-say-phone', voice: ERRAND_VOICES.phone }, { who: 'nvliu', text: 'home-walk-say-year', voice: ERRAND_VOICES.year }],
    },
  },
  {
    id: 'atm', stop: 'zhushi-ji', spot: 428 + TAXI.road, looks: ATM, stays: true, sound: 'land',
    plays: [[400, 'talk', undefined, ERRAND_VOICES.atm.src], [1050, 'hit'], [780, 'talk'], [770, 'hit'], [1050, 'talk'], [750, 'hit'], [840, 'talk'], [360, 'hit'], [430, 'talk'], [420, 'hit'], [400, 'talk'], [550, 'coin']],
    signs: [{ text: 'home-walk-sign-atm', x: 21, y: 1, color: '#fff6e6' }, ...SHORT_OF.map((look) => ({ text: 'home-walk-atm-short', x: 21, y: 26, look, color: '#ff9d8a' }))],
    later: [{ who: 'nvliu', text: 'home-walk-say-hundred', voice: ERRAND_VOICES.hundred }],
  },
  // 2018.02.22 那场直播 1:30:18 起，她啃了一根甘蔗。挡在路当中，跳一下、顶一下都算啃一口，三口啃完才过得去；不给称号（维护者觉得「甘蔗精」不好听）
  {
    id: 'cane', stop: 'zhushi-ji', spot: 644 + TAXI.road, looks: [cane(0), cane(1), cane(2), cane(3)], sound: 'land', eaten: true, bars: true,
    signs: [-8, 5, 16].map((y, look) => ({ text: 'home-walk-cane', x: 11, y, look, color: '#fff6e6', tag: true as const })),
  },
  // 领证前一年半，两个人一起玩过《双人成行》（2021-03-29～30，条目 2021-03-29-live-01）：分屏两边各一个，最后走到一块儿。
  // 牌子上的字是本站第三幕的标题，拿游戏名开的玩笑；没查到她自己说过，别写成她的话
  {
    id: 'two-player', stop: 'kemu-2', spot: 96, looks: [duo(0), duo(1), duo(2)], greets: 2, stays: true, sound: 'join',
    signs: [{ text: 'home-walk-two', x: 18, y: -5, color: '#fff6e6', plate: true, look: 2 }],
  },
  // 2021 年底到 2022 年的心灵砒霜：三封信念完，掐着人中倒下去，魂飘出来（出处见 walk-letters）
  {
    id: 'letters', stop: 'kemu-2', spot: 166, looks: LETTER_LOOKS, sound: 'talk',
    plays: [[250, 'talk'], [600, 'talk'], [600, 'talk'], [900, 'dress'], [750], [170, 'land'], [260, 'ending'], [170], [170]],
    signs: [
      { text: 'home-walk-letter-strong', x: LETTER_LEFT, y: 6.5, color: '#241d33', from: 1, left: true, small: true },
      { text: 'home-walk-letter-chicken', x: LETTER_LEFT, y: 11.5, color: '#241d33', from: 2, left: true, small: true },
      { text: 'home-walk-letter-nature', x: LETTER_LEFT, y: 16.5, color: '#241d33', from: 3, left: true, small: true },
    ],
  },
  // 《66小百科》里她自己念的几个外号；石狮子在旁边有一处
  {
    id: 'rack', stop: 'shishizi', spot: 58, looks: [rack(-1), rack(0), rack(1), rack(2)], sound: 'dress',
    ranks: { 1: 'home-walk-rank-mop', 2: 'home-walk-rank-jinyue', 3: 'home-walk-rank-chip' },
    signs: [
      { text: 'home-walk-rank-mop', x: 22, y: 6, color: '#241d33' },
      { text: 'home-walk-rank-jinyue', x: 22, y: 17, color: '#241d33' },
      { text: 'home-walk-rank-chip', x: 22, y: 28, color: '#241d33' },
    ],
  },
]

/** 壮壮在枫树下加入的时候，她头顶的名字被改成了这个：BV1zuZnY6E2E 2:49，壮壮帮她玩过号以后说要改的 */
export const BROTHER_RANK = 'home-walk-rank-brother'

/** 下一个样子 */
/** 有没有话要说：有的话她站住听完 */
export const talks = (prop: WalkProp): boolean => prop.says !== undefined || (prop.plays ?? []).some((act) => act[3])

/** 说过、演完以后停在第几个样子。演完还能接着变的（那栋小楼踩上去会塌），停在演完那一刻 */
export const restOf = (prop: WalkProp): number => Math.min(prop.looks.length - 1, prop.plays?.length ?? Infinity)

export const nextLook = (prop: WalkProp, look: number): number => (look + 1 < prop.looks.length ? look + 1 : prop.stays ? look : 0)

