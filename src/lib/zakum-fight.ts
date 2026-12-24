import { PARTY, ZAKUM_ARMS } from './zakum-art'
import { DROPS, FIELD } from './zakum-field'

/**
 * 打扎昆：先一只一只炸掉六只手，再打身子，身子有三管血，打空一管变一个样子，三管都空了才倒下、爆出头盔。
 * 只要她走进场子，远征队自己就在打；她按「攻击」，三个人一起出手，刀飞们跟着扔钱袋子。站着看也打得完，只是慢。
 * 单位是格和秒，坐标是场子自己的（见 zakum-field）。
 */
export const ARM_HP = 26
export const BAR_HP = 92
export const BARS = 3
/** 先打靠近她的那几只 */
const ORDER = [1, 0, 2, 4, 3, 5]
/** 她连着出手，最快隔多久 */
export const STRIKE_GAP = 0.17
const TURN = 1.3
const REEL = 0.8
const FALL = 1.7
/** 头盔飞出来到落地 */
export const DROP_TIME = 0.95

export type Shot = { kind: 'arrow' | 'star' | 'bag' | 'bolt'; x0: number; y0: number; x1: number; y1: number; at: number; lasts: number; hurt: number }
export type Spark = { kind: 'boom' | 'heal' | 'number' | 'coin' | 'rubble'; x: number; y: number; vx: number; vy: number; at: number; n: number }
/** `turn`：手都没了，身子醒过来；`reel`：打空一管，缓一下再接着打 */
export type FightState = 'arms' | 'turn' | 'body' | 'reel' | 'fall' | 'down'
export type FightSound = 'shoot' | 'hit' | 'meso' | 'crumble' | 'roar' | 'fall' | 'win'
export type Member = { id: string; x: number; y: number; next: number; acts: number }
export type Fight = {
  now: number
  state: FightState
  since: number
  arms: number[]
  bars: number
  hp: number
  shots: Shot[]
  sparks: Spark[]
  /** 每只手、最后一个是身子：亮到什么时候 */
  flash: number[]
  shake: number
  crew: Member[]
  struck: number
  seed: number
  sounds: FightSound[]
}

/** 远征队站哪：都挤在扎昆脚边，刀飞在最前面 */
const PLACES: Record<string, readonly [x: number, y: number]> = {
  priest: [48, 3], bow: [58, 0], mage: [66, 3], sin: [77, 1], bucc: [86, 3], dk: [95, 0], cb1: [104, 3], hero: [115, 2], cb2: [124, 4], cb3: [137, 3],
}

export function newFight(beaten = false): Fight {
  return {
    now: 0, state: beaten ? 'down' : 'arms', since: beaten ? -99 : 0,
    arms: ZAKUM_ARMS.map(() => (beaten ? 0 : ARM_HP)), bars: beaten ? 0 : BARS, hp: beaten ? 0 : BAR_HP,
    shots: [], sparks: [], flash: Array.from({ length: ZAKUM_ARMS.length + 1 }, () => -1), shake: -1,
    crew: PARTY.map(({ id }, i) => ({ id, x: PLACES[id]?.[0] ?? 60, y: FIELD.ground + (PLACES[id]?.[1] ?? 0) - 1, next: 0.2 + ((i * 7) % 10) * 0.11, acts: -9 })),
    struck: -9, seed: 66, sounds: [],
  }
}

const dice = (fight: Fight) => { fight.seed = (fight.seed * 48271) % 2147483647; return fight.seed / 2147483647 }
const enter = (fight: Fight, state: FightState) => { fight.state = state; fight.since = fight.now }
/** 打到第几个样子了 */
export const stageOf = ({ state, bars }: Fight): 0 | 1 | 2 | 3 => (state === 'down' ? 3 : bars >= BARS ? 0 : bars === 2 ? 1 : 2)
/** 这会儿该打哪只手，都没了就是 null */
export const nextArm = ({ arms }: Fight): number | null => ORDER.find((i) => arms[i] > 0) ?? null
export const fighting = ({ state }: Fight) => state !== 'fall' && state !== 'down'

