'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { eraColors } from '@/config/site'
import { APRICOT, BALLOON, FALLEN, FISHBALL, PETALS } from '@/lib/hill-art'
import { CITY, CITY_LIGHTS, LANTERNS } from '@/lib/hill-city'
import { CLOUDS, FULL_MOON, METEORS } from '@/lib/hill-sky'
import { DUCK_BOX } from '@/lib/hill-acts'
import { helmetRack, ZAKUM_EYES, ZAKUM_HEAD } from '@/lib/hill-trophy'
import { ageOf } from '@/lib/hill-sun'
import { useHillLoop } from '@/lib/use-hill-loop'
import { HANDS, useHillPlay } from '@/lib/use-hill-play'
import { markEgg } from '@/lib/egg-book'
import { drawSprite, spriteSize, type SpriteName } from '@/lib/pixel-art'
import { slimeKing, slimeSmall, type SlimeColor } from '@/lib/walk-slimes'
import { playWalkSound } from '@/lib/walk-sound'
import type { Wearer } from '@/lib/zakum-field'
import { SunCount, SunDisc, SunNova } from './HillSun'
import { splitEditMark } from '@/lib/live-edit'
import { useLiveStage } from '@/lib/live-stage'
import { useSiteTexts } from './LiveContentProvider'
import { ChapterSwitch } from './WalkChapters'
import { PixelArt } from './PixelArt'
import { WalkFindIcon } from './WalkFindIcon'
import { WalkPhotoWall } from './WalkPhotoWall'
import { WalkPal } from './WalkPal'
import { EggBookButton } from './WalkTools'
import { WalkAura, WalkGear } from './WalkZakum'

const OUTLINE = '#fff6e6'
const NONE: readonly Wearer[] = []
/** 三口之家在中间，壮壮在旁边，小涡挨着姐姐；数字是离正中几格 */
const FAMILY: readonly (readonly [who: SpriteName, at: number])[] = [['paopao', -61], ['duoduo', -39], ['nvliu', -21], ['xiaowo', 1], ['zhuang', 25]]

