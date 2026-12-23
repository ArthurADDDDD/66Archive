'use client'

import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { eraColors } from '@/config/site'
import { drawSprite, spriteSize, type SpriteName } from '@/lib/pixel-art'
import { startTunnel, type TripStop, type Tunnel } from '@/lib/tunnel'
import { slimeKing, slimeSmall, type SlimeColor } from '@/lib/walk-slimes'
import { hushWalkVoice, playWalkSound } from '@/lib/walk-sound'
import { useSiteTexts } from './LiveContentProvider'
import { PixelArt } from './PixelArt'
import { WalkPhotoWall } from './WalkPhotoWall'
import { preloadMosaic } from './mosaic/data'

const OUTLINE = '#fff6e6'
const FAMILY: readonly SpriteName[] = ['paopao', 'duoduo', 'nvliu', 'zhuang']
/** 一个都没接到的时候，山坡上也有两只在等 */
const WAITING: readonly SlimeColor[] = ['green', 'coral']

const quiet = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * 路尽头那张书桌的抽屉里面：从现在出发，一路飞回小时候，出口是一片夜空，照片在天上拼出她的名字。
 * 隧道怎么画、怎么动见 lib/tunnel.ts。
 */
export function WalkTimeMachine({ stops, onLeave }: {
  stops: readonly TripStop[]
  /** `again`：从头再走一遍；否则回到书桌前 */
  onLeave: (again: boolean) => void
}) {
  const t = useSiteTexts()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [arrived, setArrived] = useState(stops.length === 0)
  const [caught, setCaught] = useState<readonly SlimeColor[]>([])
  /** 已经留在页面第一屏了，不再是弹层 */
  const [docked, setDocked] = useState(false)
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.showModal()
    // 默认会选中第一个按钮，空格就变成按它了
    dialog.focus()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    hushWalkVoice()
    // 出口要用的照片先取回来
    preloadMosaic()
    return () => { document.body.style.overflow = overflow }
  }, [])
  const arrive = useCallback(() => setArrived(true), [])
  /**
   * 从山坡往下滑：这一幕从弹层换成页面自己的第一屏（同一个 dialog，不重画），再往下滚。
   * 之后上上下下都是普通滚动，滑回来还是这片夜空；要回路上就按底下的按钮。
   */
  const descend = useCallback(() => {
    const dialog = dialogRef.current
    const stage = document.getElementById('home-top')
    if (!dialog || !stage) { onLeave(false); return }
    if (dialog.dataset.docked === undefined) {
      document.body.style.overflow = ''
      window.scrollTo({ top: 0, behavior: 'instant' })
      dialog.style.setProperty('--dock', `${Math.round(stage.getBoundingClientRect().top + window.scrollY)}px`)
      dialog.dataset.docked = ''
      dialog.close()
      dialog.show()
      dialog.focus({ preventScroll: true })
      window.scrollTo({ top: 0, behavior: 'instant' })
      setDocked(true)
    }
    window.scrollTo({ top: window.scrollY + stage.getBoundingClientRect().bottom, behavior: quiet() ? 'instant' : 'smooth' })
  }, [onLeave])
  const take = useCallback((color: SlimeColor) => setCaught((list) => [...list, color]), [])
  return (
    <dialog ref={dialogRef} tabIndex={-1} className="trip" aria-label={t('home-trip-label')} onCancel={(event) => { event.preventDefault(); onLeave(false) }}>
      {arrived
        ? <NightHill slimes={caught.length ? caught : WAITING} docked={docked} onLeave={onLeave} onDown={descend} />
        : <Flight stops={stops} onCatch={take} onEnd={arrive} onLeave={() => onLeave(false)} />}
    </dialog>
  )
}

