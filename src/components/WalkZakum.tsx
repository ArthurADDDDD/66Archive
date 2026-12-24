'use client'

import { useEffect, useImperativeHandle, useRef, type Ref, type CSSProperties } from 'react'
import type { SpriteName } from '@/lib/pixel-art'
import type { Rect, WalkArt } from '@/lib/walk-art'
import { playWalkSound } from '@/lib/walk-sound'
import { ALTAR, ARROW, BAG, BOOM, BOW, CLAW, COINS, flash, HEAL, HELMET, HELMET_DROP, HELMET_FIT, HELMET_SMALL, HELMET_SMALL_DROP, PARTY, RACK, RACK_EMPTY, RUBBLE, STAR, ZAKUM_ARMS, ZAKUM_BODY } from '@/lib/zakum-art'
import { DROPS, FIELD, type Wearer } from '@/lib/zakum-field'
import { ARM_HP, BAR_HP, BARS, DROP_TIME, dropAt, fighting, newFight, stageOf, strike, tick, type Fight } from '@/lib/zakum-fight'
import { auraSize, auraSpots, RINGS, SEALS } from '@/lib/zakum-aura'
import { PixelArt } from './PixelArt'

/**
 * 冒险岛再往前走：武器架、扎昆、远征队。怎么打在 zakum-fight 里算，这里只管画和出声。
 * 全画在一张一格一像素的画布上，看得见才动，看不见就停。
 */
export type Hand = { kind: 'arrow' | 'star'; x: number; y: number }
export type Zakum = {
  /** 她带着武器站在场子里：远征队动手 */
  engage: (on: boolean) => void
  /** 攻击键按下去、松开；按着不放会一直打 */
  attack: (on: boolean) => void
  /** `beaten`：上次已经打完了 */
  reset: (beaten: boolean) => void
}

/** 画布比场子高出一截，血条画在路面里 */
const TALL = FIELD.ground + 13
const BAR = { x: 98, y: FIELD.ground + 7, w: 60, h: 6 } as const

const cache = new Map<WalkArt, readonly HTMLCanvasElement[]>()
/** 一张画先画好存着；会动的存两张 */
function frames(art: WalkArt): readonly HTMLCanvasElement[] {
  const kept = cache.get(art)
  if (kept) return kept
  const made = (art.flicker ?? [[]]).map((extra) => {
    const canvas = document.createElement('canvas')
    canvas.width = art.w
    canvas.height = art.h
    const ctx = canvas.getContext('2d')
    for (const [x, y, w, h, color] of [...art.rects, ...extra] as readonly Rect[]) if (ctx) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h) }
    return canvas
  })
  cache.set(art, made)
  return made
}
const BODY_HURT = ZAKUM_BODY.map(flash)

/** 伤害数字，3×5，从 0 到 9 */
const NUMERALS = ['75557', '26227', '71747', '71717', '55711', '74717', '74757', '71122', '75757', '75717']
function number(ctx: CanvasRenderingContext2D, value: number, x: number, y: number) {
  for (const [dx, dy, color] of [[1, 1, '#3a1420'], [0, 0, value > 20000 ? '#ffd76a' : '#ff9a4a']] as const) {
    ctx.fillStyle = color
    ;[...String(value)].forEach((digit, i) => [...NUMERALS[Number(digit)]].forEach((row, line) => {
      for (let bit = 0; bit < 3; bit++) if (Number(row) & (4 >> bit)) ctx.fillRect(x + dx + i * 4 + bit, y + dy + line, 1, 1)
    }))
  }
}

