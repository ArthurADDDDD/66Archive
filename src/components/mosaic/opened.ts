/**
 * 读者有没有打开过画廊的拼图（localStorage）。入口图标据此决定还要不要转、闪：
 * 打开过一次就安静下来，但图标一直留着，随时能再进。
 */

const OPENED_KEY = 'mosaic:opened'
const OPENED_EVENT = 'mosaic:opened'

export function readMosaicOpened(): boolean {
  try {
    return localStorage.getItem(OPENED_KEY) === '1'
  } catch {
    // 读不了本机存储：当作打开过，图标不动，免得一直闪
    return true
  }
}

export function markMosaicOpened() {
  try {
    if (localStorage.getItem(OPENED_KEY) === '1') return
    localStorage.setItem(OPENED_KEY, '1')
  } catch {
    return
  }
  window.dispatchEvent(new Event(OPENED_EVENT))
}

export function subscribeMosaicOpened(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === OPENED_KEY) onChange()
  }
  window.addEventListener('storage', onStorage)
  window.addEventListener(OPENED_EVENT, onChange)
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(OPENED_EVENT, onChange)
  }
}
