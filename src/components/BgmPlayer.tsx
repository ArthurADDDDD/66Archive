'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type MouseEvent as ReactMouseEvent } from 'react'
import { usePathname } from 'next/navigation'
import { BGM_OFF_KEY, BGM_ON_KEY, BGM_VOLUME, BGM_YIELD_EVENT, bgmYielded, fightPlaying, nextTrack, pickTrack, type BgmTrack } from '@/lib/bgm'
import { markEgg } from '@/lib/egg-book'
import { trackSiteEvent } from '@/lib/site-analytics'
import { battleMuted, muteBattle, playWalkSound, setWalkSound, walkSoundOn, WALK_SOUND_EVENT } from '@/lib/walk-sound'
import { Boombox } from './Boombox'
import { setWalkHaste, WALK_HASTE_EVENT, walkHaste } from '@/lib/walk-haste'
import { SiteText } from './SiteText'

/** 连着开关这么多下就按坏了；两下之间隔太久不算连着；坏多久自己好（毫秒） */
const [TOO_MANY, STREAK_MS, MEND_MS] = [7, 1300, 20_000]

/** 停在页脚上面多远（像素） */
const FOOTER_GAP = 20

function watchSound(onChange: () => void) {
  window.addEventListener(WALK_SOUND_EVENT, onChange)
  return () => window.removeEventListener(WALK_SOUND_EVENT, onChange)
}

const watchHaste = (onChange: () => void) => {
  window.addEventListener(WALK_HASTE_EVENT, onChange)
  return () => window.removeEventListener(WALK_HASTE_EVENT, onChange)
}

/**
 * 站内背景音乐。三条硬规则：
 *
 * 1. **离开就停**：切标签页、切到别的应用、锁屏——一律暂停，回来再续上。
 *    这是个视频索引站，用户点开外站视频后老标签页不该还在自己哼。
 * 2. **默认不响**：没按过播放的访客，点页面上任何东西都不会带出音乐。
 *    用户自己按过播放（或换一首）后写进 localStorage，同一设备之后翻页、刷新
 *    才会在首次手势后续上；`preload="none"`，交互前不碰音频网络。
 * 3. **关了就别再响**：用户手动暂停后清掉「打开」记忆，直到再次手动播放或换一首。
 */
export function BgmPlayer() {
  const pathname = usePathname()
  if (pathname === '/live-alerts' || pathname?.startsWith('/live-alerts/') || pathname === '/updates' || pathname?.startsWith('/updates/')) return null
  return <SiteBgmPlayer pathname={pathname} />
}