function aim(fight: Fight): { x: number; y: number } {
  const arm = nextArm(fight)
  const [dx, dy] = [(dice(fight) - 0.5) * 6, (dice(fight) - 0.5) * 6]
  if (arm !== null) return { x: FIELD.boss.x + ZAKUM_ARMS[arm].hit.x + dx, y: FIELD.boss.y + ZAKUM_ARMS[arm].hit.y + dy }
  return { x: FIELD.boss.x + 22 + dx * 3.2, y: FIELD.boss.y + 24 + dy * 4 }
}
function shoot(fight: Fight, kind: Shot['kind'], x0: number, y0: number, hurt: number, wait = 0) {
  const to = aim(fight)
  const lasts = kind === 'bag' ? 0.42 + dice(fight) * 0.12 : Math.max(0.12, Math.hypot(to.x - x0, to.y - y0) / 260)
  fight.shots.push({ kind, x0, y0, x1: to.x, y1: to.y, at: fight.now + wait, lasts, hurt })
}
function throwBag(fight: Fight, one: Member) {
  one.acts = fight.now
  shoot(fight, 'bag', one.x + 10, one.y - 7, 2)
}

/** 按了一下攻击：`from` 是三个人的手在哪。隔得太近不算，返回 false */
export function strike(fight: Fight, from: readonly { kind: 'arrow' | 'star'; x: number; y: number }[]): boolean {
  if (!fighting(fight) || fight.now - fight.struck < STRIKE_GAP) return false
  fight.struck = fight.now
  for (const [i, one] of from.entries()) shoot(fight, one.kind, one.x, one.y, 1, i * 0.03)
  // 主力是刀飞：她一动手，离上次出手最久的那个跟着扔一袋钱
  const cutter = fight.crew.filter((one) => one.id.startsWith('cb')).sort((a, b) => a.acts - b.acts)[0]
  if (cutter) throwBag(fight, cutter)
  fight.sounds.push('shoot')
  return true
}

function burst(fight: Fight, x: number, y: number, kind: 'coin' | 'rubble', count: number, force: number) {
  for (let i = 0; i < count; i++) fight.sparks.push({ kind, x, y, vx: (dice(fight) - 0.5) * force, vy: -20 - dice(fight) * force * 0.7, at: fight.now, n: Math.floor(dice(fight) * 12) })
}
function land(fight: Fight, shot: Shot) {
  const { x1: x, y1: y } = shot
  if (shot.kind === 'bag') { fight.sparks.push({ kind: 'boom', x, y, vx: 0, vy: 0, at: fight.now, n: 0 }); burst(fight, x, y, 'coin', 3, 60); fight.sounds.push('meso') }
  else fight.sounds.push('hit')
  if (fight.state !== 'arms' && fight.state !== 'body') return
  fight.sparks.push({ kind: 'number', x: x - 8, y: y - 6 - dice(fight) * 8, vx: 0, vy: -14, at: fight.now, n: shot.kind === 'bag' ? 60000 + Math.floor(dice(fight) * 6700) : 6000 + Math.floor(dice(fight) * 3000) })
  const arm = nextArm(fight)
  if (fight.state === 'arms' && arm !== null) {
    fight.arms[arm] = Math.max(0, fight.arms[arm] - shot.hurt)
    fight.flash[arm] = fight.now + 0.07
    if (fight.arms[arm] > 0) return
    const { hit } = ZAKUM_ARMS[arm]
    burst(fight, FIELD.boss.x + hit.x, FIELD.boss.y + hit.y, 'rubble', 9, 90)
    for (const [dx, dy] of [[0, 0], [arm < 3 ? 9 : -9, 5]]) fight.sparks.push({ kind: 'boom', x: FIELD.boss.x + hit.x + dx, y: FIELD.boss.y + hit.y + dy, vx: 0, vy: 0, at: fight.now, n: 0 })
    fight.shake = fight.now + 0.22
    fight.sounds.push('crumble')
    if (nextArm(fight) === null) enter(fight, 'turn')
    return
  }
  fight.hp = Math.max(0, fight.hp - shot.hurt)
  fight.flash[ZAKUM_ARMS.length] = fight.now + 0.05
  if (fight.hp > 0) return
  fight.bars -= 1
  fight.shake = fight.now + 0.4
  burst(fight, FIELD.boss.x + 26, FIELD.boss.y + 12, 'rubble', 14, 110)
  if (fight.bars > 0) { fight.hp = BAR_HP; enter(fight, 'reel'); fight.sounds.push('crumble', 'roar') } else { enter(fight, 'fall'); fight.sounds.push('fall') }
}

