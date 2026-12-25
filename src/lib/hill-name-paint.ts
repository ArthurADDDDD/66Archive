import { leapAt, SIDE, type NamePlan } from './hill-word'
import { slimeBit, type BitPose, type BitSize, type SlimeColor } from './walk-slimes'
import { playWalkSound } from './walk-sound'

/**
 * 把 hill-word 排好的那一出画出来。两张画布：
 * - `slimes` 盖在整个山坡前面，一格一个像素，史莱姆从史莱姆王头上蹦到天上；
 * - `under` 垫在照片后面：翻开了的那几格先铺一圈奶白的边、一块往右下错开的硬影子，和标题、小人一个画法。
 * 时间全听照片引擎那只表：切后台、滚走了一起停。
 */
const [CREAM, SHADE] = ['#fff6e6', '#18204f']
/** 落地压扁多久、起跳冲过头几格 */
const [SQUASH, OVER] = [0.13, 13]
/** 史莱姆王最多隔多久抖一下；落地声最多隔多久响一下（毫秒） */
const [JIGGLE, TICK] = [130, 125]

type Parts = { hill: HTMLElement; sky: HTMLElement; king: HTMLElement | null; under: HTMLCanvasElement; slimes: HTMLCanvasElement }
export type NamePainter = { frame: (t: number, view: { x: number; y: number; cell: number }) => void; measure: () => void }

const cache = new Map<string, HTMLCanvasElement>()
function bit(size: BitSize, pose: BitPose, color: SlimeColor, blink: boolean): HTMLCanvasElement {
  const key = `${size}:${pose}:${color}:${blink}`
  const kept = cache.get(key)
  if (kept) return kept
  const { w, h, rects } = slimeBit(size, pose, color, blink)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  for (const [x, y, rw, rh, fill] of rects) if (ctx) { ctx.fillStyle = fill; ctx.fillRect(x, y, rw, rh) }
  cache.set(key, canvas)
  return canvas
}

/** 压一下、弹回来；脚底不动 */
const squash = (node: HTMLElement | null, frames: readonly string[], duration: number) => { node?.animate(frames.map((transform) => ({ transform, transformOrigin: '50% 100%' })), { duration, easing: 'steps(3)' }) }

