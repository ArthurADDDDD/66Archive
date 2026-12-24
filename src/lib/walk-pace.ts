/**
 * 走路的时候跟不跟得上：只看真的画了多久，不看机型。一直掉帧就悄悄收掉一点背景里的小动静，缓过来了再放回来。
 * 不给人选「画质」，也不影响玩：人、台子、说的话一样不少。
 *
 * 0 全都在；1 灯火、水波、星星停着不动（停在哪儿算哪儿，画面不跳）；2 路后面那片大周也淡出去。
 */
export type Pace = 0 | 1 | 2

/** 数这么多帧下一次结论（走着约一秒） */
export const WINDOW = 50
/** 比这慢的算掉了一帧：60 帧的屏幕上是漏了一拍 */
export const SLOW_MS = 26
/** 这么多帧里掉了这么些，才算跟不上 */
export const TOO_MANY = 15
/** 连着这么多次都稳，才放回来一档；放回来又不行，就不再试了 */
export const CALM = 24
/** 刚起步的几帧、切回来的那一帧不算 */
const SKIP = 8
const AWAY_MS = 250

/** `weak`：内存小、核少，只当参考——少等一次就动手 */
export function createPace(weak = false) {
  let level: Pace = 0
  let [seen, dropped, bad, calm, skip, raised] = [0, 0, 0, 0, SKIP, false]
  const settle = (next: Pace) => { level = next; [seen, dropped, bad, calm] = [0, 0, 0, 0]; return level }
  return {
    /** 又要走起来了 */
    start: () => { skip = SKIP },
    /** 这一帧隔了多久；档位变了才返回新的 */
    tick: (ms: number): Pace | null => {
      if (skip > 0 || ms > AWAY_MS) { skip = Math.max(0, skip - 1); return null }
      seen += 1
      if (ms > SLOW_MS) dropped += 1
      if (seen < WINDOW) return null
      const slow = dropped >= TOO_MANY
      const smooth = dropped <= 1
      seen = dropped = 0
      if (slow) {
        calm = 0
        bad += 1
        return level < 2 && bad >= (weak ? 1 : 2) ? settle((level + 1) as Pace) : null
      }
      bad = 0
      calm = smooth ? calm + 1 : 0
      if (level === 0 || raised || calm < CALM) return null
      raised = true
      return settle((level - 1) as Pace)
    },
  }
}