const quiet = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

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
export function NightHill({ slimes, pal, trophies, docked, onWear, onLeave, onDown }: { slimes: readonly SlimeColor[]; /** 一路抱着艾瑞克来的 */ pal: boolean; /** 打完扎昆捡到的头盔，是谁的；到这儿都收在架子上 */ trophies: readonly Wearer[]; docked: boolean; /** 从架子上拿来戴了：回到路上也戴着 */ onWear: () => void; onLeave: (again: boolean) => void; onDown: () => void }) {
  const t = useSiteTexts()
  const groupRef = useRef<HTMLDivElement>(null)
  const slimesRef = useRef<HTMLCanvasElement>(null)
  /** 刷新回来的，名字已经看过一遍 */
  const [seen] = useState(docked)
  /** 头盔平时搁在架子上；点一下架子，大家才戴上 */
  const [wearing, setWearing] = useState(false)
  const helmets = wearing ? trophies : NONE
  const cheer = useCallback(() => groupRef.current?.querySelectorAll('[data-hop]').forEach((node, i) => hop(node, i * 70)), [])
  useEffect(() => {
    playWalkSound('ending')
    cheer()
  }, [cheer])
  useEffect(() => { if (pal) markEgg('eric') }, [pal])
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
  const { root: hillRef, line: spoken, heart, meow, gimme, ask, onBuilt, gaze, restart } = useHillPlay(OUTLINE)
  const stage = useLiveStage()
  /** 现场编辑点了哪句，哪句就停住不走 */
  const line = stage?.text && stage.who ? { who: stage.who, id: stage.text } : spoken
  const { left, blast, held, round, poke: hurry } = useHillLoop(hillRef, { onLast: gaze, onDark: restart })
  useEffect(() => { if (round === 3) markEgg('loop') }, [round])
  /** 点朵朵：一次要「拿拿」，一次指小涡 */
  const asked = useRef(false)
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
  }, [docked, hillRef, onDown])
  const poke = (event: { currentTarget: Element }, sound: 'jump' | 'slime') => { playWalkSound(sound); hop(event.currentTarget) }
  return (
    // 山坡上这些东西点一下会动，但不接焦点：不然点过之后再按键盘，浏览器会给它圈一个大白框
    <div ref={hillRef} className="hill" data-age={ageOf(left)} data-blast={blast ?? undefined} data-trophies={trophies.length > 0 || undefined} onMouseDown={(event) => { if (event.target instanceof Element && event.target.closest('button[tabindex="-1"]')) event.preventDefault() }}>
      <svg aria-hidden className="hill__stars" shapeRendering="crispEdges" viewBox="0 0 240 100" preserveAspectRatio="xMidYMin slice">
        {Array.from({ length: 46 }, (_, i) => <rect key={i} x={(i * 53) % 240} y={(i * 29 + (i % 5) * 7) % 96} width="1" height="1" fill={i % 4 ? '#8ea0e6' : '#ffe3a3'} className={i % 3 ? undefined : 'hill__twinkle'} style={i % 3 ? undefined : { animationDuration: `${2.3 + (i % 5) * 0.9}s`, animationDelay: `-${i % 7}s` }} />)}
      </svg>
      <Sky />
      <SunDisc left={left} blast={blast} />
      <WalkPhotoWall hillRef={hillRef} slimesRef={slimesRef} seen={seen} round={round} onBuilt={onBuilt} />
      <Moon />
      <svg aria-hidden className="hill__far" shapeRendering="crispEdges" viewBox="0 0 480 34">{BACK_HILLS}</svg>
      <City />
      <svg aria-hidden className="hill__far" shapeRendering="crispEdges" viewBox="0 0 480 34">{FAR_HILLS}</svg>
      <Balloon />
      <svg aria-hidden className="hill__near" shapeRendering="crispEdges" viewBox="0 0 480 16">{NEAR_HILL}</svg>
      <div ref={groupRef} className="hill__stand">
        <Apricot />
        <PixelArt name="timeDeskOpen" className="hill__thing max-sm:hidden" style={at(66)} />
        <PixelArt name="lamp" className="hill__thing max-sm:hidden" style={at(-130)} />
        <PixelArt name="slimeJar" className="hill__thing max-sm:hidden" style={at(120)} />
        <PixelArt name="grass" className="hill__thing" style={at(-58)} />
        <PixelArt name="grass" className="hill__thing" style={at(56)} />
        <button type="button" tabIndex={-1} aria-hidden data-hop className="hill__thing" style={at(19)} onClick={(event) => poke(event, 'slime')}><span data-king className="block"><PixelArt art={KING} /></span></button>
        {/* 光圈的位置一直留着：人走开了几步再戴上，也跟在脚边 */}
        {FAMILY.filter(([who]) => trophies.some((one) => one === who)).map(([who, x]) => {
          const { w, h } = spriteSize(who)
          return <span key={who} aria-hidden data-aura={who} data-hop className="hill__thing hill__aura" style={{ ...at(x), width: `calc(var(--u) * ${w})`, height: `calc(var(--u) * ${h})` }}>{wearing && <WalkAura who={who} />}</span>
        })}
        {FAMILY.map(([who, x]) => (
          <button
            key={who}
            type="button"
            tabIndex={-1}
            aria-hidden
            data-hop
            data-who={who}
            data-loud={line?.who === who || heart.who === who || undefined}
            data-top={helmets.some((one) => one === who) ? (pal && who === 'nvliu' ? 'both' : 'helmet') : pal && who === 'nvliu' ? 'pal' : undefined}
            className="hill__thing hill__person"
            style={at(x)}
            onClick={(event) => {
              // 点小涡：朵朵指一下，它叫一声；正演着别的，就排在后面，先蹦一下
              if (who === 'xiaowo' && ask(meow)) return
              if (who === 'duoduo') { asked.current = !asked.current; if (ask(asked.current ? gimme : meow)) return }
              if (event.currentTarget.dataset.front) return
              poke(event, 'jump')
              hop(groupRef.current?.querySelector(`[data-aura="${who}"]`))
            }}
          >
            <span className="walk__figure">
              {pal && who === 'nvliu' && <WalkPal part="back" />}
              <Walker who={who} />
              {pal && who === 'nvliu' && <WalkPal part="arms" />}
              {helmets.some((one) => one === who) && <WalkGear who={who} armed={false} helmet />}
              {pal && who === 'nvliu' && <WalkPal part="face" helmet={helmets.includes('nvliu')} />}
              <canvas data-hands width={HANDS.w} height={HANDS.h} className="hill__hands" style={{ left: `calc(var(--u) * ${-HANDS.left})`, top: `calc(var(--u) * ${-HANDS.top})`, width: `calc(var(--u) * ${HANDS.w})`, height: `calc(var(--u) * ${HANDS.h})` }} />
            </span>
            {who === 'xiaowo' && <PixelArt art={FISHBALL} className="hill__mouthful" />}
            {who === heart.who && heart.n > 0 && <PixelArt key={heart.n} art={HEART} className="hill__heart" />}
            {line?.who === who && <span className="walk__say">{[...splitEditMark(t(line.id))[0]].map((char, i) => <span key={i} style={{ animationDelay: `${i * 70}ms` }}>{char}</span>)}{splitEditMark(t(line.id))[1]}</span>}
          </button>
        ))}
        <PixelArt art={DUCK_BOX} className="hill__thing hill__duck" style={at(-67)} />
        <i data-ball aria-hidden className="hill__ball"><PixelArt art={FISHBALL} /></i>
        <i data-stone aria-hidden className="hill__stone" style={at(31)}><WalkFindIcon name="clinic" size="calc(var(--u) * 6)" /></i>
        {slimes.map((color, i) => (
          <button key={i} type="button" tabIndex={-1} aria-hidden data-hop className="hill__thing hill__thing--front" style={at(-58 + ((i * 29 + 6) % 112))} onClick={(event) => poke(event, 'slime')}>
            <PixelArt art={{ w: 12, h: 10, rects: slimeSmall(color) }} />
          </button>
        ))}
      </div>
      <SunCount left={left} blast={blast} held={held} onPoke={hurry} />
      {blast && <SunNova blast={blast} />}
      <div className="hill__foot">
        <div className="hill__keys">
          <button type="button" className="px-btn" onClick={() => onLeave(true)}>{t('home-trip-again')}</button>
          <ChapterSwitch className="px-btn px-btn--quiet" />
        </div>
        <button type="button" className="hill__down" aria-label={t('home-trip-down')} onClick={onDown}>▼</button>
      </div>
      <div className="hill__book"><EggBookButton /></div>
      {trophies.length > 0 && <Trophies owners={trophies} wearing={wearing} onSwap={() => { playWalkSound('dress'); markEgg('rack'); setWearing(!wearing); if (!wearing) onWear(); cheer() }} />}
      <canvas ref={slimesRef} aria-hidden className="hill__slimes" />
    </div>
  )
}

