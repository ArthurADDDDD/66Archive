/** 「跳过对话」：开关在录音机的面板里（BgmPlayer），路上的人（HomeWalk）跟着它走。这台机器上记住 */
const KEY = 'chronicle-66-walk-haste'
export const WALK_HASTE_EVENT = '66archive:walk-haste'

export function walkHaste(): boolean {
  try { return window.localStorage.getItem(KEY) === '1' } catch { return false }
}

export function setWalkHaste(on: boolean) {
  try { window.localStorage.setItem(KEY, on ? '1' : '0') } catch { /* 存不了就只管这一次 */ }
  window.dispatchEvent(new CustomEvent<boolean>(WALK_HASTE_EVENT, { detail: on }))
}
