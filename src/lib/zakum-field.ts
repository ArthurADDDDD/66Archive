/** 打扎昆的场子有多大、人站哪、头盔落在哪。单位是格，坐标是场子自己的：左上角 (0, 0)，脚下的地在 `ground` */
export const FIELD = { w: 242, h: 66, ground: 62, boss: { x: 106, y: 2 }, stand: 70, from: 22, to: 172 } as const
/** 头盔落在哪，从左到右一人一个 */
export const DROPS = [{ who: 'nvliu', x: 164 }, { who: 'duoduo', x: 185 }, { who: 'paopao', x: 200 }, { who: 'zhuang', x: 221 }] as const
export type Wearer = (typeof DROPS)[number]['who']
