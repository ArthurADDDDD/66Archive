'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { startTunnel, type TripStop, type Tunnel } from '@/lib/tunnel'
import type { Wearer } from '@/lib/zakum-field'
import { HILL } from '@/lib/walk-progress'
import type { SlimeColor } from '@/lib/walk-slimes'
import { hushWalkVoice, playWalkSound } from '@/lib/walk-sound'
import { splitEditMark } from '@/lib/live-edit'
import { LiveSceneLines } from './LiveSceneLines'
import { useSiteTexts } from './LiveContentProvider'
import { ChapterSwitch } from './WalkChapters'
import { NightHill } from './NightHill'
import { preloadMosaic } from './mosaic/data'

/** 一个都没接到的时候，山坡上也有两只在等 */
const WAITING: readonly SlimeColor[] = ['green', 'coral']

/** 比这还短就算点一下 */
const TAP_MS = 180
/** 到了夜空，手停下这么久以后落进页面 */
const SETTLE_MS = 600
const NONE: readonly Wearer[] = []

const quiet = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** 最后一幕留在页面里的时候摆在那条路（.home-play）里，往上补到页面顶端：导航、名字那一截也归这片夜空 */
/** 记在外面那层上：它自己也要按这个数定高（见 globals.css 的 `[data-docked]`） */
const dock = (dialog: HTMLElement) => { const box = dialog.parentElement ?? dialog; box.style.setProperty('--dock', `${Math.round(box.getBoundingClientRect().top + window.scrollY)}px`) }
const settle = (dialog: HTMLElement) => {
  dock(dialog)
  dialog.dataset.docked = ''
  const stage = document.getElementById('home-top')
  if (stage) stage.dataset.docked = ''
}

/**
 * 路尽头那张书桌的抽屉里面：从现在出发，一路飞回小时候，出口是一片夜空，照片在天上拼出她的名字。
 * 隧道怎么画、怎么动见 lib/tunnel.ts。
 */