function Flight({ stops, onCatch, onEnd, onLeave }: { stops: readonly TripStop[]; onCatch: (color: SlimeColor) => void; onEnd: () => void; onLeave: () => void }) {
  const t = useSiteTexts()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const footRef = useRef<HTMLDivElement>(null)
  const yearRef = useRef<HTMLParagraphElement>(null)
  const tunnelRef = useRef<Tunnel | null>(null)
  const [at, setAt] = useState<number | null>(null)
  const [ready, setReady] = useState(false)
  /** 还没动过之前，告诉人怎么开 */
  const [steered, setSteered] = useState(false)
  const [near, setNear] = useState(false)
  const [met, setMet] = useState(false)
  const pants = t('home-trip-sign-pants')
  const fish = t('home-trip-sign-fish')
  const note = t('home-trip-sign-note')

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let live = true
    playWalkSound('warp')
    // 牌子上的字是写在画布上的，等字体到了再写；字体来得太慢就先开
    const font = document.fonts.load('12px "Nvliu Pixel"', pants + fish + note).catch(() => [])
    void Promise.race([font, new Promise((resolve) => window.setTimeout(resolve, 600))]).then(() => {
      if (!live) return
      tunnelRef.current = startTunnel(canvas, {
        stops,
        signs: { pants, fish, note },
        still: quiet(),
        foot: footRef.current?.offsetHeight ?? 90,
        onStop: setAt,
        onYear: (year) => { if (yearRef.current) yearRef.current.textContent = year },
        onReady: () => setReady(true),
        onNear: setNear,
        onCatch: (color) => { playWalkSound('slime'); setMet(true); onCatch(color) },
        onDress: () => playWalkSound('dress'),
        onHop: () => playWalkSound('jump'),
        onEnd,
      })
    })
    return () => { live = false; tunnelRef.current?.destroy(); tunnelRef.current = null }
  }, [fish, note, onCatch, onEnd, pants, stops])

  // 键盘：→ ↑ 往前，← ↓ 往回，空格接史莱姆。
  useEffect(() => {
    const ways: Record<string, -1 | 1> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }
    let since = 0
    let pressed = 0
    const down = (event: KeyboardEvent) => {
      const way = ways[event.key]
      if (event.altKey || event.metaKey || event.ctrlKey || (!way && event.key !== ' ')) return
      if (event.key === ' ' && event.target instanceof HTMLElement && event.target.closest('button')) return
      event.preventDefault()
      if (event.repeat) return
      if (!way) { tunnelRef.current?.act(); return }
      setSteered(true)
      since = performance.now()
      // 先等一小会儿，分清是点一下还是按住
      window.clearTimeout(pressed)
      pressed = window.setTimeout(() => tunnelRef.current?.hold(way), 170)
    }
    const up = (event: KeyboardEvent) => {
      const way = ways[event.key]
      if (!way) return
      window.clearTimeout(pressed)
      if (performance.now() - since < 170) tunnelRef.current?.tap(way)
      else tunnelRef.current?.hold(0)
    }
    const blur = () => { window.clearTimeout(pressed); tunnelRef.current?.hold(0) }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.clearTimeout(pressed)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  }, [])

  // 滚轮：往下滚是往前飞，停手就停在最近的一段。
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let timer = 0
    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      setSteered(true)
      const by = Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX
      tunnelRef.current?.push(Math.max(-1.6, Math.min(1.6, by * 0.014)))
      window.clearTimeout(timer)
      timer = window.setTimeout(() => tunnelRef.current?.settle(), 160)
    }
    canvas.addEventListener('wheel', wheel, { passive: false })
    return () => { window.clearTimeout(timer); canvas.removeEventListener('wheel', wheel) }
  }, [])

  // 手指：往左划、往上划是往前（和外面那条路一样）；点一下空地飞到下一段。
  const cardRef = useRef<HTMLDivElement>(null)
  /** 哪一段的对话框被点掉了 */
  const [closed, setClosed] = useState<number | null>(null)
  const drag = useRef<{ x: number; y: number; at: number; moved: boolean; speed: number } | null>(null)
  const onDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, y: event.clientY, at: event.timeStamp, moved: false, speed: 0 }
  }
  const onMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const now = drag.current
    if (!now) return
    const [dx, dy] = [now.x - event.clientX, now.y - event.clientY]
    if (!now.moved && Math.hypot(dx, dy) < 8) return
    const by = (Math.abs(dx) > Math.abs(dy) ? dx : dy) * 0.045
    const dt = Math.max(1, event.timeStamp - now.at)
    drag.current = { x: event.clientX, y: event.clientY, at: event.timeStamp, moved: true, speed: now.speed * 0.6 + (by / dt) * 400 }
    if (now.moved) tunnelRef.current?.push(by)
    setSteered(true)
  }
  const onUp = (event: PointerEvent<HTMLCanvasElement>) => {
    const now = drag.current
    drag.current = null
    if (!now) return
    if (now.moved) { tunnelRef.current?.settle(Math.max(-14, Math.min(14, event.timeStamp - now.at > 90 ? 0 : now.speed * 2.2))); return }
    // 点在对话框上就把它收起来，好看清后面的人；框本身不接手指，从它上面划过照样能飞
    const card = cardRef.current?.getBoundingClientRect()
    if (card && event.clientX >= card.left && event.clientX <= card.right && event.clientY >= card.top && event.clientY <= card.bottom) { setClosed(at); return }
    const box = event.currentTarget.getBoundingClientRect()
    if (!tunnelRef.current?.press(event.clientX - box.left, event.clientY - box.top)) { setSteered(true); tunnelRef.current?.tap(1) }
  }

  // 飞走了就不算收起：下一段、或者再飞回来，对话框照常出现
  if (closed !== null && closed !== at) setClosed(null)
  const stop = at === null ? null : stops[at]
  return (
    <>
      <canvas ref={canvasRef} aria-hidden className="trip__view" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => { drag.current = null; tunnelRef.current?.settle() }} />
      <p ref={yearRef} aria-hidden className="trip__year" data-on={!stop || !ready} />
      <div className="trip__card" aria-live="polite">
        {stop && ready && closed !== at && (
          <div key={stop.id} ref={cardRef} className="px-window trip__card-body">
            {stop.date && <p style={{ color: stop.color }}>{stop.date}</p>}
            <p className="trip__title">{stop.title}</p>
            {stop.body && <p className="trip__body">{stop.body}</p>}
            <span aria-hidden className="trip__more">▼</span>
          </div>
        )}
      </div>
      {ready && near && !met && <p className="trip__hint">{t('home-trip-slime')}</p>}
      <div ref={footRef} className="trip__foot">
        <Steer way={-1} tunnel={tunnelRef} disabled={!ready || at === 0} onUse={() => setSteered(true)} className="px-btn px-btn--quiet">◀ {t('home-trip-back')}</Steer>
        <button type="button" className="px-btn px-btn--quiet" onClick={onLeave}>{t('home-trip-leave')}</button>
        <Steer way={1} tunnel={tunnelRef} disabled={!ready} onUse={() => setSteered(true)} className={`px-btn ${ready && !steered ? 'trip__go' : ''}`}>{t('home-trip-forward')} ▶</Steer>
      </div>
    </>
  )
}

