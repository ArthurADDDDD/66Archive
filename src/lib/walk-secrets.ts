import type { Rect, WalkArt } from './walk-art'

/**
 * 藏在高处的小惊喜。页面上一个字都不提，跳得上去的人自己碰见。
 * 「怎么上去」只写在 docs/research/visual-redesign-checkpoint.md 里，不写给读者看。
 */

/** 站到那儿，天上就落下来一阵：枫叶、信、鱼丸、小石头、爱心、橘子；动森那只礼物盒里掉的是铃钱。`from`：离地至少这么高才算（同一件东西矮的地方不算） */
export type RainKind = 'leaf' | 'letter' | 'ball' | 'stone' | 'heart' | 'orange' | 'bell'
export const RAINS: Readonly<Record<string, { kind: RainKind; from: number }>> = {
  'stop:back-maple': { kind: 'leaf', from: 44 },
  'sign:xinling-first': { kind: 'letter', from: 0 },
  'prop:fishballs': { kind: 'ball', from: 0 },
  'roof:home-walk-roof-hospital': { kind: 'stone', from: 0 },
  'stop:double-mode': { kind: 'heart', from: 0 },
  // 抡大锤的山上有一截出了名的橘子路
  'piece:getting-over-it': { kind: 'orange', from: 40 },
}

const small = (w: number, h: number, rects: readonly Rect[]): WalkArt => ({ w, h, rects })
export const RAIN_ART: Readonly<Record<RainKind, WalkArt>> = {
  leaf: small(5, 5, [[2, 0, 1, 5, '#c9602a'], [0, 1, 5, 2, '#ff8a3c'], [1, 0, 3, 4, '#ff8a3c'], [2, 1, 1, 3, '#ffc22e']]),
  letter: small(7, 5, [[0, 0, 7, 5, '#fff6e6'], [0, 4, 7, 1, '#c9b99a'], [1, 1, 1, 1, '#c9b99a'], [5, 1, 1, 1, '#c9b99a'], [2, 2, 1, 1, '#c9b99a'], [4, 2, 1, 1, '#c9b99a'], [3, 2, 1, 1, '#ff6b6b']]),
  ball: small(5, 5, [[1, 0, 3, 5, '#fff6e6'], [0, 1, 5, 3, '#fff6e6'], [1, 4, 3, 1, '#d9cfbb'], [1, 1, 1, 1, '#ffffff']]),
  stone: small(4, 4, [[1, 0, 2, 4, '#c9b99a'], [0, 1, 4, 2, '#c9b99a'], [1, 1, 1, 1, '#fff6e6'], [2, 3, 1, 1, '#8f7f63']]),
  orange: small(5, 5, [[1, 0, 3, 5, '#ff9d2e'], [0, 1, 5, 3, '#ff9d2e'], [1, 1, 1, 1, '#ffd98a'], [2, 0, 2, 1, '#5fae7d'], [1, 4, 3, 1, '#d9771c']]),
  bell: small(6, 7, [[1, 3, 4, 4, '#ffd23e'], [0, 4, 6, 2, '#ffd23e'], [2, 1, 2, 2, '#c98a1c'], [1, 0, 4, 1, '#ffd23e'], [2, 4, 2, 2, '#c98a1c']]),
  heart: small(5, 5, [[0, 1, 5, 2, '#ff6f83'], [0, 0, 2, 1, '#ff6f83'], [3, 0, 2, 1, '#ff6f83'], [1, 3, 3, 1, '#ff6f83'], [2, 4, 1, 1, '#ff6f83'], [1, 1, 1, 1, '#ffd0d8']]),
}

/** 看不见的箱子：从底下顶到才现身。星星让她跑得飞快、一闪一闪；蘑菇让她变大一阵 */
export type Power = 'star' | 'big'
export type HiddenBlock = { id: string; stop: string; spot: number; lift: number; gives: Power }
export const HIDDEN: readonly HiddenBlock[] = [
  // 大周那盏路灯的灯罩上再往上
  { id: 'hidden-star', stop: 'dazhou-mc', spot: 228, lift: 64, gives: 'star' },
  // 写着三封信的那台大电脑，屏幕正中往上
  { id: 'hidden-big', stop: 'kemu-2', spot: 208, lift: 62, gives: 'big' },
]
export const BLOCK: WalkArt = small(14, 14, [[0, 0, 14, 14, '#241d33'], [1, 1, 12, 12, '#a9713f'], [1, 1, 12, 1, '#c98d55'], [1, 12, 12, 1, '#7a5230'], [2, 2, 1, 1, '#7a5230'], [11, 2, 1, 1, '#7a5230'], [2, 11, 1, 1, '#7a5230'], [11, 11, 1, 1, '#7a5230']])
export const GIFTS: Readonly<Record<Power, WalkArt>> = {
  star: small(9, 9, [[4, 0, 1, 9, '#ffc22e'], [3, 2, 3, 5, '#ffc22e'], [0, 3, 9, 2, '#ffc22e'], [1, 5, 7, 1, '#ffc22e'], [2, 6, 5, 1, '#ffc22e'], [1, 7, 2, 2, '#ffc22e'], [6, 7, 2, 2, '#ffc22e'], [3, 4, 1, 2, '#241d33'], [5, 4, 1, 2, '#241d33']]),
  big: small(10, 9, [[2, 0, 6, 1, '#e0483e'], [1, 1, 8, 1, '#e0483e'], [0, 2, 10, 3, '#e0483e'], [3, 1, 3, 2, '#fff6e6'], [0, 3, 2, 2, '#fff6e6'], [8, 3, 2, 2, '#fff6e6'], [2, 5, 6, 4, '#ffdcc4'], [3, 6, 1, 2, '#241d33'], [6, 6, 1, 2, '#241d33']]),
}
/** 星星、蘑菇管多久 */
export const POWER_MS = 11000
/** 吃了星星跑多快 */
export const RUSH = 1.7
