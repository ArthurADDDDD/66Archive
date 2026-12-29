import type { WalkFind } from './walk-play'

/** 路上能捡的小东西和捡到了哪些：HomeWalk 放进来，彩蛋手册第一栏拿去画 */
export interface WalkBag { all: readonly WalkFind[]; found: readonly WalkFind[] }

const EMPTY: WalkBag = { all: [], found: [] }
let bag = EMPTY
const watchers = new Set<() => void>()

export const walkBag = () => bag
export const noBag = () => EMPTY
export function setWalkBag(next: WalkBag) {
  bag = next
  for (const watcher of watchers) watcher()
}
export function watchWalkBag(watcher: () => void) {
  watchers.add(watcher)
  return () => { watchers.delete(watcher) }
}