export function WalkTimeMachine({ stops, from, onSpot, pal, helmets, bare, onBare, onArrive, onLeave }: {
  stops: readonly TripStop[]
  /** 刷新之前在哪一段（一段回忆的 id，或者 `HILL`）；刚跳进来是空的 */
  from?: string
  /** 飞到哪一段了、到了最后一幕 */
  onSpot: (spot: string) => void
  /** 一路抱着艾瑞克来的 */
  pal: boolean
  /** 打完扎昆捡到的头盔，谁戴着 */
  helmets: readonly Wearer[]
  /** 把头盔摘下来收着：隧道里换的那些衣服、皮套才看得见 */
  bare: boolean
  onBare: (bare: boolean) => void
  /** 到了最后一幕 */
  onArrive: () => void
  /** `again`：从头再走一遍；否则回到书桌前 */
  onLeave: (again: boolean) => void
}) {
  const t = useSiteTexts()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [arrived, setArrived] = useState(stops.length === 0 || from === HILL)
  const [caught, setCaught] = useState<readonly SlimeColor[]>([])
  /** 已经留在页面第一屏了，不再是弹层。在最后一幕刷新的，回来直接就是这样：能往下滑，也看得见导航 */
  const [docked, setDocked] = useState(from === HILL)
  const landed = useRef(docked)
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const overflow = document.body.style.overflow
    if (landed.current) {
      settle(dialog)
      // 打开的时候浏览器会选中第一个按钮、还会滚过去：都不要，停在他刷新前看到的地方
      const { scrollY } = window
      dialog.show()
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      window.scrollTo({ top: scrollY, behavior: 'instant' })
    } else {
      dialog.showModal()
      // 默认会选中第一个按钮，空格就变成按它了
      dialog.focus()
      document.body.style.overflow = 'hidden'
    }
    // 装好了，揭开刷新时盖的那层底色（见 BACK_SCRIPT）
    delete document.documentElement.dataset.resume
    hushWalkVoice()
    // 出口要用的照片先取回来
    preloadMosaic('sky.json')
    // 等它把整个屏幕都盖住了，底下那条路就先歇着
    const road = dialog.parentElement
    const covered = window.setTimeout(() => road?.setAttribute('data-covered', ''), 700)
    return () => {
      window.clearTimeout(covered)
      road?.removeAttribute('data-covered')
      document.body.style.overflow = overflow
      delete document.getElementById('home-top')?.dataset.docked
    }
  }, [])
  const arrive = useCallback(() => setArrived(true), [])
  const arriveRef = useRef(onArrive)
  useEffect(() => { arriveRef.current = onArrive }, [onArrive])
  useEffect(() => { if (arrived) { onSpot(HILL); arriveRef.current() } }, [arrived, onSpot])
  /** 一进时光机头盔就先摘下来搁在旁边：不然帽子扣着，看不出变成了谁；想戴有按钮。出了时光机不算数，路上照戴 */
  const [shed, setShed] = useState(true)
  const off = bare || shed
  const worn = off ? NONE : helmets
  const dropped = off ? helmets : NONE
  const swap = helmets.length > 0 ? <button type="button" className="px-btn px-btn--quiet trip__helmet" aria-pressed={!off} onClick={(event) => { if (event.detail > 0) event.currentTarget.blur(); playWalkSound('dress'); setShed(false); onBare(!off) }}>{t(off ? 'home-trip-helmet-on' : 'home-trip-helmet-off')}</button> : null
  /** 这一幕从弹层换成页面自己的第一屏（同一个 dialog，不重画）：导航和左下角的收音机这才露出来 */
  const land = useCallback(() => {
    const dialog = dialogRef.current
    if (!dialog || !document.getElementById('home-top')) return false
    if (dialog.dataset.docked === undefined) {
      document.body.style.overflow = ''
      window.scrollTo({ top: 0, behavior: 'instant' })
      settle(dialog)
      dialog.close()
      dialog.show()
      dialog.focus({ preventScroll: true })
      window.scrollTo({ top: 0, behavior: 'instant' })
      setDocked(true)
    }
    return true
  }, [])
  // 飞到夜空就落进页面。手机上马上落：隧道里的手指带不动页面，等它停反而一直看不见导航。
  // 拿滚轮飞过来的要等手停下来，不然那股劲会把页面接着滚下去
  useEffect(() => {
    if (!arrived || docked) return
    let timer = window.setTimeout(land, window.matchMedia('(pointer: coarse)').matches ? 0 : SETTLE_MS)
    const wait = () => { window.clearTimeout(timer); timer = window.setTimeout(land, SETTLE_MS) }
    window.addEventListener('wheel', wait, { passive: true })
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('wheel', wait)
    }
  }, [arrived, docked, land])
  /** 从山坡往下滑回网页。之后上上下下都是普通滚动，滑回来还是这片夜空；要回路上就按底下的按钮 */
  const descend = useCallback(() => {
    const stage = document.getElementById('home-top')
    if (!stage || !land()) { onLeave(false); return }
    window.scrollTo({ top: window.scrollY + stage.getBoundingClientRect().bottom, behavior: quiet() ? 'instant' : 'smooth' })
  }, [land, onLeave])
  // 转屏、改窗口大小以后重新对齐
  useEffect(() => {
    const dialog = dialogRef.current
    if (!docked || !dialog) return
    const fit = () => dock(dialog)
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [docked])
  const undress = useCallback(() => setShed(true), [])
  const take = useCallback((color: SlimeColor) => setCaught((list) => [...list, color]), [])
  return (
    <dialog ref={dialogRef} tabIndex={-1} className="trip" aria-label={t('home-trip-label')} onCancel={(event) => { event.preventDefault(); onLeave(false) }}>
      {arrived
        ? <NightHill slimes={caught.length ? caught : WAITING} pal={pal} trophies={helmets} docked={docked} onWear={() => onBare(false)} onLeave={onLeave} onDown={descend} />
        : <Flight stops={stops} from={from} onSpot={onSpot} pal={pal} helmets={worn} dropped={dropped} swap={swap} onOutfit={undress} onCatch={take} onEnd={arrive} onLeave={() => onLeave(false)} />}
      <LiveSceneLines />
    </dialog>
  )
}