function paint(ctx: CanvasRenderingContext2D, fight: Fight, worn: ReadonlySet<Wearer>, still: boolean) {
  const { now, state } = fight
  const beat = Math.floor(now * 4) % 2
  const put = (art: WalkArt, x: number, y: number, mirrored = false) => {
    const drawn = frames(art)
    const [left, top] = [Math.round(x), Math.round(y)]
    if (!mirrored) { ctx.drawImage(drawn[beat % drawn.length], left, top); return }
    ctx.save()
    ctx.translate(left + art.w, top)
    ctx.scale(-1, 1)
    ctx.drawImage(drawn[beat % drawn.length], 0, 0)
    ctx.restore()
  }
  ctx.clearRect(0, 0, FIELD.w, TALL)
  const { x: bx, y: by } = FIELD.boss
  const shake = !still && now < fight.shake ? (Math.floor(now * 30) % 2 ? 1 : -1) : 0
  const stage = stageOf(fight)
  const falling = state === 'fall'
  put(ALTAR, bx - 13, by + 54)
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, FIELD.w, by + 54)
  ctx.clip()
  const white = now < fight.flash[ZAKUM_ARMS.length] || (falling && Math.floor(now * 12) % 3 === 0)
  put((white ? BODY_HURT : ZAKUM_BODY)[stage], bx + shake, by + (falling ? (now - fight.since) * 5 : 0))
  ctx.restore()
  ZAKUM_ARMS.forEach((arm, i) => {
    if (fight.arms[i] > 0) put(now < fight.flash[i] ? arm.hurt : arm.art, bx + arm.x + shake, by + arm.y + (still ? 0 : Math.round(Math.sin(now * 1.7 + i * 1.1))))
  })
  for (const [i, one] of fight.crew.entries()) {
    const cheering = state === 'down' && !still && Math.floor(now * 4 + i * 0.7) % 2 === 0
    put(PARTY[i].art[now - one.acts < 0.18 ? 1 : 0], one.x, one.y - 11 - (cheering ? 2 : 0))
  }
  for (const shot of fight.shots) {
    const t = (now - shot.at) / shot.lasts
    if (t < 0) continue
    const [x, y] = [shot.x0 + (shot.x1 - shot.x0) * t, shot.y0 + (shot.y1 - shot.y0) * t]
    if (shot.kind === 'bag') put(BAG, x - 2, y - 2 - Math.sin(t * Math.PI) * 14)
    else if (shot.kind === 'arrow') put(ARROW, x - 5, y - 1, shot.x1 < shot.x0)
    else if (shot.kind === 'star') put(STAR[Math.floor(now * 20) % 2], x - 2, y - 2)
    else { ctx.fillStyle = '#9be8ff'; ctx.fillRect(Math.round(x) - 2, Math.round(y), 4, 2) }
  }
  for (const spark of fight.sparks) {
    const age = now - spark.at
    if (spark.kind === 'boom') put(BOOM[Math.min(3, Math.floor((age / 0.32) * 4))], spark.x - 6, spark.y - 6)
    else if (spark.kind === 'heal') put(HEAL, spark.x, spark.y)
    else if (spark.kind === 'coin') put(COINS[(Math.floor(age * 12) + spark.n) % 3], spark.x - 2, spark.y - 2)
    else if (spark.kind === 'rubble') put(RUBBLE[spark.n % 4], spark.x - 2, spark.y - 2)
  }
  for (const spark of fight.sparks.filter((one) => one.kind === 'number').slice(-7)) number(ctx, spark.n, Math.round(spark.x), Math.round(spark.y))
  if (state === 'down') {
    DROPS.forEach(({ who }, i) => {
      if (worn.has(who)) return
      const { x, lift } = dropAt(fight, i)
      const art = who === 'duoduo' ? HELMET_SMALL_DROP : HELMET_DROP
      put(art, x, FIELD.ground - lift - art.h - (now - fight.since > DROP_TIME && !still && beat ? 1 : 0))
    })
    return
  }
  // 血条：先是六只手一只一格，手没了换成三管
  ctx.fillStyle = '#141a38'
  ctx.fillRect(BAR.x, BAR.y, BAR.w, BAR.h)
  const cell = (x: number, w: number, full: number, color: string, shade: string) => {
    ctx.fillStyle = '#3a2f55'
    ctx.fillRect(x, BAR.y + 1, w, BAR.h - 2)
    const long = Math.ceil(w * full)
    ctx.fillStyle = color
    ctx.fillRect(x, BAR.y + 1, long, BAR.h - 2)
    ctx.fillStyle = shade
    ctx.fillRect(x, BAR.y + BAR.h - 2, long, 1)
  }
  if (state === 'arms') fight.arms.forEach((hp, i) => cell(BAR.x + 1 + i * 10, 8, hp / ARM_HP, '#c9a57c', '#96704f'))
  else for (let i = 0; i < BARS; i++) cell(BAR.x + 1 + i * 20, 18, i < fight.bars - 1 ? 1 : i === fight.bars - 1 ? fight.hp / BAR_HP : 0, ['#ff5a3c', '#ff8a3c', '#ffc22e'][i], ['#b8322a', '#c9602a', '#c98a1c'][i])
}

/** 这几样音效一串串来，隔太近的只响一次 */
const QUIET_MS = 70

