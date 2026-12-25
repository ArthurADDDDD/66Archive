import type { SpriteName } from './pixel-art'
import type { Ground } from './walk-terrain'

/**
 * 冒险岛那一段，跟着她走的水友：每升起一面家族旗就多几个，进雪地时又来一批，最多十七个；
 * 加上在扎昆跟前等着的十个（zakum-fight 里那队），再加她、炮炮、壮壮，正好三十个人的远征队（BV1QxUxzcEiy P2 42:02「等于说 30 个人的远征队」）。
 * 一半走在前头、一半跟在后头：手机上她靠左站，跟在后头的看不见。
 * 单位是格和秒。只算人在哪，画在 MapleCrowd。
 */
export const FOLLOWERS = 17
export type Fan = {
  /** 在路上第几格等着；走到这儿他就跟上 */
  home: number
  /** 跟上以后，离她几格（往前是正） */
  slot: number
  m: number
  joined: boolean
  moving: boolean
  facing: 1 | -1
  /** 蹦一下从什么时候开始 */
  hopAt: number
}

/** 前头后头轮着来；离她近的先站满，给她一家人留出空 */
const slotOf = (i: number) => (i % 2 ? 34 + Math.floor(i / 2) * 10 : -(58 + Math.floor(i / 2) * 9))
export const newCrowd = (homes: readonly number[]): Fan[] => homes.map((home, i) => ({ home, slot: slotOf(i), m: home, joined: false, moving: false, facing: -1, hopAt: -9 }))

const [WALK, HURRY] = [46, 2.6]
/** 离自己的位置差这么多以内就不动了，免得原地打颤 */
const SLACK = 2.5

/**
 * 过了 `dt` 秒。`x` 是她在第几格；`low`、`high` 是这群人能走到哪儿：往回不出冒险岛，往前不挤进扎昆的场子。
 * 返回还有没有人在走。
 */
export function moveCrowd(crowd: readonly Fan[], x: number, dt: number, now: number, low: number, high: number): boolean {
  let busy = false
  for (const fan of crowd) {
    if (!fan.joined && x >= fan.home - 10) { fan.joined = true; fan.hopAt = now }
    if (!fan.joined) continue
    const to = Math.max(low, Math.min(high + Math.min(0, fan.slot) * 0.5, x + fan.slot))
    const gap = to - fan.m
    // 蹦完那一下再跟上来；走起来以后追到位才停
    if (now - fan.hopAt < 0.45 || Math.abs(gap) < (fan.moving ? 0.6 : SLACK)) { fan.moving = false; if (now - fan.hopAt < 0.45) busy = true; continue }
    busy = true
    fan.moving = true
    fan.facing = gap > 0 ? 1 : -1
    fan.m += Math.sign(gap) * Math.min(Math.abs(gap), (WALK + Math.abs(gap) * HURRY) * dt)
  }
  return busy
}

/** 走到第 `x` 格的时候已经跟上几个（接着上次玩、刷新回来） */
export function settleCrowd(crowd: readonly Fan[], x: number, low: number, high: number): void {
  for (const fan of crowd) {
    fan.joined = x >= fan.home - 10
    fan.m = fan.joined ? Math.max(low, Math.min(high + Math.min(0, fan.slot) * 0.5, x + fan.slot)) : fan.home
    fan.moving = false
    fan.hopAt = -9
  }
}

/** 站在第几格的人脚离路面几格：坎一级一级上，跳着过 */
export const liftOf = (fan: Fan, ground: Ground, now: number): number => {
  const hop = (now - fan.hopAt) / 0.4
  return ground(fan.m) + (hop > 0 && hop < 1 ? Math.round(Math.sin(hop * Math.PI) * 9) : 0)
}

/** 到了冒险岛，各人脚下换成游戏里的 ID（维护者给的） */
export const MAPLE_IDS: Partial<Record<SpriteName, string>> = { nvliu: 'home-walk-id-nvliu', paopao: 'home-walk-id-pao', zhuang: 'home-walk-id-zhuang' }

/** 合影的台子在最后一站往后几格；照过了记在「听过的」里，用这个名字（`walk-play` 的 LINES 里也有她照完说的那句） */
export const PHOTO_AT = 428
/** 五百个雪人那片背景从最后一站往后几格起 */
export const ALLIANCE_AT = 404
export const PHOTO_DONE = 'maple-photo'

type CrowdRoad = { from: number; homes: readonly number[]; low: number; high: number; snow: readonly [number, number] }
/** 冒险岛那几站在路上的哪儿：从哪儿起换 ID、水友们各在第几格等着、这群人能走到哪儿、哪一段下雪。少了哪一站就整段不要 */
export function crowdRoad(stops: readonly { id: string }[], places: readonly number[], field: number): CrowdRoad | null {
  const at = (id: string) => places[stops.findIndex((stop) => stop.id === id)]
  const [maple, clans, orbis] = [at('back-maple'), at('maple-alliance'), at('maple-orbis')]
  if (maple === undefined || clans === undefined || orbis === undefined) return null
  return {
    from: maple - 14,
    // 每面旗底下两个，拱门跟前三个，雪地里再来四个
    homes: [...Array.from({ length: 10 }, (_, i) => clans + 68 + Math.floor(i / 2) * 26 + (i % 2) * 5), clans + 184, clans + 256, clans + 264, orbis + 196, orbis + 240, orbis + 296, orbis + 392],
    low: clans + 40,
    high: field + 34,
    snow: [orbis + 128, orbis + 366],
  }
}