function SiteBgmPlayer({ pathname }: { pathname: string | null }) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const sound = useSyncExternalStore(watchSound, walkSoundOn, () => true)
  const haste = useSyncExternalStore(watchHaste, walkHaste, () => false)
  const [track, setTrack] = useState<BgmTrack | null>(null)
  const [playing, setPlaying] = useState(false)
  const [loading, setLoading] = useState(false)
  /** 「换一首」平时收着：桌面端 hover / 键盘 focus 时露出，触屏上点一下主键才露出 */
  const [revealed, setRevealed] = useState(false)
  const revealTimerRef = useRef<number | null>(null)
  /** 被按坏了：冒烟、不出声，过一会儿自己好 */
  const [broken, setBroken] = useState(false)
  const streakRef = useRef({ times: 0, at: 0 })
  const mendRef = useRef<number | null>(null)
  useEffect(() => () => { if (mendRef.current !== null) window.clearTimeout(mendRef.current) }, [])
  /** 用户意愿：音乐「应该」是开着的吗（和实际有没有在响分开） */
  const wantsRef = useRef(false)
  /** 只有真正收到过用户手势，回到页面时才允许自动续播。 */
  const activatedRef = useRef(false)
  /** 「换一首」会更换 <source>，等 DOM 更新后再起播新曲。 */
  const playAfterTrackChangeRef = useRef(false)
  /** 页面里有别的声音在放：这会儿按什么键都不把音乐叫回来 */
  const yieldedRef = useRef(false)
  /** 这会儿轮到扎昆的音乐；它响起来之前，站里的音乐开没开、本机记的是什么 */
  const fightRef = useRef(false)
  const beforeRef = useRef<{ wants: boolean; on: string | null; off: string | null }>({ wants: false, on: null, off: null })
  const fadeRef = useRef<number | null>(null)
  /** 同一时刻只留一个 play() promise；慢网下连点不会叠出多轮起播请求。 */
  const playAttemptRef = useRef<Promise<boolean> | null>(null)

  const dockRef = useRef<HTMLDivElement>(null)

  /**
   * 音乐按钮平时固定在视口左下角；滚到页脚时停在页脚上面，留出一截，
   * 不压页脚的字、也不贴着它。向上滚动离开页脚后自动回到原本的底部间距。手机、电脑一样。
   *
   * 不改动播放器的播放状态，也不把它放进带入场 transform 的页面容器里：
   * 那会让 position: fixed 失去相对视口定位的能力。
   */
  useLayoutEffect(() => {
    const dock = dockRef.current
    if (!dock) return

    let frame = 0
    let observedFooter: HTMLElement | null = null

    function position() {
      frame = 0
      // 回调运行时重新取 ref，确保 TypeScript 和卸载期间都能安全处理。
      const dock = dockRef.current
      if (!dock) return
      // 只认共享的站点页脚；其他组件（如弹窗）自己的 footer 不参与避让。
      const footer = document.querySelector<HTMLElement>('footer[data-site-footer]')
      if (footer !== observedFooter) {
        if (observedFooter) resizeObserver.unobserve(observedFooter)
        if (footer) resizeObserver.observe(footer)
        observedFooter = footer
      }

      // 平时离屏幕底边多远写在样式里（--rest）；手机横着时它在顶上，没有这个数，不用让
      const rest = parseFloat(getComputedStyle(dock).getPropertyValue('--rest'))
      const line = footer ? footer.getBoundingClientRect().top - FOOTER_GAP : Infinity
      if (!(line < window.innerHeight - rest)) {
        if (dock.style.position) Object.assign(dock.style, { position: '', top: '', bottom: '' })
        return
      }
      // 页脚上来了：放到页面上，停在页脚上面，跟着页面一起滚。不逐帧改位置，手指滑得再快也看不见它追着跑
      const box = dock.getBoundingClientRect()
      if (dock.style.position && Math.abs(box.bottom - line) < 1) return
      Object.assign(dock.style, { position: 'absolute', top: '0px', bottom: 'auto' })
      dock.style.top = `${Math.floor(line - box.height - dock.getBoundingClientRect().top)}px`
    }

    function schedulePosition() {
      if (frame === 0) frame = window.requestAnimationFrame(position)
    }

    // 懒加载区块展开 / 字体尺寸变化可能把页脚推走；不应等到用户再滚动才修正。
    const resizeObserver = new ResizeObserver(schedulePosition)
    resizeObserver.observe(document.body)
    position()
    window.addEventListener('scroll', schedulePosition, { passive: true })
    window.addEventListener('resize', schedulePosition)
    window.visualViewport?.addEventListener('resize', schedulePosition)

    return () => {
      window.removeEventListener('scroll', schedulePosition)
      window.removeEventListener('resize', schedulePosition)
      window.visualViewport?.removeEventListener('resize', schedulePosition)
      resizeObserver.disconnect()
      if (frame !== 0) window.cancelAnimationFrame(frame)
    }
  }, [pathname, track])

  /** 淡入到目标音量：突然炸响比没有音乐更糟 */
  const fadeIn = useCallback(() => {
    const el = audioRef.current
    if (!el) return
    if (fadeRef.current !== null) window.clearInterval(fadeRef.current)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.volume = BGM_VOLUME
      return
    }
    // 用定时器而不是 rAF：后台标签页里 rAF 会被完全冻住，
    // 音量就永远停在 0——「在播但没声音」比没淡入难查得多。
    const start = Date.now()
    const from = el.volume
    fadeRef.current = window.setInterval(() => {
      const t = Math.min(1, (Date.now() - start) / 1200)
      el.volume = from + (BGM_VOLUME - from) * t
      if (t >= 1 && fadeRef.current !== null) {
        window.clearInterval(fadeRef.current)
        fadeRef.current = null
      }
    }, 40)
  }, [])

  /** 试着播放；被浏览器拦下时返回 false（交给调用方去等一个用户手势） */
  const tryPlay = useCallback((): Promise<boolean> => {
    const el = audioRef.current
    if (!el || document.hidden) return Promise.resolve(false)
    if (!el.paused) return Promise.resolve(true)
    if (playAttemptRef.current) return playAttemptRef.current

    const attempt = (async () => {
      setLoading(true)
      try {
        el.volume = 0
        await el.play()
        // 等它响起来的这会儿，别的声音已经在放了
        if (yieldedRef.current) { el.pause(); return true }
        fadeIn()
        return true
      } catch {
        return false
      } finally {
        playAttemptRef.current = null
        setLoading(false)
      }
    })()
    playAttemptRef.current = attempt
    return attempt
  }, [fadeIn])

  // 客户端决定曲目与用户意愿；这里不发起任何媒体请求。
  useEffect(() => {
    const picked = pickTrack()
    // 曲目只能在客户端定（localStorage 在 SSR 读不到），一次性
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTrack(picked)

    let on = false
    try {
      on = window.localStorage.getItem(BGM_ON_KEY) === '1'
    } catch {
      // 隐私模式下记不住偏好；按默认不响处理。
    }
    wantsRef.current = on
  }, [])

  // 监听首次正常手势，让 iOS 的 play() 直接发生在手势调用栈里。
  // 播放器自己的按钮由 click handler 处理，
  // 否则 pointerdown 播放成功后，紧接着的 click 会误把音乐再次关掉。
  useEffect(() => {
    if (!track || !wantsRef.current) return

    // 页面已经完成一次真实交互、但监听器因 hydration 较慢还没来得及挂上时，
    // userActivation 会替我们记住它。此分支仍严格发生在交互之后，不会提前请求音频。
    if (navigator.userActivation?.hasBeenActive) {
      activatedRef.current = true
      void tryPlay()
    }

    // pointerdown 在部分 Chromium 环境里早于 user activation 生效；click 是
    // 必要的第二道保障。touchend 则覆盖旧版 iOS Safari 的触摸激活时机。
    // wheel / scroll 不是激活手势，不应触发音频请求。
    const gestures = ['pointerdown', 'click', 'keydown', 'touchend'] as const
    const onGesture = (event: Event) => {
      const el = audioRef.current
      if (!wantsRef.current || !el?.paused || document.hidden || yieldedRef.current) return
      const target = event.target
      if (target instanceof Element && target.closest('[data-bgm-control]')) return
      activatedRef.current = true
      void tryPlay()
    }

    gestures.forEach((eventName) => document.addEventListener(eventName, onGesture, { capture: true, passive: true }))

    return () => {
      gestures.forEach((eventName) => document.removeEventListener(eventName, onGesture, true))
    }
  }, [track, tryPlay])

  // 换曲是明确用户手势，可以在新 <source> 挂载后立即加载并续播；
  // 首次挑选曲目时这个标记为 false，因此不会偷跑媒体请求。
  useEffect(() => {
    if (!track || !playAfterTrackChangeRef.current) return
    playAfterTrackChangeRef.current = false
    const el = audioRef.current
    if (!el || !wantsRef.current || document.hidden) return
    el.load()
    void tryPlay()
  }, [track, tryPlay])

  // 离开这个界面就停：切标签页 / 切窗口 / 锁屏
  useEffect(() => {
    const el = audioRef.current
    if (!el) return

    const leave = () => {
      if (el.paused) return
      el.pause()
    }
    /** 让给页面里别的声音：慢慢小下去再停。中途又轮到它了，就从这会儿的音量接着响回来（见 back） */
    const fadeAway = () => {
      if (el.paused) return
      if (fadeRef.current !== null) window.clearInterval(fadeRef.current)
      const [start, from] = [Date.now(), el.volume]
      fadeRef.current = window.setInterval(() => {
        const t = Math.min(1, (Date.now() - start) / 1200)
        el.volume = from * (1 - t)
        if (t < 1) return
        if (fadeRef.current !== null) window.clearInterval(fadeRef.current)
        fadeRef.current = null
        el.pause()
      }, 40)
    }
    const back = () => {
      if (yieldedRef.current || !activatedRef.current || !wantsRef.current || document.hidden) return
      if (el.paused) void tryPlay().then((on) => { if (!on) setPlaying(false) })
      else fadeIn()
    }

    const onVisibility = () => (document.hidden ? leave() : back())
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('blur', leave)
    window.addEventListener('focus', back)
    window.addEventListener('pagehide', leave)
    window.addEventListener('pageshow', back)
    /** 扎昆的音乐响着的时候，录音机就是开着的，不管站里的音乐原来开没开；打完换回站里那首的样子 */
    const watchFight = () => {
      const now = fightPlaying()
      if (now === fightRef.current) return
      fightRef.current = now
      if (!now) { setPlaying(!el.paused || (wantsRef.current && activatedRef.current)); return }
      setPlaying(!battleMuted())
      // 按停了走开、又回来：还是停着，再打开要恢复的也还是第一次那会儿的样子
      if (battleMuted()) return
      beforeRef.current = { wants: wantsRef.current, on: null, off: null }
      try {
        Object.assign(beforeRef.current, { on: window.localStorage.getItem(BGM_ON_KEY), off: window.localStorage.getItem(BGM_OFF_KEY) })
      } catch {
        // 记不住就只管这一次
      }
    }
    const onYield = (event: Event) => {
      yieldedRef.current = (event as CustomEvent<boolean>).detail
      watchFight()
      if (yieldedRef.current) fadeAway()
      else back()
    }
    yieldedRef.current = bgmYielded()
    watchFight()
    window.addEventListener(BGM_YIELD_EVENT, onYield)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('blur', leave)
      window.removeEventListener('focus', back)
      window.removeEventListener('pagehide', leave)
      window.removeEventListener('pageshow', back)
      window.removeEventListener(BGM_YIELD_EVENT, onYield)
    }
  }, [fadeIn, track, tryPlay])

  useEffect(
    () => {
      const audio = audioRef.current
      return () => {
        audio?.pause()
        if (fadeRef.current !== null) window.clearInterval(fadeRef.current)
        if (revealTimerRef.current !== null) window.clearTimeout(revealTimerRef.current)
      }
    },
    [],
  )

  // 面板开着时，只要去干别的（点别处、滑页面、按 Esc）就马上收起，不等倒计时
  useEffect(() => {
    if (!revealed) return
    const close = () => {
      if (revealTimerRef.current !== null) window.clearTimeout(revealTimerRef.current)
      setRevealed(false)
    }
    const away = (event: Event) => { if (!dockRef.current?.contains(event.target as Node)) close() }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') close() }
    document.addEventListener('pointerdown', away, true)
    document.addEventListener('keydown', escape)
    window.addEventListener('scroll', close, { passive: true })
    return () => {
      document.removeEventListener('pointerdown', away, true)
      document.removeEventListener('keydown', escape)
      window.removeEventListener('scroll', close)
    }
  }, [revealed])

  /**
   * 手指没有 hover：点主键的同时把「换一首」顶出来，几秒没动静再收回去。
   * 看这一下是不是手指点的，而不是看设备：带触摸屏的笔记本主指针能 hover，手指照样不能。
   */
  function revealForTouch(event: ReactMouseEvent) {
    // 鼠标、手指点完就松开焦点：不然首页的方向键、空格都还归这颗按钮。用键盘按的不动
    if (event.detail > 0 && document.activeElement instanceof HTMLElement && event.currentTarget.contains(document.activeElement)) document.activeElement.blur()
    const byFinger = (event.nativeEvent as PointerEvent).pointerType === 'touch'
    if (!byFinger && window.matchMedia('(hover: hover)').matches) return
    setRevealed(true)
    if (revealTimerRef.current !== null) window.clearTimeout(revealTimerRef.current)
    revealTimerRef.current = window.setTimeout(() => {
      setRevealed(false)
    }, 3500)
  }

  /** 又按了一下开关；坏着的、刚好按坏的，返回 true，这一下就不算开关了 */
  function wearOut(): boolean {
    if (broken) { playWalkSound('land'); return true }
    const now = performance.now()
    const streak = streakRef.current
    streakRef.current = { times: now - streak.at < STREAK_MS ? streak.times + 1 : 1, at: now }
    if (streakRef.current.times < TOO_MANY) return false
    streakRef.current = { times: 0, at: 0 }
    wantsRef.current = false
    if (fightRef.current) muteBattle(true)
    audioRef.current?.pause()
    setPlaying(false)
    try {
      window.localStorage.setItem(BGM_OFF_KEY, '1')
      window.localStorage.removeItem(BGM_ON_KEY)
    } catch {
      // 记不住就只管这一次
    }
    playWalkSound('crumble')
    setBroken(true)
    markEgg('radio')
    mendRef.current = window.setTimeout(() => setBroken(false), MEND_MS)
    return true
  }

  function skip() {
    if (!track || broken) return
    activatedRef.current = true
    wantsRef.current = true
    beforeRef.current = { wants: true, on: '1', off: null }
    muteBattle(false)
    playAfterTrackChangeRef.current = true
    try {
      window.localStorage.removeItem(BGM_OFF_KEY)
      window.localStorage.setItem(BGM_ON_KEY, '1')
    } catch {
      // 记不住不影响这次切歌
    }
    setTrack(nextTrack(track.id))
  }

  function toggle() {
    const el = audioRef.current
    if (!el) return
    // 扎昆的音乐响着：按一下停的是它，再按一下它接着响。停了，站里的音乐打完也不回来；又打开，就当没按过
    if (fightRef.current) {
      const [on, before] = [battleMuted(), beforeRef.current]
      activatedRef.current = true
      muteBattle(!on)
      setPlaying(on)
      wantsRef.current = on && before.wants
      try {
        for (const [key, value] of [[BGM_ON_KEY, on ? before.on : null], [BGM_OFF_KEY, on ? before.off : '1']] as const) {
          if (value === null) window.localStorage.removeItem(key)
          else window.localStorage.setItem(key, value)
        }
      } catch {
        // 记不住就只管这一次
      }
      return
    }
    if (el.paused) {
      trackSiteEvent('media.play', 'audio')
      muteBattle(false)
      activatedRef.current = true
      wantsRef.current = true
      try {
        window.localStorage.removeItem(BGM_OFF_KEY)
        window.localStorage.setItem(BGM_ON_KEY, '1')
      } catch {
        // 存不下不影响这一次播放
      }
      void tryPlay()
    } else {
      trackSiteEvent('media.pause', 'audio')
      wantsRef.current = false
      el.pause()
      try {
        window.localStorage.setItem(BGM_OFF_KEY, '1')
        window.localStorage.removeItem(BGM_ON_KEY)
      } catch {
        // 这一次先停下；记不住就只影响这次浏览。
      }
    }
  }

  if (!track) return null

  return (
    <>
      {/* 等首次真实手势才让 play() 启动媒体请求。 */}
      <audio
        ref={audioRef}
        loop
        preload="none"
        playsInline
        onPlaying={() => {
          setLoading(false)
          setPlaying(true)
        }}
        onWaiting={() => {
          if (wantsRef.current) setLoading(true)
        }}
        onPause={() => {
          setLoading(false)
          setPlaying(fightRef.current && !battleMuted())
        }}
      >
        <source src={track.webm} type="audio/webm; codecs=opus" />
        <source src={track.m4a} type="audio/mp4; codecs=mp4a.40.2" />
      </audio>

      {/* 一台录音机，不是一条控件：平时只有它自己，指到、点到才把旁边那块小面板翻出来。 */}
      <div ref={dockRef} data-open={revealed} className="sound-dock">
        <button
          type="button"
          data-bgm-control
          onClick={(event) => {
            revealForTouch(event)
            if (!wearOut()) toggle()
          }}
          aria-pressed={playing}
          aria-busy={loading}
          title={loading ? '正在加载背景音乐' : playing ? '点一下，音乐停' : '点一下，放音乐'}
          className="sound-dock__box"
        >
          <span className="sr-only">{loading ? '正在加载背景音乐' : playing ? '暂停背景音乐' : '播放背景音乐'}</span>
          <Boombox playing={playing && !broken} loading={loading && !broken} broken={broken} />
        </button>
        {broken && <span role="status" className="dock-say dock-say--broken"><SiteText id="site-sound-broken" /></span>}

        {/* 老游戏的「声音设定」：两行，音乐换歌，音效开关 */}
        <div className="sound-dock__panel" onClick={revealForTouch}>
          <button
            type="button"
            data-bgm-control
            onClick={(event) => {
              revealForTouch(event)
              skip()
            }}
            title="换一首"
          >
            <span className="sr-only">换一首背景音乐：</span>
            <span><SiteText id="site-sound-music" /></span>
            <b className="tnum">{track.id}</b>
            <PixelNext />
          </button>
          <button
            type="button"
            data-bgm-control
            aria-pressed={sound}
            onClick={(event) => {
              revealForTouch(event)
              setWalkSound(!sound)
              if (!sound) playWalkSound('coin')
            }}
          >
            <span><SiteText id="site-sound-effects" /></span>
            <b>{sound ? <SiteText id="site-sound-on" /> : <SiteText id="site-sound-off" />}</b>
          </button>
          {/* 只有首页那条路上有人说话 */}
          {pathname === '/' && (
            <button
              type="button"
              data-bgm-control
              aria-pressed={haste}
              onClick={(event) => {
                revealForTouch(event)
                setWalkHaste(!haste)
              }}
            >
              <span><SiteText id="home-walk-haste" /></span>
              <b>{haste ? <SiteText id="site-sound-on" /> : <SiteText id="site-sound-off" />}</b>
            </button>
          )}
        </div>

        {/* 「网站有新变化」由录音机说出来：UpdateNotice 用 portal 把气泡放进这里 */}
        <span id="site-dock-slot" className="contents" />
      </div>
    </>
  )
}

/** 换一首：▶▎，和首页对话框里的箭头同一种画法 */
function PixelNext() {
  return (
    <svg viewBox="0 0 6 7" width="18" height="21" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M0 0h1v1h1v1h1v1h1v1h-1v1h-1v1h-1v1h-1zM5 0h1v7h-1z" />
    </svg>
  )
}
