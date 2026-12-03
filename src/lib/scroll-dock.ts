/**
 * 手机端浮窗「向下滚动收起、向上滚动出现」的判断逻辑（纯函数，便于测试）。
 *
 * acc 是同一方向上累计的位移：向下为正、向上为负，换方向时从新方向重新累计。
 * 停止滚动（dy 为 0）不改变任何状态——读正文时手是停着的，停下就弹出会再次挡字。
 */
export const SCROLL_DOCK_THRESHOLD = 24
/** 离页顶 / 页底这么近时一律出现 */
export const SCROLL_DOCK_EDGE = 80

export type ScrollDockState = { hidden: boolean; acc: number }

export type ScrollDockInput = {
  /** 本次滚动相对上一次的位移（正数向下） */
  dy: number
  scrollY: number
  viewportHeight: number
  documentHeight: number
  /** 焦点在浮窗内或用户刚点过它：不收起 */
  locked: boolean
}

export const SCROLL_DOCK_INITIAL: ScrollDockState = { hidden: false, acc: 0 }

export function nextScrollDockState(prev: ScrollDockState, input: ScrollDockInput): ScrollDockState {
  const { dy, scrollY, viewportHeight, documentHeight, locked } = input

  if (locked) return { hidden: false, acc: 0 }
  if (scrollY < SCROLL_DOCK_EDGE || documentHeight - (scrollY + viewportHeight) < SCROLL_DOCK_EDGE) {
    return { hidden: false, acc: 0 }
  }
  if (dy === 0) return prev

  const sameDirection = prev.acc === 0 || Math.sign(prev.acc) === Math.sign(dy)
  const acc = (sameDirection ? prev.acc : 0) + dy

  if (acc > SCROLL_DOCK_THRESHOLD) return { hidden: true, acc }
  if (acc < -SCROLL_DOCK_THRESHOLD) return { hidden: false, acc }
  return { hidden: prev.hidden, acc }
}