/** 头盔架，旁边摆着扎昆的头当纪念品 */
function Trophies({ owners, wearing, onSwap }: { owners: readonly Wearer[]; wearing: boolean; onSwap: () => void }) {
  const [lit, setLit] = useState(0)
  const rack = useMemo(() => helmetRack(owners, wearing), [owners, wearing])
  return (
    <div className="hill__trophies">
      <button type="button" tabIndex={-1} aria-hidden data-rack onClick={onSwap}><PixelArt art={rack} /></button>
      <button type="button" tabIndex={-1} aria-hidden data-head onClick={() => { playWalkSound('land'); markEgg('head'); setLit((n) => n + 1) }}>
        <PixelArt art={ZAKUM_HEAD} />
        {lit > 0 && <span key={lit} className="hill__glare"><PixelArt art={ZAKUM_EYES} /></span>}
      </button>
    </div>
  )
}

const HEART = { w: 7, h: 6, rects: [[1, 0, 2, 1, '#ff6f83'], [4, 0, 2, 1, '#ff6f83'], [0, 1, 7, 2, '#ff6f83'], [1, 3, 5, 1, '#ff6f83'], [2, 4, 3, 1, '#ff6f83'], [3, 5, 1, 1, '#ff6f83'], [1, 1, 1, 1, '#ffd0d8']] } as const

/** 云和流星，都在照片后面 */
function Sky() {
  return (
    <div aria-hidden className="hill__air">
      {CLOUDS.map((cloud) => (
        <i key={cloud.top} className="hill__cloud" style={{ top: `${cloud.top}%`, animationDuration: `${cloud.seconds}s`, animationDelay: `-${cloud.from}s` }}><PixelArt art={cloud.art} /></i>
      ))}
      {METEORS.map((one) => <i key={one.left} className="hill__meteor" style={{ left: `${one.left}%`, top: `${one.top}%`, animationDuration: `${one.every}s`, animationDelay: `${one.wait}s` }} />)}
    </div>
  )
}

