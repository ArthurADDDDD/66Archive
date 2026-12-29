import { useSyncExternalStore } from 'react'
import type { SpriteName } from './pixel-art'
import type { SceneSpot } from './live-script'

/**
 * 后台「现场编辑」里正摆着小游戏的哪一场。普通访客这里永远是 null。
 *
 * 平时台词一闪而过、只在走到那儿才有，改字的人点不到。摆场的时候小游戏整个重开，直接站到那一站
 * （借的是「刷新以后接着上次的地方」那一套），点了哪句，哪句就停在说话的人头顶不走。
 */
export type LiveStage = {
  /** 换一场就加一，小游戏跟着重开 */
  n: number
  title: string
  spot: SceneSpot
  /** 这一场的每一句 */
  texts: readonly string[]
  /** 停住的那一句，和说它的人 */
  text: string | null
  who: SpriteName | null
}

let stage: LiveStage | null = null
const listeners = new Set<() => void>()

export function setLiveStage(next: LiveStage | null) {
  stage = next
  for (const listener of listeners) listener()
}
export const getLiveStage = () => stage
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }

export const useLiveStage = (): LiveStage | null => useSyncExternalStore(subscribe, getLiveStage, () => null)
