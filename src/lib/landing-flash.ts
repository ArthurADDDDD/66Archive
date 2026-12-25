/**
 * 落点高亮：跳过去之后给目标元素套一圈会自己退场的光晕。
 *
 * 原本长在 `TimelineRail` 里，只有右侧那条年月轨道用得上。现在节目详情页的
 * 「随机一期」也要落到同一种效果上——同一个页面上「跳到某一条」只该有一种表现，
 * 抄第二遍就会立刻分叉（时长不同、清理时机不同、两处同时亮着）。
 *
 * 状态放在模块级而不是组件里：这是一个作用在 document 上的效果，
 * 全页同一时刻只该有一个落点。谁后跳，谁把上一个摘掉。
 */

/** 落点类名，样式在 globals.css（封面版 / 列表行版各一套动画）。 */
export const LANDED_CLASS = 'timeline-rail-landed'
/** 高亮持续时长，必须与 globals.css 里两条动画的时长一致。 */
export const LANDED_MS = 3600
/** 目标还没渲染时（分批列表）等父级补批次，最多等这么久。 */
const LANDED_WAIT_MS = 3000
const LANDED_POLL_MS = 60

/**
 * 落点光需要同色的半透明版本。传进来的颜色多半是 `var(--…)`，先让浏览器算成 rgb() 再补透明度；
 * 原样返回的话整行会染成实色，浅色字盖在上面看不清。
 * 不用 color-mix()：它一旦不被支持，整条声明都会作废。算不出来就返回 null，用样式里自带的淡底色。
 */
function withAlpha(element: HTMLElement, color: string, alpha: number): string | null {
  const probe = document.createElement('i')
  probe.style.color = color
  probe.style.display = 'none'
  element.appendChild(probe)
  const parts = /^rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(window.getComputedStyle(probe).color)
  probe.remove()
  return parts ? `rgba(${parts[1]}, ${parts[2]}, ${parts[3]}, ${alpha})` : null
}

function clearAccent(element: HTMLElement) {
  element.style.removeProperty('--landed-accent')
  element.style.removeProperty('--landed-accent-wash')
}

let landed: { element: HTMLElement; timer: number } | null = null
let waitTimer = 0

/** 目标进 DOM 就点亮它；分批页面允许先等一会儿再点。 */
export function flashLandedTarget(id: string, color: string): void {
  if (typeof document === 'undefined') return
  if (waitTimer) window.clearTimeout(waitTimer)
  const deadline = Date.now() + LANDED_WAIT_MS
  const attempt = () => {
    waitTimer = 0
    const element = document.getElementById(id)
    if (!element) {
      if (Date.now() < deadline) waitTimer = window.setTimeout(attempt, LANDED_POLL_MS)
      return
    }
    if (landed) {
      window.clearTimeout(landed.timer)
      landed.element.classList.remove(LANDED_CLASS)
      clearAccent(landed.element)
    }
    element.style.setProperty('--landed-accent', color)
    const wash = withAlpha(element, color, 0.14)
    if (wash) element.style.setProperty('--landed-accent-wash', wash)
    else element.style.removeProperty('--landed-accent-wash')
    // 连点同一个目标也要再闪一次：先摘类、强制回流，动画才会从头播。
    element.classList.remove(LANDED_CLASS)
    void element.offsetWidth
    element.classList.add(LANDED_CLASS)
    landed = {
      element,
      timer: window.setTimeout(() => {
        element.classList.remove(LANDED_CLASS)
        clearAccent(element)
        landed = null
      }, LANDED_MS),
    }
  }
  attempt()
}

/** 离场时别把高亮和待办的等待留在页面上。 */
export function cancelLandedFlash(): void {
  if (typeof window === 'undefined') return
  if (waitTimer) window.clearTimeout(waitTimer)
  waitTimer = 0
  if (!landed) return
  window.clearTimeout(landed.timer)
  landed.element.classList.remove(LANDED_CLASS)
  clearAccent(landed.element)
  landed = null
}

/** 滚到目标，尊重「减少动态」偏好。目标不在 DOM 里时返回 false。 */
export function scrollToLandingTarget(id: string): boolean {
  if (typeof document === 'undefined') return false
  const target = document.getElementById(id)
  if (!target) return false
  target.scrollIntoView({
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    block: 'start',
  })
  return true
}