/** 往前走 `dt` 秒。`engaged`：她在场子里，远征队才动手 */
export function tick(fight: Fight, dt: number, engaged: boolean) {
  const was = fight.now
  fight.now += dt
  const age = fight.now - fight.since
  if (fight.state === 'turn' && was - fight.since < 0.35 && age >= 0.35) { fight.shake = fight.now + 0.6; fight.sounds.push('roar') }
  if (fight.state === 'turn' && age > TURN) enter(fight, 'body')
  if (fight.state === 'reel' && age > REEL) enter(fight, 'body')
  if (fight.state === 'fall') {
    // 从上到下一路炸下来
    if (Math.floor((was - fight.since) * 9) !== Math.floor(age * 9)) {
      const [x, y] = [FIELD.boss.x + 4 + dice(fight) * 36, FIELD.boss.y + 2 + (age / FALL) * 42 + dice(fight) * 8]
      fight.sparks.push({ kind: 'boom', x, y, vx: 0, vy: 0, at: fight.now, n: 0 })
      burst(fight, x, y, dice(fight) > 0.5 ? 'coin' : 'rubble', 4, 90)
      fight.shake = fight.now + 0.12
      fight.sounds.push('meso')
    }
    if (age > FALL) { enter(fight, 'down'); burst(fight, FIELD.boss.x + 22, FIELD.boss.y + 30, 'coin', 26, 130); fight.sounds.push('win') }
  }
  if (engaged && (fight.state === 'arms' || fight.state === 'body')) {
    for (const one of fight.crew) {
      if (fight.now < one.next) continue
      const cutter = one.id.startsWith('cb')
      one.next = fight.now + (cutter ? 1 : 1.35) + dice(fight) * 0.4
      if (cutter) throwBag(fight, one)
      else {
        one.acts = fight.now
        if (one.id === 'priest') fight.sparks.push({ kind: 'heal', x: 52 + dice(fight) * 20, y: FIELD.ground - 24, vx: 0, vy: -8, at: fight.now, n: 0 })
        else shoot(fight, one.id === 'bow' ? 'arrow' : one.id === 'sin' ? 'star' : 'bolt', one.x + 11, one.y - 6, 1)
      }
    }
  }
  const due = fight.shots.filter((shot) => fight.now >= shot.at + shot.lasts)
  fight.shots = fight.shots.filter((shot) => fight.now < shot.at + shot.lasts)
  for (const shot of due) land(fight, shot)
  for (const spark of fight.sparks) {
    spark.x += spark.vx * dt
    spark.y += spark.vy * dt
    if (spark.kind !== 'coin' && spark.kind !== 'rubble') continue
    spark.vy += 190 * dt
    if (spark.y > FIELD.ground - 3 && spark.vy > 0) { spark.y = FIELD.ground - 3; spark.vy *= -0.4; spark.vx *= 0.5 }
  }
  const life = { boom: 0.32, heal: 0.7, number: 0.6, coin: 1.5, rubble: 1.2 }
  fight.sparks = fight.sparks.filter((spark) => fight.now - spark.at < life[spark.kind]).slice(-90)
}

/** 飞出来的头盔这会儿在哪（左上角的横坐标、底边离地几格） */
export function dropAt(fight: Fight, i: number): { x: number; lift: number } {
  const t = Math.max(0, Math.min(1, (fight.now - fight.since) / DROP_TIME))
  const from = FIELD.boss.x + 18
  return { x: from + (DROPS[i].x - from) * t, lift: Math.sin(t * Math.PI) * 34 + (1 - t) * 24 }
}