/** 点一下飞一段，按住一直飞。 */
function Steer({ way, tunnel, disabled, onUse, className, children }: { way: -1 | 1; tunnel: { readonly current: Tunnel | null }; disabled: boolean; onUse: () => void; className: string; children: React.ReactNode }) {
  const press = useRef({ timer: 0, holding: false })
  useEffect(() => { const now = press.current; return () => window.clearTimeout(now.timer) }, [])
  const release = () => {
    const now = press.current
    window.clearTimeout(now.timer)
    if (now.holding) tunnel.current?.hold(0)
  }
  return (
    <button
      type="button"
      aria-disabled={disabled}
      className={`${className} trip__steer aria-disabled:opacity-40`}
      onContextMenu={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        if (disabled || (event.pointerType === 'mouse' && event.button !== 0)) return
        event.currentTarget.setPointerCapture(event.pointerId)
        onUse()
        press.current.holding = false
        press.current.timer = window.setTimeout(() => { press.current.holding = true; tunnel.current?.hold(way) }, 200)
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onClick={(event) => {
        if (event.detail > 0) event.currentTarget.blur()
        if (press.current.holding) { press.current.holding = false; return }
        if (!disabled) { onUse(); tunnel.current?.tap(way) }
      }}
    >
      {children}
    </button>
  )
}

const hop = (node: Element | null | undefined, delay = 0) => {
  if (!node || quiet()) return
  node.animate([
    { transform: 'translateY(0)', easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' },
    { transform: 'translateY(calc(var(--u) * -9))', easing: 'cubic-bezier(0.6, 0, 0.8, 0.3)' },
    { transform: 'translateY(0)' },
  ], { duration: 460, delay })
}

const KING = { w: 36, h: 29, rects: slimeKing().map(([x, y, w, h, color]) => [x + 1, y + 1, w, h, color] as const) }

/** 出口：夜里的山坡，一家人站着看天，照片在天上拼成她的名字。 */
function NightHill({ slimes, docked, onLeave, onDown }: { slimes: readonly SlimeColor[]; docked: boolean; onLeave: (again: boolean) => void; onDown: () => void }) {
  const t = useSiteTexts()
  const groupRef = useRef<HTMLDivElement>(null)
  const cheer = useCallback(() => groupRef.current?.querySelectorAll('[data-hop]').forEach((node, i) => hop(node, i * 70)), [])
  useEffect(() => {
    playWalkSound('ending')
    cheer()
  }, [cheer])
  useEffect(() => {
    // 留在页面里以后，空格还给网页翻页
    if (docked) return
    const down = (event: KeyboardEvent) => {
      if (event.key !== ' ' || (event.target instanceof HTMLElement && event.target.closest('button, a'))) return
      event.preventDefault()
      playWalkSound('jump')
      cheer()
    }
    window.addEventListener('keydown', down)
    return () => window.removeEventListener('keydown', down)
  }, [cheer, docked])
  const hillRef = useRef<HTMLDivElement>(null)
  // 到了最后一幕就能往下滑回网页：滚轮、手指、↓ 都行
  useEffect(() => {
    const hill = hillRef.current
    if (!hill || docked) return
    let gone = false
    const go = () => { if (!gone) { gone = true; onDown() } }
    // 刚才在隧道里就是用滚轮飞的：等那一阵停了，再滚才算
    let last = performance.now()
    let armed = false
    let rolled = 0
    const wheel = (event: WheelEvent) => {
      const now = performance.now()
      if (now - last > 280) { armed = true; rolled = 0 }
      last = now
      if (!armed || event.defaultPrevented || event.ctrlKey || event.metaKey) return
      rolled = Math.max(0, rolled + event.deltaY * (event.deltaMode === 1 ? 16 : 1))
      if (rolled > 50) go()
    }
    // 手指按在照片上是在看照片（照片墙会自己接住），按在别处往上划才是往下滚
    let from: number | null = null
    const touch = (event: TouchEvent) => { from = event.defaultPrevented || event.touches.length !== 1 ? null : event.touches[0].clientY }
    const move = (event: TouchEvent) => { if (from !== null && from - event.touches[0].clientY > 48) go() }
    const key = (event: KeyboardEvent) => { if (event.key === 'ArrowDown' || event.key === 'PageDown') { event.preventDefault(); go() } }
    hill.addEventListener('wheel', wheel, { passive: true })
    hill.addEventListener('touchstart', touch, { passive: true })
    hill.addEventListener('touchmove', move, { passive: true })
    window.addEventListener('keydown', key)
    return () => {
      hill.removeEventListener('wheel', wheel)
      hill.removeEventListener('touchstart', touch)
      hill.removeEventListener('touchmove', move)
      window.removeEventListener('keydown', key)
    }
  }, [docked, onDown])
  const poke = (event: { currentTarget: Element }, sound: 'jump' | 'slime') => { playWalkSound(sound); hop(event.currentTarget) }
  return (
    <div ref={hillRef} className="hill">
      <svg aria-hidden className="hill__stars" shapeRendering="crispEdges" viewBox="0 0 240 100" preserveAspectRatio="xMidYMin slice">
        {Array.from({ length: 46 }, (_, i) => <rect key={i} x={(i * 53) % 240} y={(i * 29 + (i % 5) * 7) % 96} width="1" height="1" fill={i % 4 ? '#8ea0e6' : '#ffe3a3'} />)}
      </svg>
      <div className="hill__sky"><WalkPhotoWall /></div>
      <svg aria-hidden className="hill__far" shapeRendering="crispEdges" viewBox="0 0 480 34">{FAR_HILLS}</svg>
      <svg aria-hidden className="hill__near" shapeRendering="crispEdges" viewBox="0 0 480 16">{NEAR_HILL}</svg>
      <div ref={groupRef} className="hill__stand">
        <PixelArt name="tree" className="hill__thing max-sm:hidden" style={at(-86)} />
        <PixelArt name="timeDeskOpen" className="hill__thing max-sm:hidden" style={at(66)} />
        <PixelArt name="lamp" className="hill__thing max-sm:hidden" style={at(-118)} />
        <PixelArt name="slimeJar" className="hill__thing max-sm:hidden" style={at(120)} />
        <PixelArt name="grass" className="hill__thing" style={at(-58)} />
        <PixelArt name="grass" className="hill__thing" style={at(56)} />
        <button type="button" tabIndex={-1} aria-hidden data-hop className="hill__thing" style={at(14)} onClick={(event) => poke(event, 'slime')}><PixelArt art={KING} /></button>
        {FAMILY.map((who, i) => <button key={who} type="button" tabIndex={-1} aria-hidden data-hop className="hill__thing" style={at([-46, -31, -20, -4][i])} onClick={(event) => poke(event, 'jump')}><Walker who={who} /></button>)}
        {slimes.map((color, i) => (
          <button key={i} type="button" tabIndex={-1} aria-hidden data-hop className="hill__thing hill__thing--front" style={at(-58 + ((i * 29 + 6) % 112))} onClick={(event) => poke(event, 'slime')}>
            <PixelArt art={{ w: 12, h: 10, rects: slimeSmall(color) }} />
          </button>
        ))}
      </div>
      <div className="hill__foot">
        <button type="button" className="px-btn" onClick={() => onLeave(true)}>{t('home-trip-again')}</button>
        <button type="button" className="hill__down" aria-label={t('home-trip-down')} onClick={onDown}>▼</button>
      </div>
    </div>
  )
}

/** 离正中几格 */
const at = (cells: number): CSSProperties => ({ left: `calc(50% + var(--u) * ${cells})` })

/** 一级一级的山坡，480 格宽，居中放 */
const slope = (height: (x: number) => number, bottom: number, step: number) => {
  let d = ''
  for (let x = 0; x < 480; x += step) { const h = Math.round(height(x)); d += `M${x} ${bottom - h}h${step}v${h}h-${step}z` }
  return d
}
const FAR_HILLS = (
  <>
    <path fill="#2f3b86" d={slope((x) => 17 + 9 * Math.sin(x * 0.031 + 1) + 5 * Math.sin(x * 0.083), 34, 4)} />
    <path fill="#28547a" d={slope((x) => 9 + 6 * Math.sin(x * 0.026 + 3.6) + 2 * Math.sin(x * 0.09), 34, 4)} />
    {/* 山脚下的几盏灯 */}
    {[62, 71, 96, 133, 141, 338, 352, 389, 398, 421].map((x, i) => <rect key={x} x={x} y={27 + (i % 3) * 2} width="1" height="2" fill={eraColors.video} />)}
  </>
)
const MOUND = (x: number) => 12 - ((x - 240) / 74) ** 2 * 1.6
const NEAR_HILL = (
  <>
    <path fill="#5fae7d" d={slope((x) => Math.max(1, MOUND(x)), 16, 6)} />
    <path fill="#3f8a63" d={slope((x) => Math.max(0, MOUND(x) - 2), 16, 6)} />
  </>
)

function Walker({ who }: { who: SpriteName }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const size = spriteSize(who)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (ctx) drawSprite(ctx, who, 'stand', OUTLINE)
  }, [who])
  return <canvas ref={ref} width={size.w} height={size.h} className="block [image-rendering:pixelated]" style={{ width: `calc(var(--u) * ${size.w})`, height: `calc(var(--u) * ${size.h})` }} />
}