/** 大事件里没有卡片的、在这里要换个更短说法的，和屏幕上的字幕 */
const ownWords = (t: (id: string) => string): Record<string, Partial<TripStop>> => ({
  'ocarina-remake-launch': { body: t('home-trip-ocarina-body') },
  postpartum: { body: t('home-trip-postpartum-body'), say: [t('home-trip-say-postpartum-1'), t('home-trip-say-postpartum-2')] },
  'split-fiction-2025': { body: t('home-trip-split-body'), say: [t('home-trip-say-split-1')] },
  'black-myth-era': { body: t('home-trip-wukong-body'), say: [t('home-trip-say-wukong-1')] },
  'anniversary-2023-eight-years': { say: [t('home-trip-say-eight-1'), t('home-trip-say-eight-2')] },
  'wedding-2022': { title: t('home-trip-wedding'), body: t('home-trip-wedding-body'), say: [t('home-trip-say-wedding-1')] },
  'birthday-2022-pikachu': { body: t('home-trip-pikachu-body') },
  'anniversary-2022-warm-wind': { body: t('home-trip-warm-body') },
  'number-723': { body: t('home-trip-723-line'), say: [t('home-trip-say-723-game'), t('home-trip-say-723-run'), t('home-trip-say-723-man'), t('home-trip-say-723-boast')] },
  'kuanian-2020': { body: t('home-trip-kuanian-body') },
  'spring-dance-2019': { title: t('home-trip-dance'), body: t('home-trip-dance-body') },
  'anniversary-2018-gala': { body: t('home-trip-2018-body'), say: [t('home-trip-say-piano-1'), t('home-trip-say-piano-2')] },
  'birthday-2017-dazhou-song': { body: t('home-trip-2017-body'), say: [t('home-trip-say-dad-1'), t('home-trip-say-dad-2'), t('home-trip-say-dad-3')] },
  'morimi-2017': { body: t('home-trip-morimi-body') },
  'geometry-dash-2017': { body: t('home-trip-dash-body') },
  'binge-game': { body: t('home-trip-binge-body'), say: [t('home-trip-say-binge-1'), t('home-trip-say-binge-2')] },
  'tsinghua-arch': { body: t('home-trip-school-body') },
  'maplestory-memory': { body: t('home-trip-maple-body'), say: [t('home-trip-maple-say')] },
  'school-tan': { title: t('home-trip-tan'), body: t('home-trip-tan-body'), say: [t('home-trip-say-tan-1'), t('home-trip-say-tan-2')] },
  'count-fingers': { title: t('home-trip-fingers'), body: t('home-trip-fingers-body'), say: [t('home-trip-say-fingers-1'), t('home-trip-say-fingers-2'), t('home-trip-say-fingers-3'), t('home-trip-say-fingers-4')] },
  'nes-night': { title: t('home-trip-nes'), body: t('home-trip-nes-body') },
})

