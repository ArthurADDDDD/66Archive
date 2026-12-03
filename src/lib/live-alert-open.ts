/**
 * 「打开开播提醒订阅弹窗」的全站唤起点。
 *
 * 订阅弹窗在全站只挂一份（见 LiveAlertHost），入口（首页按钮、页脚链接、直播状态面板）
 * 只负责发出这个请求，谁也不持有弹窗的开关状态。用 window 上的自定义事件而不是
 * context：入口分散在服务端组件的子树里，事件不要求它们处在同一个 Provider 下，
 * 也不会让入口组件为了拿到 context 而变重。
 */
export const LIVE_ALERT_OPEN_EVENT = 'live-alert:open'

export type LiveAlertOpenRequest = {
  /** 弹窗关闭后把焦点还给谁；不给就还给发出请求时的焦点元素（若它还在页面上）。 */
  returnFocus?: HTMLElement | null
  /** 后台生成的一次性测试码；只有从测试链接进来时才有。 */
  testCode?: string
}

type Target = Pick<EventTarget, 'addEventListener' | 'removeEventListener' | 'dispatchEvent'>

function globalTarget(): Target | null {
  return typeof window === 'undefined' ? null : window
}

/** 请求打开订阅弹窗。没有浏览器环境（服务端渲染）时什么也不做。 */
export function openLiveAlertSignup(request: LiveAlertOpenRequest = {}, target: Target | null = globalTarget()) {
  target?.dispatchEvent(new CustomEvent<LiveAlertOpenRequest>(LIVE_ALERT_OPEN_EVENT, { detail: request }))
}

/** 订阅「打开请求」；返回取消订阅函数。 */
export function onLiveAlertOpen(handler: (request: LiveAlertOpenRequest) => void, target: Target | null = globalTarget()): () => void {
  if (!target) return () => {}
  const listener = (event: Event) => handler((event as CustomEvent<LiveAlertOpenRequest>).detail ?? {})
  target.addEventListener(LIVE_ALERT_OPEN_EVENT, listener)
  return () => target.removeEventListener(LIVE_ALERT_OPEN_EVENT, listener)
}
