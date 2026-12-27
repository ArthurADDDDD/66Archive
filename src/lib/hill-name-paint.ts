import { edgeAt, leapAt, type Block, type NamePlan } from './hill-word'
import { slimeBit, type BitPose, type SlimeColor } from './walk-slimes'
import { playWalkSound } from './walk-sound'

/**
 * 把 hill-word 排好的那一出画出来。两张画布：
 * - `slimes` 盖在整个山坡前面，一格一个像素，史莱姆从史莱姆王头上蹦到天上，一只站满字上的一块；
 * - `under` 垫在照片后面：翻开了的那几格先铺一圈奶白的边、一块往右下错开的硬影子，和标题、小人一个画法。
 * 时间全听照片引擎那只表：切后台、滚走了一起停。
 */
const [CREAM, SHADE, BED] = ['#fff6e6', '#18204f', '#1f2860']
/** 落地压扁多久、起跳冲过头几格 */
const [SQUASH, OVER] = [0.13, 13]
/** 史莱姆王最多隔多久抖一下；落地声最多隔多久响一下（毫秒） */
const [JIGGLE, TICK] = [130, 125]

type Parts = { hill: HTMLElement; sky: HTMLElement; king: HTMLElement | null; under: HTMLCanvasElement; slimes: HTMLCanvasElement }
export type NamePainter = { frame: (t: number, view: { x: number; y: number; cell: number }) => void; measure: () => void }

type Bit = { rim: HTMLCanvasElement; body: HTMLCanvasElement; w: number; h: number }
/** 边和身子分成两张：挨在一起的先铺边、再画身子，看着是一整个字。边往外多一格 */
function makeBit(w: number, h: number, pose: BitPose, color: SlimeColor, blink: boolean): Bit {
  const art = slimeBit(w, h, pose, color, blink)
  const [rim, body] = [art.rim, art.rects].map((rects) => {
    const canvas = document.createElement('canvas')
    canvas.width = art.w + 2
    canvas.height = art.h + 2
    const ctx = canvas.getContext('2d')
    for (const [x, y, rw, rh, fill] of rects) if (ctx) { ctx.fillStyle = fill; ctx.fillRect(x + 1, y + 1, rw, rh) }
    return canvas
  })
  return { rim, body, w: art.w, h: art.h }
}

/** 压一下、弹回来；脚底不动 */
const squash = (node: HTMLElement | null, frames: readonly string[], duration: number) => { node?.animate(frames.map((transform) => ({ transform, transformOrigin: '50% 100%' })), { duration, easing: 'steps(3)' }) }

/** `margin`：字形四周在版式里留了几格空；`cut`：一格切成几份放照片，底板的边要和照片对齐 */
export function paintName(plan: NamePlan, margin: { x: number; y: number }, cut: number, { hill, sky, king, under, slimes }: Parts): NamePainter {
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
  /** 画过的样子留着；一格多大变了就重来 */
  let kept = new Map<string, Bit>()
  let sized = 0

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

  /** 翻开了的那几块：先铺所有的影子，再铺所有的边，最后铺底；照片在上面那一层，被放大镜推开的地方露出来的是底，不是一块白 */
  const plate = (t: number, x: number, y: number, cell: number) => {
    if (!back) return
    const open = plan.blocks.filter((one) => t >= one.flips)
    const now = `${open.length}:${x}:${y}:${cell}`
    if (now === drawn) return
    drawn = now
    back.clearRect(0, 0, under.width, under.height)
    const rim = Math.max(2, Math.round(unit))
    const line = (start: number, n: number) => Math.round(start + (edgeAt(n, cut) / cut) * cell)
    for (const [shift, grow, color] of [[rim * 2, rim, SHADE], [0, rim, CREAM], [0, 0, BED]] as const) {
      back.fillStyle = color
      for (const one of open) for (const [col, row] of one.cells) {
        const [px, py] = [line(x, col), line(y, row)]
        back.fillRect(px - grow + shift, py - grow + shift, line(x, col + 1) - px + grow * 2, line(y, row + 1) - py + grow * 2)
      }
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
    const [left, top] = [x + margin.x * cell, y + margin.y * cell]
    plate(t, left, top, cell)
    react(t)
    before = t
    if (!front) return
    front.clearRect(0, 0, slimes.width, slimes.height)
    if (t >= plan.end) return
    const scale = cell / unit
    if (scale !== sized) { sized = scale; kept = new Map() }
    /** 站好的先画、还在飞的后画 */
    const [settled, flying]: { bit: Bit; x: number; y: number }[][] = [[], []]
    const put = (list: typeof settled, one: Block, pose: BitPose, cx: number, foot: number, blink = false) => {
      const [w, h] = [Math.round(one.w * scale), Math.round(one.h * scale)]
      const key = `${w}:${h}:${pose}:${one.color}:${blink}`
      const bit = kept.get(key) ?? makeBit(w, h, pose, one.color, blink)
      kept.set(key, bit)
      list.push({ bit, x: Math.round(cx - bit.w / 2) - 1, y: Math.round(foot - bit.h) - 1 })
    }
    for (const one of plan.blocks) {
      const spot: readonly [number, number] = [(skyX + left + (one.col + one.w / 2) * cell) / unit, (skyY + top + (one.row + one.h) * cell) / unit]
      if (one.turn === total - 1 && t >= plan.oops.leaves && t < plan.oops.again) {
        // 最后一只：蹦不够高，掉回史莱姆王头上，压成一摊
        const k = Math.min(1, (t - plan.oops.leaves) / (plan.oops.drops - plan.oops.leaves))
        const high = (crown[1] - spot[1]) * 0.66
        const drift = (spot[0] - crown[0]) * 0.18 * Math.sin(k * Math.PI)
        put(flying, one, k >= 1 ? 'flat' : k < 0.36 ? 'tall' : 'still', crown[0] + drift, crown[1] - high * (1 - (2 * k - 1) ** 2), k > 0.5)
        continue
      }
      if (t < one.leaves || t >= one.flips) continue
      if (t < one.lands) {
        const [px, py, rising] = leapAt(crown, spot, (t - one.leaves) / (one.lands - one.leaves), OVER)
        put(flying, one, rising ? 'tall' : 'still', px, py)
        continue
      }
      const cheer = (t - plan.cheer - one.col * 0.016) / 0.42
      const hop = cheer > 0 && cheer < 1 ? Math.round(Math.sin(cheer * Math.PI) * 5) : 0
      const idle = (t * 0.6 + one.phase) % 1
      const pose: BitPose = hop > 1 ? 'tall' : t - one.lands < SQUASH || idle < 0.06 ? 'flat' : 'still'
      put(settled, one, pose, spot[0], spot[1] - hop, idle > 0.5 && idle < 0.56)
    }
    for (const { bit, x: px, y: py } of settled) front.drawImage(bit.rim, px, py)
    for (const { bit, x: px, y: py } of settled) front.drawImage(bit.body, px, py)
    for (const { bit, x: px, y: py } of flying) { front.drawImage(bit.rim, px, py); front.drawImage(bit.body, px, py) }
  }
  return { frame, measure }
}
