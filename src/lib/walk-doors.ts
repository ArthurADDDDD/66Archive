import { douyuRoomId } from '@/config/site'
import { digits, door, WALK_ART, type Rect, type WalkArt } from './walk-art'

/**
 * 两扇会动的门：斗鱼那扇，她说完 see you around~ 就关上；抖音那扇关着等她，她到了才打开，门后面的人都跑出来。
 * 每扇三个样子，从没动过到动完。
 */
export const BYE_DOOR = 'see-you-around'
export const BACK_DOOR = 'back-again'

const [FRAME, INSIDE, LEAF, PLATE] = ['#3f5fa8', '#ffe3a3', '#e39a35', '#7fe3ff']
export const DOORS: Readonly<Record<string, readonly [WalkArt, WalkArt, WalkArt]>> = {
  [BYE_DOOR]: [WALK_ART.door, door(FRAME, INSIDE, LEAF, PLATE, douyuRoomId, 13), door('#2c3a70', '#141c3c', '#223060', '#4a5a96', douyuRoomId, 18)],
  [BACK_DOOR]: [door('#6b3a5c', '#141c3c', '#8f4a66', '#141c3c', null, 18), door('#c2566a', INSIDE, '#ff6f83', '#141c3c', null, 13), WALK_ART.doorAgain],
}
export const DOOR_DONE = 2

type Look = { hair: string; shirt: string; long?: true; glasses?: true; hold: string | 'board' | 'heart' }
const SKIN = '#ffdcc4'
const INK = '#241d33'

/** 等着她的人，13×18：一只手垂着、一只手举着东西晃 */
function fan({ hair, shirt, long, glasses, hold }: Look): WalkArt {
  const rects: Rect[] = [
    [4, 5, 5, 1, hair], [3, 6, 7, 2, hair], [3, 8, 7, 3, SKIN], [3, 8, 1, long ? 5 : 1, hair], [9, 8, 1, long ? 5 : 1, hair],
    [5, 9, 1, 1, INK], [7, 9, 1, 1, INK], ...(glasses ? [[4, 9, 1, 1, '#6f7799'], [6, 9, 1, 1, '#6f7799'], [8, 9, 1, 1, '#6f7799']] as Rect[] : []),
    [4, 11, 5, 4, shirt], [4, 15, 2, 3, '#3a4a86'], [7, 15, 2, 3, '#3a4a86'],
  ]
  if (hold === 'board') {
    // 两只手举着牌子
    const board = (y: number): Rect[] => [[1, y, 11, 8, '#fff6e6'], [1, y + 7, 11, 1, '#c9b99a'], ...digits('66', 3, y + 1, '#e0483e'), [2, y + 8, 1, 4 - y, SKIN], [10, y + 8, 1, 4 - y, SKIN]]
    return { w: 13, h: 18, rects, flicker: [board(-3), board(-4)] }
  }
  const heart = (x: number, y: number): Rect[] => [[x - 1, y, 1, 1, '#ff6f83'], [x + 1, y, 1, 1, '#ff6f83'], [x - 1, y + 1, 3, 1, '#ff6f83'], [x, y + 2, 1, 1, '#ff6f83']]
  const up: Rect[] = [[10, 8, 1, 4, SKIN], [2, 11, 2, 1, SKIN], [2, 12, 1, 2, SKIN]]
  return {
    w: 13,
    h: 18,
    rects,
    flicker: hold === 'heart'
      ? [[...up, ...heart(10, 4)], [...up, ...heart(11, 3)]]
      : [[...up, [10, 3, 1, 5, hold]], [...up, [11, 3, 1, 3, hold], [10, 6, 1, 2, hold]]],
  }
}

const LOOKS: readonly Look[] = [
  { hair: '#241d33', shirt: '#5fae7d', hold: '#ff8fb8' },
  { hair: '#5b3a29', shirt: '#ffc22e', long: true, hold: 'heart' },
  { hair: '#241d33', shirt: '#e0483e', glasses: true, hold: '#7fe3ff' },
  { hair: '#7a5230', shirt: '#8f7ad6', hold: 'board' },
  { hair: '#241d33', shirt: '#3f8fc4', long: true, hold: '#ffc22e' },
  { hair: '#3a2a22', shirt: '#ff8a3c', hold: '#ff8fb8' },
]
/** 站在离这一站几格、离地几格（后排高一点）；从最远的开始往外跑 */
export const FANS: readonly { art: WalkArt; spot: number; lift: number }[] = [
  ...[90, 80, 70, 60, 50, 41].map((spot, i) => ({ art: fan(LOOKS[(i * 5 + 3) % 6]), spot, lift: 4 })),
  ...[85, 75, 65, 55, 45].map((spot, i) => ({ art: fan(LOOKS[(i + 4) % 6]), spot, lift: 0 })),
]
/** 他们从门里跑出来：门口在离这一站几格 */
export const DOORWAY = 26
