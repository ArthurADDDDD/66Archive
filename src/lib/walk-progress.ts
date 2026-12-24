/**
 * 首页那条路走到哪了：点「去看看」去翻一场录像，回来还站在原地，捡到的东西也还在。
 * 只记在这个标签页里；自己按刷新就是想重来，从头开始。
 */
const KEY = '66archive:walk:v2'

export interface WalkProgress {
  x: number
  read: number[]
  heard: string[]
  found: string[]
  trophy: boolean
  stone: 'in' | 'due' | 'out'
  /** 正穿着哪个皮套 */
  skin?: string
  /** 艾瑞克：正抱着，或者放在了路上第几格 */
  pal?: { held: boolean; x: number | null }
  /** Moga 钓上来了，在船上搁着 */
  moga?: boolean
  /** 扎昆打完了：谁已经戴上头盔 */
  zakum?: string[]
}

/** 刷新这件事一次载入只算一回，之后在站内来回走照样接着上次 */
let checked = false

const palOf = (value: unknown): WalkProgress['pal'] => {
  const { held, x } = (value ?? {}) as { held?: unknown; x?: unknown }
  return typeof held === 'boolean' && (x === null || (typeof x === 'number' && Number.isFinite(x))) ? { held, x } : undefined
}
const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === 'string')

export function parseWalkProgress(raw: string | null): WalkProgress | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as Partial<WalkProgress> | null
    if (!value || typeof value.x !== 'number' || !Number.isFinite(value.x)) return null
    if (!Array.isArray(value.read) || !value.read.every((item) => Number.isInteger(item))) return null
    if (!strings(value.heard) || !strings(value.found)) return null
    if (value.stone !== 'in' && value.stone !== 'due' && value.stone !== 'out') return null
    const pal = palOf(value.pal)
    return { x: value.x, read: value.read, heard: value.heard, found: value.found, trophy: value.trophy === true, stone: value.stone, ...(typeof value.skin === 'string' ? { skin: value.skin } : {}), ...(value.moga === true ? { moga: true } : {}), ...(strings(value.zakum) ? { zakum: value.zakum } : {}), ...(pal ? { pal } : {}) }
  } catch {
    return null
  }
}

export function loadWalkProgress(): WalkProgress | null {
  try {
    if (!checked) {
      checked = true
      const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
      if (entry?.type === 'reload') window.sessionStorage.removeItem(KEY)
    }
    return parseWalkProgress(window.sessionStorage.getItem(KEY))
  } catch {
    return null
  }
}

export function saveWalkProgress(progress: WalkProgress) {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(progress))
  } catch {
    // 存不下就只是回来时从头走
  }
}
