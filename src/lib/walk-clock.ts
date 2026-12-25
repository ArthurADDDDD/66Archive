/**
 * 首页小游戏玩了多久：一遍一条，记动手玩的秒数、第几遍、走到第几站、走完用了多久、找到几个彩蛋。
 *
 * 只数真在玩的时间：页面在眼前、半分钟之内动过手。挂着不管的不算。
 * 没有名字、没有账号；`id` 是这一遍的随机号，只用来把同一遍先后报的几次合成一条，下一遍就换一个。
 * 和进度一样只记在这个标签页里（见 walk-progress）：关掉再来是从头走，也就是新的一遍；走完过几遍记在这台机器上。
 */
export type WalkPlay = {
  id: string
  /** 第几遍：走完过几遍，加一 */
  lap: number
  /** 动手玩了多少秒，到了最后一幕还在玩的也算 */
  seconds: number
  /** 走到最后一幕那一刻是第几秒；没走到是空的 */
  finish: number | null
  /** 最远到过第几站（从 0 数，-1 是还没到第一站）、那一站叫什么 */
  step: number
  stop: string
  eggs: number
}

/** 停手这么久以后的时间不算（一句话最长十来秒，打车十八秒，都够听完） */
export const IDLE_MS = 30_000
/** 一直在玩的话，隔这么久报一次：手机上切走了不一定来得及报 */
const EVERY = 60
/** 刚碰一下就走的不算玩 */
const LEAST = 3

const PLAY = '66archive:walk:play:v1'
const LAPS = '66archive:walk:laps:v1'
/** 走完过的人留下的进度（见 walk-progress）：开始数遍数以前就走完过，算走完一遍 */
const DONE = '66archive:walk:done:v1'

type Box = Pick<Storage, 'getItem' | 'setItem'>
type Kept = { play: WalkPlay; sent: string }

const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0

export function parsePlay(raw: string | null): WalkPlay | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as Partial<WalkPlay> | null
    if (!value || typeof value.id !== 'string' || !/^[a-z0-9]{16}$/.test(value.id)) return null
    if (!isCount(value.lap) || !isCount(value.seconds) || !(value.finish === null || isCount(value.finish))) return null
    if (typeof value.step !== 'number' || typeof value.stop !== 'string') return null
    return { id: value.id, lap: value.lap, seconds: value.seconds, finish: value.finish, step: value.step, stop: value.stop, eggs: isCount(value.eggs) ? value.eggs : 0 }
  } catch {
    return null
  }
}

export function createWalkClock({ tab, disk, now, makeId, eggs, send }: {
  tab: Box
  disk: Box
  now: () => number
  makeId: () => string
  eggs: () => number
  send: (play: WalkPlay) => void
}) {
  /** 隐私模式里读写都会抛：当作没有，这一遍照样数 */
  const read = (box: Box, key: string) => { try { return box.getItem(key) } catch { return null } }
  const write = (box: Box, key: string, value: string) => { try { box.setItem(key, value) } catch { /* 只是刷新以后接不上 */ } }
  const laps = () => {
    const kept = Number(read(disk, LAPS) ?? NaN)
    return Number.isInteger(kept) && kept >= 0 ? kept : read(disk, DONE) ? 1 : 0
  }
  const old = parsePlay(read(tab, PLAY))
  let on: Kept | null = old ? { play: old, sent: '' } : null
  let last = now()
  let stirred = -Infinity
  /** 上次报的时候玩到第几秒 */
  let reported = old?.seconds ?? 0
  const report = () => {
    if (!on || on.play.seconds < LEAST) return
    const play = { ...on.play, seconds: Math.round(on.play.seconds), finish: on.play.finish === null ? null : Math.round(on.play.finish), eggs: eggs() }
    const words = JSON.stringify(play)
    if (words === on.sent) return
    on.sent = words
    reported = on.play.seconds
    send(play)
  }
  const keep = () => { if (on) write(tab, PLAY, JSON.stringify(on.play)) }
  return {
    /** 迈出第一步：这一遍开始。已经在走的接着数 */
    begin: () => {
      if (on) return
      on = { play: { id: makeId(), lap: laps() + 1, seconds: 0, finish: null, step: -1, stop: 'start', eggs: 0 }, sent: '' }
      reported = 0
      keep()
    },
    /** 动了一下手 */
    stir: () => { stirred = now() },
    /** 一秒叫一次；`watching`：游戏在眼前 */
    tick: (watching: boolean) => {
      const at = now()
      // 电脑睡着、标签页被冻住以后头一下会隔很久，最多算两秒
      const spent = Math.min(2000, Math.max(0, at - last))
      last = at
      if (!on || !watching || at - stirred > IDLE_MS) return
      on.play.seconds += spent / 1000
      keep()
      if (on.play.seconds - reported >= EVERY) report()
    },
    /** 走到第几站了，往回走不算 */
    reach: (step: number, stop: string) => {
      if (!on || step <= on.play.step) return
      Object.assign(on.play, { step, stop })
      keep()
    },
    /** 到了最后一幕 */
    finish: () => {
      if (!on || on.play.finish !== null) return
      on.play.finish = on.play.seconds
      write(disk, LAPS, String(Math.max(laps(), on.play.lap)))
      keep()
      report()
    },
    /** 从头再走一遍：上一遍到此为止 */
    again: () => { report(); on = null },
    /** 切走、关掉之前报一次 */
    report,
  }
}
export type WalkClock = ReturnType<typeof createWalkClock>

/** 十六位小写字母和数字 */
export const playId = (): string => {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (byte) => 'abcdefghijklmnopqrstuvwxyz0123456789'[byte % 36]).join('')
}