/** `margin`：字形四周在版式里留了几格空 */
export function paintName(plan: NamePlan, margin: { x: number; y: number }, { hill, sky, king, under, slimes }: Parts): NamePainter {
  const [back, front] = [under.getContext('2d'), slimes.getContext('2d')]
  let unit = 4
  /** 天空那一块、史莱姆王的头顶，在山坡里的位置（CSS 像素） */
  let [skyX, skyY] = [0, 0]
  let crown: readonly [number, number] = [0, 0]
  let stale = true
  let drawn = ''
  let before = 0
  let [jiggled, ticked, pops] = [0, 0, 0]
  const total = plan.blocks.length

  const measure = () => { stale = true }
  /** 史莱姆王刚到的时候在蹦，快开始弹了再量一次它头顶在哪 */
  let ready = false
  const fit = () => {
    stale = false
    drawn = ''
    unit = parseFloat(getComputedStyle(hill).getPropertyValue('--u')) || 4
    const [box, top] = [hill.getBoundingClientRect(), sky.getBoundingClientRect()]
    skyX = top.left - box.left
    skyY = top.top - box.top
    under.width = Math.round(top.width)
    under.height = Math.round(top.height)
    slimes.width = Math.ceil(box.width / unit)
    slimes.height = Math.ceil(box.height / unit)
    slimes.style.width = `${slimes.width * unit}px`
    slimes.style.height = `${slimes.height * unit}px`
    const seat = king?.getBoundingClientRect()
    crown = seat ? [(seat.left - box.left + seat.width / 2) / unit, (seat.top - box.top) / unit + 4] : [slimes.width / 2, slimes.height]
  }

  /** 翻开了的那几格：先铺所有的影子，再铺所有的边，照片在上面那一层 */
  const plate = (t: number, x: number, y: number, size: number) => {
    if (!back) return
    const open = plan.blocks.filter((one) => t >= one.flips)
    const now = `${open.length}:${x}:${y}:${size}`
    if (now === drawn) return
    drawn = now
    back.clearRect(0, 0, under.width, under.height)
    const rim = Math.max(2, Math.round(unit))
    for (const [shift, color] of [[rim * 2, SHADE], [0, CREAM]] as const) {
      back.fillStyle = color
      for (const { col, row } of open) back.fillRect(x + col * size - rim + shift, y + row * size - rim + shift, size + rim * 2, size + rim * 2)
    }
  }

  /** 响声、史莱姆王抖一抖：只管刚刚过去的这一小会儿 */
  const react = (t: number) => {
    const past = (at: number) => at > before && at <= t
    const real = performance.now()
    const jumped = t - before > 0.8
    if (jumped) { if (past(plan.end)) playWalkSound('win'); return }
    if (past(plan.oops.drops)) { playWalkSound('land'); squash(king, ['none', 'scale(1.16, 0.7)', 'scale(1.12, 0.78)', 'scale(1.12, 0.78)', 'scale(1.12, 0.78)'], 950) }
    if (past(plan.oops.again)) { playWalkSound('slime'); squash(king, ['scale(0.86, 1.3)', 'scale(1.08, 0.9)', 'none'], 420) }
    if (past(plan.cheer)) playWalkSound('jump')
    if (past(plan.cheer + 1)) playWalkSound('win')
    if (plan.blocks.some((one) => past(one.leaves)) || past(plan.oops.leaves)) {
      if (real - jiggled > JIGGLE) { jiggled = real; squash(king, ['none', 'scale(1.07, 0.88)', 'scale(0.96, 1.06)', 'none'], 180) }
      // 头几只听得见蹦；后面密了，只留落地那一声轻的
      if (pops < 3) { pops += 1; playWalkSound('slime') }
    }
    if (plan.blocks.some((one) => past(one.lands)) && real - ticked > TICK) { ticked = real; playWalkSound('pop') }
  }

  const frame: NamePainter['frame'] = (t, { x, y, cell }) => {
    if (!ready && t > plan.blocks[0].leaves - 0.2) { ready = true; stale = true }
    if (stale) fit()
    const size = cell * SIDE
    const [left, top] = [x + margin.x * cell, y + margin.y * cell]
    plate(t, left, top, size)
    react(t)
    before = t
    if (!front) return
    front.clearRect(0, 0, slimes.width, slimes.height)
    if (t >= plan.end) return
    const kind: BitSize = size / unit < 8 ? 'mini' : 'small'
    const put = (pose: BitPose, color: SlimeColor, cx: number, foot: number, blink = false) => {
      const art = bit(kind, pose, color, blink)
      front.drawImage(art, Math.round(cx - art.width / 2), Math.round(foot - art.height))
    }
    for (const one of plan.blocks) {
      const spot: readonly [number, number] = [(skyX + left + (one.col + 0.5) * size) / unit, (skyY + top + (one.row + 1) * size) / unit]
      if (one.turn === total - 1 && t >= plan.oops.leaves && t < plan.oops.again) {
        // 最后一只：蹦不够高，掉回史莱姆王头上，压成一摊
        const k = Math.min(1, (t - plan.oops.leaves) / (plan.oops.drops - plan.oops.leaves))
        const high = (crown[1] - spot[1]) * 0.66
        const drift = (spot[0] - crown[0]) * 0.18 * Math.sin(k * Math.PI)
        put(k >= 1 ? 'flat' : k < 0.36 ? 'tall' : 'still', one.color, crown[0] + drift, crown[1] - high * (1 - (2 * k - 1) ** 2), k > 0.5)
        continue
      }
      if (t < one.leaves || t >= one.flips) continue
      if (t < one.lands) {
        const [px, py, rising] = leapAt(crown, spot, (t - one.leaves) / (one.lands - one.leaves), OVER)
        put(rising ? 'tall' : 'still', one.color, px, py)
        continue
      }
      const cheer = (t - plan.cheer - one.col * 0.016) / 0.42
      const hop = cheer > 0 && cheer < 1 ? Math.round(Math.sin(cheer * Math.PI) * 5) : 0
      const idle = (t * 0.6 + one.phase) % 1
      const pose: BitPose = hop > 1 ? 'tall' : t - one.lands < SQUASH || idle < 0.06 ? 'flat' : 'still'
      put(pose, one.color, spot[0], spot[1] - hop, idle > 0.5 && idle < 0.56)
    }
  }
  return { frame, measure }
}
