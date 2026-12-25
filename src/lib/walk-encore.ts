import type { SpriteName } from './pixel-art'

/**
 * 演过、说过一遍的，站在跟前按 V 再来一遍。第一回还是走到就自己演，从第二回起由她按。
 * E 不碰这些：E 管抱狗放狗、上车下车、坐秋千，抱着狗跟人说话不会把狗放下。
 */
export type Encore = {
  /** `talk` 人说的话，`show` 路边演一小段的，`photo` 雪人合影，`boss` 扎昆，`ride` 出租车（它归 E，这里只管远远地冒三个点） */
  kind: 'talk' | 'show' | 'photo' | 'boss' | 'ride'
  id: string
  /** 提示冒在谁头上；路边的东西冒在它自己上面 */
  who?: SpriteName
  /** 从第几格到第几格算站在跟前，`at` 是它自己在哪 */
  from: number
  to: number
  at: number
  /** 第一回已经过了，这会儿也没在演 */
  ready: () => boolean
}

/** 还差这么多格走到跟前：先冒三个点，告诉人这儿有话说（《魔兽世界》《星露谷物语》的气泡也是远了淡、近了亮） */
export const NOTICE = 44

/** 站在 `x`，够得着的里面挑最近的一样；`spare`：再远这么多格也算 */
export function encoreAt(all: readonly Encore[], x: number, spare = 0): Encore | null {
  let best: Encore | null = null
  for (const one of all) {
    if (x < one.from - spare || x > one.to + spare || !one.ready()) continue
    if (!best || Math.abs(x - one.at) < Math.abs(x - best.at)) best = one
  }
  return best
}

/** 站在出租车跟前按 E：手里抱着狗就带它一起上；狗在地上，挑近的那样 */
export const picksCab = ({ x, cab, car, pal }: { x: number; cab: number | null; car: number | null; pal: { held: boolean; gap: number } }): boolean =>
  cab !== null && (car === null || Math.abs(x - cab) <= Math.abs(x - car)) && (pal.held || Math.abs(x - cab) < pal.gap + 20)
