/**
 * 路上谁先说、谁后说。有人开口，她就站住听，说完自己接着走，不用按键；
 * 后一句等前一句说完再开口，跑得再快也不会把话盖掉。坐在车里不停车，边开边听。
 */
export type Turn = {
  /** 开口；说完了叫一声 `done` */
  run: (done: () => void) => void
  /** 不用停下来听（比如只是冒一颗心） */
  free?: boolean
  /** 轮到的时候她已经走远了：当没说过，回头再来还会说 */
  miss?: () => void
  /** 这一段本来就长（打车），最多等它这么久 */
  most?: number
  /** 等过了头，不等了：把这一段收掉 */
  late?: () => void
  /** 更要紧的话来了（见 `first`），这一段不说了：正说着的收住，还排着的就当说过了 */
  drop?: () => void
}
type Stage = {
  /** 她在第几格 */
  where: () => number
  /** 脚踩在实处；跳在半空的先落地 */
  grounded: () => boolean
  /** 站住、放开 */
  hold: (on: boolean) => void
}
type Clock = { set: (run: () => void, ms: number) => number; clear: (id: number) => void }

/** 走出这么多格，刚才那句就不补了 */
export const TOO_FAR = 80
/** 两句之间喘口气 */
export const BREATH = 220
/** 万一哪句话卡住了，最多站这么久 */
export const LONGEST = 16000

export function createTurns(stage: Stage, clock: Clock = { set: (run, ms) => window.setTimeout(run, ms), clear: (id) => window.clearTimeout(id) }) {
  let queue: (Turn & { x: number })[] = []
  /** 正在说的那一段 */
  let on: Turn | null = null
  let busy = false
  let token = 0
  let timer = 0
  let guard = 0
  /** 页面走了：再来的都不接，免得在别的页面上说出来 */
  let shut = false
  const begin = (turn: Turn, held: boolean) => {
    const mine = ++token
    busy = true
    on = turn
    clock.clear(timer)
    clock.clear(guard)
    stage.hold(held)
    const done = () => {
      if (mine !== token || !busy) return
      busy = false
      on = null
      clock.clear(guard)
      stage.hold(false)
      timer = clock.set(next, BREATH)
    }
    guard = clock.set(() => { if (mine === token && busy) turn.late?.(); done() }, turn.most ?? LONGEST)
    turn.run(done)
  }
  const next = () => {
    clock.clear(timer)
    if (busy || !queue.length) return
    if (!stage.grounded()) { timer = clock.set(next, 40); return }
    const turn = queue.shift()
    if (!turn) return
    if (Math.abs(stage.where() - turn.x) > TOO_FAR) { turn.miss?.(); next(); return }
    begin(turn, !turn.free)
  }
  /** 手上的先放下：正说着的晚一步收尾也不算数了 */
  const drain = () => {
    const left = queue
    queue = []
    token += 1
    busy = false
    on = null
    return left
  }
  /** 都不说了 */
  const clear = () => {
    for (const turn of drain()) turn.miss?.()
    clock.clear(timer)
    clock.clear(guard)
    stage.hold(false)
  }
  return {
    /** 排队说 */
    take: (turn: Turn) => { if (shut) { turn.miss?.(); return } queue.push({ ...turn, x: stage.where() }); if (!busy) next() },
    /** 这一段最要紧：正说着的掐掉，排着的全收掉，都按听过算；脚一落地就站住听它 */
    first: (turn: Turn) => {
      if (shut) { turn.miss?.(); return }
      const now = on
      const left = drain()
      clock.clear(guard)
      now?.drop?.()
      for (const one of left) one.drop?.()
      queue.push({ ...turn, x: stage.where() })
      next()
    },
    /** 马上说，盖掉正在说的（点人的时候） */
    cut: (run: Turn['run']) => { if (!shut) begin({ run }, false) },
    clear,
    open: () => { shut = false },
    close: () => { clear(); shut = true },
    /** 有人在说，或者还有话排着 */
    busy: () => busy || queue.length > 0,
  }
}
