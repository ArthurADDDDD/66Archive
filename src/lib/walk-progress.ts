/**
 * 首页那条路走到哪了：刷新、点「去看看」去翻一场录像，回来都还站在原地，捡到的东西也还在。
 * 这台机器上也记一份，关掉改天再来接着走；想从头来，进来时选「重新开始」（见 WalkReturn）。
 * 走完过一次的人不一样：到过最后一幕以后从头上站，坎不拦、剧情不拦、捡到的东西都还在。
 */
const KEY = '66archive:walk:v2'
const DONE = '66archive:walk:done:v1'
/** 还没走完的人：关掉标签页以后接着走用的 */
const KEPT = '66archive:walk:kept:v1'
/** 这一遍的秒表，见 walk-clock */
const PLAY = '66archive:walk:play:v1'

/** 在最后一幕的夜空底下，见 `trip` */
export const HILL = 'hill'

export interface WalkProgress {
  x: number
  read: number[]
  heard: string[]
  found: string[]
  trophy: boolean
  stone: 'in' | 'due' | 'out'
  /** 站在高处：脚离地几格 */
  y?: number
  /** 她那辆车：停在第几格、车头朝哪、坐过几个人；`on`：正开着 */
  car?: { at: number; way: 1 | -1; seats: number; on: boolean }
  /** 正在书桌抽屉里：飞到哪一段回忆了（刚进去是空字符串），或者已经到了 `HILL` */
  trip?: string
  /** 路边的东西各变到第几个样子了 */
  looks?: Record<string, number>
  /** 正穿着哪个皮套 */
  skin?: string
  /** 艾瑞克：正抱着，或者放在了路上第几格 */
  pal?: { held: boolean; x: number | null }
  /** Moga 钓上来了，在船上搁着 */
  moga?: boolean
  /** 扎昆打完了：谁已经戴上头盔 */
  zakum?: string[]
  /** 头盔摘下来了，收着没戴 */
  bare?: boolean
  /** 走完过一次 */
  done?: boolean
}

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const isCount = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0
const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === 'string')

const palOf = (value: unknown): WalkProgress['pal'] => {
  const { held, x } = (value ?? {}) as { held?: unknown; x?: unknown }
  return typeof held === 'boolean' && (x === null || isNumber(x)) ? { held, x } : undefined
}
const carOf = (value: unknown): WalkProgress['car'] => {
  const { at, way, seats, on } = (value ?? {}) as Record<string, unknown>
  return isNumber(at) && (way === 1 || way === -1) && isCount(seats) && typeof on === 'boolean' ? { at, way, seats, on } : undefined
}
const looksOf = (value: unknown): WalkProgress['looks'] => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
  const looks = Object.entries(value).filter((one): one is [string, number] => isCount(one[1]))
  return looks.length ? Object.fromEntries(looks) : undefined
}

export function parseWalkProgress(raw: string | null): WalkProgress | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as Partial<WalkProgress> | null
    if (!value || !isNumber(value.x)) return null
    if (!Array.isArray(value.read) || !value.read.every((item) => Number.isInteger(item))) return null
    if (!strings(value.heard) || !strings(value.found)) return null
    if (value.stone !== 'in' && value.stone !== 'due' && value.stone !== 'out') return null
    const [pal, car, looks] = [palOf(value.pal), carOf(value.car), looksOf(value.looks)]
    return {
      x: value.x,
      read: value.read,
      heard: value.heard,
      found: value.found,
      trophy: value.trophy === true,
      stone: value.stone,
      ...(isNumber(value.y) ? { y: value.y } : {}),
      ...(car ? { car } : {}),
      ...(typeof value.trip === 'string' ? { trip: value.trip } : {}),
      ...(looks ? { looks } : {}),
      ...(typeof value.skin === 'string' ? { skin: value.skin } : {}),
      ...(value.moga === true ? { moga: true } : {}),
      ...(strings(value.zakum) ? { zakum: value.zakum } : {}),
      ...(pal ? { pal } : {}),
      ...(value.bare === true ? { bare: true } : {}),
      ...(value.done === true ? { done: true } : {}),
    }
  } catch {
    return null
  }
}

export function loadWalkProgress(): WalkProgress | null {
  try {
    return parseWalkProgress(window.sessionStorage.getItem(KEY)) ?? parseWalkProgress(window.localStorage.getItem(DONE)) ?? parseWalkProgress(window.localStorage.getItem(KEPT))
  } catch {
    return null
  }
}

