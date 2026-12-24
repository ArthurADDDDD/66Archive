import { BANNER } from './walk-builder'
import { DIVING, DIVING_LEDGES, DIVING_POOL, KIT, PLOT, TOWN, TOWN_BOARD, TOWN_FLAG, TOWN_LEDGES } from './dazhou-town'
import type { WalkArt } from './walk-art'
import { PIER } from './walk-boat'
import { BLOOMS, FLAMINGO, HOUSE, LETTERBOX, SWING } from './walk-isle'
import { CAIRN, GIRDER, GIRDER_AT } from './walk-pot'
import { CLOTHS } from './walk-dunes'
import { topsOf } from './walk-tops'
import { LICENCE } from './walk-licence'

/**
 * 大周在那条路上占的三段：2015 年的建筑大赛、2016 年复兴、2017 年第三季那座城。
 * 近处的在 dazhou-town，远处的在 dazhou-land。画的是哪场录像的哪一秒，那两个文件里各自写着。
 */
export type StopSign = { text: string; x: number; y: number; on?: string }

/** 这几站的主角不在 WALK_ART 里 */
export const STOP_ART: Readonly<Record<string, WalkArt>> = { 'dq-builders': BANNER, 'dazhou-formed': PLOT, 'dazhou-revival-2016': KIT, 'dazhou-mc': TOWN, licence: LICENCE, 'cat-fishing': PIER, 'getting-over-it': CAIRN, 'animal-crossing': HOUSE }

const board = TOWN_BOARD.x + TOWN_BOARD.w / 2
export const STOP_SIGNS: Readonly<Record<string, readonly StopSign[]>> = {
  'dazhou-formed': [{ text: 'home-walk-sign-plot', x: 16, y: -5 }],
  licence: [{ text: 'home-walk-sign-licence', x: 11.5, y: 6, on: '#ffc22e' }],
  'dazhou-revival-2016': [{ text: 'home-walk-sign-kit', x: 20, y: -14 }],
  'cat-fishing': [{ text: 'home-walk-sign-pier', x: 13, y: -9 }],
  'getting-over-it': [{ text: 'home-walk-sign-cairn', x: 12, y: -10 }],
  'animal-crossing': [{ text: 'home-walk-sign-isle', x: 21, y: -9 }],
  // 城门上那块匾：BV1gx411n7Rf P2 1092 秒，下面一行后半截是青色的
  'dazhou-mc': [
    { text: 'home-walk-town-1', x: board, y: TOWN_BOARD.y + 1.5, on: '#ffd79a' },
    { text: 'home-walk-town-2', x: board - 7.5, y: TOWN_BOARD.y + 8.5, on: '#ffd79a' },
    { text: 'home-walk-town-3', x: board + 6.5, y: TOWN_BOARD.y + 8.5, on: '#7fe3ff' },
  ],
}

/** 每一站的主角从它的第几格开始画 */
const HERO = 10
const DIVE_AT = 160
/** 路边另外立着的大件；`lift`：悬着的，底离脚下的地几格 */
export const PIECES: readonly { stop: string; spot: number; art: WalkArt; lift?: number }[] = [
  { stop: 'dazhou-mc', spot: DIVE_AT, art: DIVING },
  { stop: 'journey-video-2013', spot: 104, art: CLOTHS[0] },
  { stop: 'journey-video-2013', spot: 159, art: CLOTHS[1] },
  { ...GIRDER_AT, art: GIRDER },
  { stop: 'animal-crossing', spot: 58, art: LETTERBOX },
  { stop: 'animal-crossing', spot: 112, art: BLOOMS },
  { stop: 'animal-crossing', spot: 86, art: FLAMINGO },
  { stop: 'animal-crossing', spot: 184, art: SWING },
]
/** 城墙、城门、大殿、木塔、跳水台都能上去 */
export const TOWN_STEPS = [...TOWN_LEDGES.map((one) => ({ ...one, from: one.from + HERO, to: one.to + HERO })), ...[...DIVING_LEDGES, ...topsOf(DIVING).filter(({ top }) => top > 30).map((one) => ({ ...one, id: 'dive-crate' }))].map((one) => ({ ...one, from: one.from + DIVE_AT, to: one.to + DIVE_AT }))]
/** 跳台底下的水，相对那一站 */
export const POOL = { stop: 'dazhou-mc', from: DIVE_AT + DIVING_POOL.from, to: DIVE_AT + DIVING_POOL.to } as const
/** 站到城门那块匾上，头顶亮出来的称号 */
export const THRONE = { on: 'board', rank: 'home-walk-rank-empress' } as const
/** 塔顶那根旗杆：爬到 `on` 这层台子，旗就升起来 */
export const FLAG = {
  stop: 'dazhou-mc',
  on: 'tower',
  spot: HERO + TOWN_FLAG.x + 1,
  low: TOWN.h - 18,
  high: TOWN.h - TOWN_FLAG.y - 10,
  art: { w: 15, h: 9, rects: [[0, 0, 15, 9, '#e0483e'], [0, 8, 15, 1, '#a8323c'], [14, 1, 1, 7, '#a8323c'], [4, 2, 7, 1, '#ffc22e'], [4, 3, 1, 4, '#ffc22e'], [10, 3, 1, 4, '#ffc22e'], [6, 4, 3, 1, '#ffc22e'], [7, 5, 1, 2, '#ffc22e']] } satisfies WalkArt,
} as const

/** 远景比路走得慢多少：近一点的城、再远一点的楼影子 */
export const LAND_PACE = 0.55
/**
 * 远景分三块：`from`、`w` 是在 LAND 里的哪一截；她走到 `stop` 往后 `spot` 格的时候，这一块正好在画面偏右的地方。
 * 2017 年那座城在她走到跟前之前就收起来，换成近处能上去的那座。
 */
export const LAND_PARTS = [
  { from: 0, w: 144, stop: 'dazhou-formed', spot: 100 },
  { from: 144, w: 152, stop: 'dazhou-revival-2016', spot: -10 },
  // 坐在船上的时候，那座城在水对岸
  { from: 296, w: 244, stop: 'cat-fishing', spot: 128 },
] as const
/** 离城门还有这么多格，远处那座就不用再画了 */
export const LAND_GONE = 96