function Flight({ stops: dated, from, onSpot, pal, helmets, dropped, swap, onOutfit, onCatch, onEnd, onLeave }: { stops: readonly TripStop[]; from?: string; onSpot: (spot: string) => void; pal: boolean; helmets: readonly Wearer[]; /** 摘下来、搁在抽屉边上的 */ dropped: readonly Wearer[]; swap: ReactNode; /** 她换上了一身衣服 */ onOutfit: () => void; onCatch: (color: SlimeColor) => void; onEnd: () => void; onLeave: () => void }) {
  const t = useSiteTexts()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const footRef = useRef<HTMLDivElement>(null)
  const yearRef = useRef<HTMLParagraphElement>(null)
  const tunnelRef = useRef<Tunnel | null>(null)
  /** 隧道还在等字体，他已经按住了：开了就照办 */
  const early = useRef<-1 | 0 | 1>(0)
  /** 隧道还没搭好就按住了 Shift：搭好了接着冲 */
  const rushing = useRef(false)
  const [at, setAt] = useState<number | null>(null)
  /** 最近停在哪一段：刷新了、文案到了重开隧道，都从这儿接着 */
  const spotRef = useRef(from)
  const [ready, setReady] = useState(false)
  /** 还没动过之前，告诉人怎么开 */
  const [steered, setSteered] = useState(false)
  /** 前面有史莱姆：在左边还是右边 */
  const [near, setNear] = useState<-1 | 0 | 1>(0)
  const [met, setMet] = useState(false)
  /** 提示整趟只出现一次：第一只飞过去了，就不再说 */
  const hinted = useRef(false)
  const wornRef = useRef({ helmets, dropped })
  useEffect(() => { wornRef.current = { helmets, dropped }; tunnelRef.current?.wear(helmets, dropped) }, [helmets, dropped])
  // 这几样写在画布上，现场编辑的标记不能带进去
  const [pants] = splitEditMark(t('home-trip-sign-pants'))
  const [fish] = splitEditMark(t('home-trip-sign-fish'))
  const [note] = splitEditMark(t('home-trip-sign-note'))
  const [replay] = splitEditMark(t('home-trip-replay'))
  /** 大事件里没有卡片的、在这里要换个说法的几段，和屏幕上的字幕。先拼成一个字符串：文案没变就不重开隧道 */
  const words = JSON.stringify(ownWords(t))
  const stops = useMemo(() => {
    const own = JSON.parse(words) as Record<string, Partial<TripStop>>
    return dated.map((stop) => ({ ...stop, ...own[stop.id], ...(own[stop.id]?.say ? { say: own[stop.id].say?.map((line) => splitEditMark(line)[0]) } : {}) }))
  }, [dated, words])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let live = true
    playWalkSound('warp')
    // 牌子上的字是写在画布上的，等字体到了再写；字体来得太慢就先开
    const font = document.fonts.load('12px "Nvliu Pixel"', pants + fish + note + replay + words).catch(() => [])
    void Promise.race([font, new Promise((resolve) => window.setTimeout(resolve, 600))]).then(() => {
      if (!live) return
      const resumed = stops.findIndex((stop) => stop.id === spotRef.current)
      tunnelRef.current = startTunnel(canvas, {
        stops,
        from: resumed < 0 ? null : resumed,
        signs: { pants, fish, note },
        replay,
        pal,
        helmets: wornRef.current.helmets,
        dropped: wornRef.current.dropped,
        still: quiet(),
        foot: footRef.current?.offsetHeight ?? 90,
        onStop: (index) => {
          setAt(index)
          if (index === null) return
          spotRef.current = stops[index].id
          onSpot(stops[index].id)
        },
        onYear: (year) => { if (yearRef.current) yearRef.current.textContent = year },
        onReady: () => setReady(true),
        card: () => {
          const [box, view] = [cardRef.current?.getBoundingClientRect(), canvas.getBoundingClientRect()]
          return box ? { x: box.left - view.left, y: box.top - view.top, width: box.width, height: box.height } : null
        },
        onNear: (side) => { setNear(side); if (side) hinted.current = true; else if (hinted.current) setMet(true) },
        onCatch: (color) => { playWalkSound('slime'); setMet(true); onCatch(color) },
        onDress: (outfit) => { playWalkSound('dress'); if (outfit) onOutfit() },
        onHop: () => playWalkSound('jump'),
        onReplay: () => playWalkSound('coin'),
        onEnd,
      })
      if (rushing.current) tunnelRef.current?.rush(true)
      if (early.current) tunnelRef.current?.hold(early.current)
    })
    return () => { live = false; tunnelRef.current?.destroy(); tunnelRef.current = null }
  }, [fish, note, onCatch, onEnd, onOutfit, onSpot, pal, pants, replay, stops, words])

  // 键盘：→ ↑ 往前，← ↓ 往回，按着飞、松手停；点一下飞到下一段。空格接史莱姆。
  useEffect(() => {
    const ways: Record<string, -1 | 1> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }
    let since = 0
    let pressing = 0
    /** 只按着 Shift 也算往前冲 */
    let alone = false
    const down = (event: KeyboardEvent) => {
      if (event.key === 'Shift') {
        rushing.current = true
        tunnelRef.current?.rush(true)
        if (!event.repeat) playWalkSound('warp')
        if (!pressing && !event.repeat) { alone = true; early.current = 1; setSteered(true); tunnelRef.current?.hold(1) }
        return
      }
      const way = ways[event.key]
      if (event.altKey || event.metaKey || event.ctrlKey || (!way && event.key !== ' ')) return
      if (event.key === ' ' && event.target instanceof HTMLElement && event.target.closest('button')) return
      event.preventDefault()
      if (event.repeat) return
      if (!way) { tunnelRef.current?.act(); return }
      setSteered(true)
      alone = false
      since = performance.now()
      pressing = way
      early.current = way
      tunnelRef.current?.hold(way)
    }
    const up = (event: KeyboardEvent) => {
      if (event.key === 'Shift') {
        rushing.current = false
        tunnelRef.current?.rush(false)
        if (alone) { alone = false; early.current = 0; tunnelRef.current?.hold(0) }
        return
      }
      const way = ways[event.key]
      // 换了个方向按着，先松开的那个不算
      if (!way || way !== pressing) return
      pressing = 0
      early.current = 0
      if (performance.now() - since < TAP_MS) tunnelRef.current?.tap(way)
      else tunnelRef.current?.hold(0)
    }
    const blur = () => { pressing = 0; alone = false; early.current = 0; rushing.current = false; tunnelRef.current?.rush(false); tunnelRef.current?.hold(0) }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  }, [])

  // 滚轮：往下滚是往前飞，停手就停在那儿。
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
    if (!now) {
      const box = event.currentTarget.getBoundingClientRect()
      event.currentTarget.style.cursor = tunnelRef.current?.over(event.clientX - box.left, event.clientY - box.top) ? 'pointer' : ''
      return
    }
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
      <div className="trip__card" data-screen={(at ?? 0) % 2 ? 'left' : 'right'} aria-live="polite">
        {stop && (stop.title || stop.body) && ready && closed !== at && (
          <div key={stop.id} ref={cardRef} className="px-window trip__card-body">
            {stop.date && <p style={{ color: stop.color }}>{stop.date}</p>}
            <p className="trip__title">{stop.title}</p>
            {stop.body && <p className="trip__body">{stop.body}</p>}
            <span aria-hidden className="trip__more">▼</span>
          </div>
        )}
      </div>
      {ready && near !== 0 && !met && <p className="trip__hint" style={{ '--side': near } as CSSProperties}>{t('home-trip-slime')}</p>}
      {ready && swap}
      {ready && <ChapterSwitch className="px-btn px-btn--quiet trip__chapters" />}
      <div ref={footRef} data-i6-play="" className="trip__foot">
        <Steer way={-1} tunnel={tunnelRef} disabled={!ready || at === 0} onUse={() => setSteered(true)} className="px-btn px-btn--quiet">◀ {t('home-trip-back')}</Steer>
        <button type="button" className="px-btn px-btn--quiet" onClick={onLeave}>{t('home-trip-leave')}</button>
        <Steer way={1} tunnel={tunnelRef} disabled={!ready} onUse={() => setSteered(true)} className={`px-btn ${ready && !steered ? 'trip__go' : ''}`}>{t('home-trip-forward')} ▶</Steer>
        <span aria-hidden className="trip__rush"><kbd>Shift</kbd>{t('home-trip-rush')}</span>
      </div>
    </>
  )
}