export function WalkZakum({ ref, left, rack, armed, worn, name, loot, arms, onStrike, onDown, hands }: {
  ref: Ref<Zakum>
  /** 场子、武器架在路上第几格 */
  left: number
  rack: number
  armed: boolean
  /** 戴上了的头盔；`null` 是还没打完 */
  worn: readonly Wearer[] | null
  name: string
  /** 掉在地上的大头盔、小头盔叫什么；架子上挂着的叫什么 */
  loot: readonly [string, string]
  arms: readonly [string, string]
  /** 三个人的手这会儿在场子里的哪儿 */
  hands: () => readonly Hand[]
  onStrike: () => void
  /** 头盔落地，可以捡了 */
  onDown: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const live = useRef({ worn: new Set<Wearer>(), hands, onStrike, onDown })
  useEffect(() => { live.current = { worn: new Set(worn ?? []), hands, onStrike, onDown } }, [hands, onDown, onStrike, worn])
  const game = useRef<{ fight: Fight; engaged: boolean; holding: boolean; tapped: boolean; told: boolean } | null>(null)
  // 打完了再回到这一页：它是后来才取来的，听不到当时那声 reset，自己看头盔掉了没有
  const beaten = useRef(worn !== null)
  const start = () => (game.current ??= { fight: newFight(beaten.current), engaged: false, holding: false, tapped: false, told: beaten.current })

  useImperativeHandle(ref, () => ({
    engage: (on) => { start().engaged = on },
    attack: (on) => { const now = start(); now.holding = on; if (on) now.tapped = true },
    reset: (beaten) => { game.current = { fight: newFight(beaten), engaged: false, holding: false, tapped: false, told: beaten } },
  }), [])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    let before = 0
    const heard = new Map<string, number>()
    const run = (at: number) => {
      // 画面这一拍的时间可能比刚记下的还早一点
      const dt = Math.max(0, Math.min(0.05, (at - before) / 1000))
      before = at
      const now = start()
      const { fight } = now
      if ((now.holding || now.tapped) && fighting(fight) && strike(fight, live.current.hands())) { now.tapped = false; live.current.onStrike() }
      tick(fight, dt, now.engaged)
      for (const sound of new Set(fight.sounds)) {
        if (at - (heard.get(sound) ?? -Infinity) < QUIET_MS) continue
        heard.set(sound, at)
        playWalkSound(sound)
      }
      fight.sounds.length = 0
      if (!now.told && fight.state === 'down' && fight.now - fight.since > DROP_TIME) { now.told = true; live.current.onDown() }
      paint(ctx, fight, live.current.worn, still)
      frame = requestAnimationFrame(run)
    }
    // 看不见就停在那儿，走回来接着打
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      frame = 0
      if (!entry.isIntersecting) return
      before = performance.now()
      frame = requestAnimationFrame(run)
    })
    observer.observe(canvas)
    return () => { observer.disconnect(); cancelAnimationFrame(frame) }
  }, [])

  return (
    <>
      <PixelArt art={armed || worn ? RACK_EMPTY : RACK} className="walk__thing" style={{ left: `calc(var(--u) * ${rack})` }} />
      <canvas ref={canvasRef} aria-hidden width={FIELD.w} height={TALL} className="walk__arena" style={{ left: `calc(var(--u) * ${left})`, width: `calc(var(--u) * ${FIELD.w})`, height: `calc(var(--u) * ${TALL})` }} />
      {!armed && !worn && arms.map((one, i) => <span key={one} aria-hidden className="walk__loot" style={{ left: `calc(var(--u) * ${rack + [9, 21][i]})`, '--high': RACK.h } as CSSProperties}>{one}</span>)}
      {worn?.length === 0 && DROPS.map(({ who, x }) => { const [{ w, h }, words] = who === 'duoduo' ? [HELMET_SMALL, loot[1]] : [HELMET, loot[0]]; return <span key={who} aria-hidden className="walk__loot" style={{ left: `calc(var(--u) * ${left + x + w / 2})`, '--high': h } as CSSProperties}>{words}</span> })}
      {!worn && <span aria-hidden className="walk__name walk__name--boss" style={{ left: `calc(var(--u) * ${left + BAR.x - 2})` }}>{name}</span>}
    </>
  )
}

/** 手里的武器和头上的头盔，盖在小人身上 */
export function WalkGear({ who, armed, helmet }: { who: SpriteName; armed: boolean; helmet: boolean }) {
  const weapon = who === 'nvliu' ? { art: BOW, x: 11, y: 3 } : who === 'paopao' || who === 'zhuang' ? { art: CLAW, x: 11, y: 10 } : null
  const at = ({ x, y }: { x: number; y: number }) => ({ left: `calc(var(--u) * ${x})`, top: `calc(var(--u) * ${y})` })
  return (
    <span aria-hidden className="walk__gear">
      {armed && weapon && <PixelArt art={weapon.art} className="walk__weapon" style={at(weapon)} />}
      {helmet && who in HELMET_FIT && <PixelArt art={who === 'duoduo' ? HELMET_SMALL : HELMET} className="walk__helmet" style={at(HELMET_FIT[who as Wearer])} />}
    </span>
  )
}

/** 戴上扎昆头盔以后身后的圈：一个大圆环，头上、左右各一个圆印。放在所有人后面那一层，才不会盖住旁边的人 */
export function WalkAura({ who }: { who: SpriteName }) {
  const size = auraSize(who)
  const spots = auraSpots(size)
  const at = ({ x, y }: { x: number; y: number }) => ({ left: `calc(var(--u) * ${x})`, top: `calc(var(--u) * ${y})` })
  return (
    <>
      {RINGS[size].map((art, i) => <PixelArt key={i} art={art} className="walk__aura-ring" style={{ ...at(spots.ring), animationDelay: `${-i * 0.1}s` }} />)}
      {SEALS.map((art, i) => <PixelArt key={i} art={art} className="walk__aura-seal" style={at(spots.seals[i])} />)}
    </>
  )
}