/** 改天再来从头上站：站在哪儿、车停在哪儿、在不在抽屉里、东西变成了什么样都不算，别的照旧 */
export const fromTheTop = (progress: WalkProgress): WalkProgress => ({ ...progress, x: 0, y: undefined, car: undefined, trip: undefined, looks: undefined })

/** 页面刚打开、游戏还没醒过来的那一小会儿：路上有人在半道等着，就先别画起点那几个人，免得闪一下又跳走（见 globals.css 的 data-walk）。
 * 刷新前人在时光机里的（`trip`），先把第一屏铺成那一幕的底色（data-resume），时光机装好了自己揭开 */
export const BACK_SCRIPT = `try{var w=JSON.parse(sessionStorage.getItem('${KEY}')||(!localStorage.getItem('${DONE}')&&localStorage.getItem('${KEPT}')));var d=document.documentElement.dataset;if(w&&w.x>31)d.walk='back';if(w&&typeof w.trip==='string')d.resume=w.trip==='${HILL}'?'hill':'trip'}catch(e){}`

/** 走到过第几章：1 那条路、2 时光机、3 最后的夜空。进门和后两章里「选章节」只给去过的 */
const REACHED = '66archive:walk:chapter:v1'
export type Chapter = 1 | 2 | 3

export function reachedChapter(): Chapter {
  const kept = loadWalkProgress()
  let stored = 0
  try {
    stored = Number(window.localStorage.getItem(REACHED))
  } catch {
    // 读不到就只看存下的进度
  }
  if (stored >= 3 || kept?.done || kept?.trip === HILL) return 3
  return stored >= 2 || kept?.trip !== undefined ? 2 : 1
}

/** 跳到某一章：改好存的位置再刷新；刷新之前离开页面那一下不能把现在站的地方盖回去 */
export function gotoChapter(chapter: Chapter) {
  const reached = reachedChapter()
  const kept = loadWalkProgress() ?? { x: 0, read: [], heard: [], found: [], trophy: false, stone: 'in' as const }
  // 后两章要从书桌那儿回路上：`x` 给得足够远，开场时自己收到路的尽头
  const next = chapter === 1 ? fromTheTop(kept) : { ...kept, x: ROAD_END, y: undefined, car: undefined, trip: chapter === 2 ? '' : HILL }
  saveWalkProgress(next)
  try {
    window.localStorage.setItem(REACHED, String(reached))
  } catch {
    // 记不下就只是下回少一个可选的
  }
  try {
    window.sessionStorage.setItem(PICKED, '1')
  } catch {
    // 记不下就只是多问一句
  }
  forgotten = true
  window.location.reload()
}

/** 这次刷新是不是刚选完章节；只认一次 */
const PICKED = '66archive:walk:picked:v1'
export function justPicked(): boolean {
  try {
    const picked = window.sessionStorage.getItem(PICKED) !== null
    window.sessionStorage.removeItem(PICKED)
    return picked
  } catch {
    return false
  }
}
const ROAD_END = 1e6

/** 清掉以后到刷新之前，离开页面时那一下不能又存回去 */
let forgotten = false

/** 走过的路、捡到的东西、走完过的记号全忘掉。调用的人接着要刷新页面 */
export function forgetWalk() {
  forgotten = true
  try {
    for (const key of [KEY, PLAY]) window.sessionStorage.removeItem(key)
    for (const key of [DONE, KEPT, REACHED]) window.localStorage.removeItem(key)
  } catch {
    // 连 storage 都碰不了，本来也没存下什么
  }
}

export function saveWalkProgress(progress: WalkProgress) {
  if (forgotten) return
  try {
    if (progress.trip !== undefined) {
      const chapter = progress.trip === HILL ? 3 : 2
      if (chapter > Number(window.localStorage.getItem(REACHED))) window.localStorage.setItem(REACHED, String(chapter))
    }
    window.sessionStorage.setItem(KEY, JSON.stringify(progress))
    if (progress.done) {
      window.localStorage.setItem(DONE, JSON.stringify(fromTheTop(progress)))
      window.localStorage.removeItem(KEPT)
    } else window.localStorage.setItem(KEPT, JSON.stringify(progress))
  } catch {
    // 存不下就只是回来时从头走
  }
}