/** 屏幕上的键按着不松多久就冲起来 */
const RUSH_AFTER = 2600
/** 按着一直飞，松手就停；点一下飞到下一段。 */
function Steer({ way, tunnel, disabled, onUse, className, children }: { way: -1 | 1; tunnel: { readonly current: Tunnel | null }; disabled: boolean; onUse: () => void; className: string; children: React.ReactNode }) {
  /** 哪一刻按下去的；没按着是 0 */
  const since = useRef(0)
  /** 一直按着不松：手机上没有 Shift，按久了就冲起来 */
  const urge = useRef(0)
  const release = () => {
    window.clearTimeout(urge.current)
    tunnel.current?.rush(false)
    if (!since.current) return
    if (performance.now() - since.current < TAP_MS) tunnel.current?.tap(way)
    else tunnel.current?.hold(0)
    since.current = 0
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
        since.current = performance.now()
        tunnel.current?.hold(way)
        urge.current = window.setTimeout(() => tunnel.current?.rush(true), RUSH_AFTER)
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onClick={(event) => {
        if (event.detail > 0) event.currentTarget.blur()
        // 手指和鼠标在松开的时候已经算过了，这里只管用键盘按的
        if (!disabled && event.detail === 0) { onUse(); tunnel.current?.tap(way) }
      }}
    >
      {children}
    </button>
  )
}