/** 月亮上趴着一只睡着的史莱姆；点一下它蹦起来，天上下一阵流星 */
const SLEEPER = { w: 12, h: 10, rects: [...slimeSmall('lilac').slice(0, -2), [3, 6, 2, 1, '#241d33'], [7, 6, 2, 1, '#241d33']] } as const
const SHOWER = [[92, -4, 0], [70, -6, 160], [99, 14, 300], [54, -5, 480], [83, 6, 620], [66, 10, 860]] as const
function Moon() {
  const [shower, setShower] = useState(0)
  return (
    <>
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        className="hill__moon"
        onClick={(event) => { playWalkSound('coin'); markEgg('moon'); hop(event.currentTarget.querySelector('[data-sleeper]')); if (!quiet()) setShower((n) => n + 1) }}
      >
        <PixelArt art={FULL_MOON} />
        <span data-sleeper className="hill__sleeper"><PixelArt art={SLEEPER} /></span>
      </button>
      {shower > 0 && (
        <div key={shower} aria-hidden className="hill__air">
          {SHOWER.map(([left, top, wait]) => <i key={wait} className="hill__meteor hill__meteor--once" style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${wait}ms` }} />)}
        </div>
      )}
    </>
  )
}

/** 山后头的那座城，灯一盏一盏亮起来；点一下，城里放一阵烟花 */
const SPARKS = ['#ffd27a', '#ff8fb0', '#7fe3ff', '#b3ecc0'] as const
function City() {
  const [party, setParty] = useState(0)
  return (
    <button type="button" tabIndex={-1} aria-hidden className="hill__city" onClick={() => { playWalkSound('coin'); markEgg('city'); if (!quiet()) setParty((n) => n + 1) }}>
      <PixelArt art={CITY} />
      <svg className="hill__lights" shapeRendering="crispEdges" viewBox={`0 0 ${CITY.w} ${CITY.h}`}>
        {CITY_LIGHTS.map((light, i) => <rect key={i} x={light.x} y={light.y} width={light.w} height={light.h} fill={light.color} className={light.flicker ? 'hill__lamp hill__lamp--b' : 'hill__lamp'} style={{ animationDelay: `${light.wait}ms${light.flicker ? `, ${light.wait + 2000}ms` : ''}` }} />)}
      </svg>
      {LANTERNS.map((one) => <i key={one.x} className="hill__lantern" style={{ left: `calc(var(--u) * ${one.x})`, animationDuration: `${one.seconds}s`, animationDelay: `${one.wait}s` }} />)}
      {party > 0 && <span key={party}>{Array.from({ length: 5 }, (_, i) => <i key={i} className="hill__spark" style={{ left: `calc(var(--u) * ${78 + ((i * 31 + party * 13) % 72)})`, top: `calc(var(--u) * ${-10 + ((i * 7) % 12)})`, color: SPARKS[(i + party) % 4], animationDelay: `${i * 260}ms` }} />)}</span>}
    </button>
  )
}

/** 一只发光的气球，从山后头慢慢升上来，灯一颗一颗亮；点一下换个颜色 */
const TINTS = ['blue', 'pink', 'gold', 'green'] as const
function Balloon() {
  const [tint, setTint] = useState(0)
  return (
    <button type="button" tabIndex={-1} aria-hidden className="hill__balloon" data-tint={TINTS[tint % TINTS.length]} onClick={() => { playWalkSound('dress'); markEgg('glow'); setTint((n) => n + 1) }}>
      <svg shapeRendering="crispEdges" viewBox={`0 0 ${BALLOON.w} ${BALLOON.h}`}>
        <g fill="#dfe6ff" opacity="0.16">{BALLOON.glass.map(([x, y, w, h]) => <rect key={y} x={x} y={y} width={w} height={h} />)}</g>
        <g fill="#c9d4ff">{BALLOON.shell.map(([x, y, w, h]) => <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} />)}</g>
        <g key={tint}>{BALLOON.lights.map(([x, y], i) => <rect key={i} x={x} y={y} width="1" height="1" className={i % 3 === 1 ? 'hill__led hill__led--b' : 'hill__led'} style={{ animationDelay: `${(tint ? 0 : 5200) + i * (tint ? 45 : 190)}ms` }} />)}</g>
      </svg>
    </button>
  )
}

/** 奶奶院子里那棵杏树，一直开着花 */
function Apricot() {
  return (
    <div aria-hidden className="hill__tree">
      <PixelArt art={APRICOT} />
      <svg className="hill__fallen" shapeRendering="crispEdges" viewBox="0 0 74 4">
        {FALLEN.map(([x, y], i) => <rect key={x} x={x} y={y} width="2" height="1" fill={i % 3 ? '#ffc9d6' : '#fff1f3'} />)}
      </svg>
      {PETALS.map((petal) => (
        <i
          key={petal.x}
          className={petal.blush ? 'hill__petal hill__petal--blush' : 'hill__petal'}
          style={{ left: `calc(var(--u) * ${petal.x})`, top: `calc(var(--u) * ${petal.y})`, '--drift': petal.drift, '--drop': APRICOT.h - petal.y, animationDuration: `${petal.fall}s`, animationDelay: `-${petal.wait}s` } as CSSProperties}
        />
      ))}
    </div>
  )
}

/** 离正中几格 */
const at = (cells: number): CSSProperties => ({ left: `calc(50% + var(--u) * ${cells})`, '--at': cells } as CSSProperties)

/** 一级一级的山坡，480 格宽，居中放 */
const slope = (height: (x: number) => number, bottom: number, step: number) => {
  let d = ''
  for (let x = 0; x < 480; x += step) { const h = Math.round(height(x)); d += `M${x} ${bottom - h}h${step}v${h}h-${step}z` }
  return d
}
const BACK_HILLS = <path fill="#2f3b86" d={slope((x) => 17 + 9 * Math.sin(x * 0.031 + 1) + 5 * Math.sin(x * 0.083), 34, 4)} />
const FAR_HILLS = (
  <>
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
  return <canvas ref={ref} data-body width={size.w} height={size.h} className="block [image-rendering:pixelated]" style={{ width: `calc(var(--u) * ${size.w})`, height: `calc(var(--u) * ${size.h})` }} />
}
