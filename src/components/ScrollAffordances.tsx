'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { NAV_ITEMS, NavItemLabel, SiteNav } from './SiteNav'
import { useSiteCopy } from './LiveContentProvider'

/**
 * 长页面上的两个滚动辅助件。都是「不打扰」优先：
 * 第一屏一律不出现，只有真的往下走了才登场；离开视野的方式和登场一样安静。
 *
 * - MobileQuickNav：手机端下拉（向上滚）时唤起的轻量导航条。页面很长时不用一路滚回顶部找 nav。
 * - BackToTop：右下角的小圆钮，滚过一屏才淡入。
 *
 * 两者都只做 transform / opacity（合成层，不触发布局）；减少动态效果时仍保留功能，
 * 全局样式会把动画时长压到近乎 0，不需要禁用滚动监听。
 */

/** 共用：滚动位置 + 方向 + 视口高度。rAF 节流，passive 监听。 */
function useScrollState() {
  const [state, setState] = useState({ y: 0, up: false, vh: 0 })
  const lastY = useRef(0)

  useEffect(() => {
    let ticking = false
    const update = () => {
      ticking = false
      const y = window.scrollY
      // 5px 死区：手指微抖或回弹不该让导航条闪来闪去
      const delta = y - lastY.current
      const vh = window.innerHeight
      if (Math.abs(delta) > 5) {
        setState({ y, up: delta < 0, vh })
        lastY.current = y
      } else {
        setState((prev) => (prev.y === y && prev.vh === vh ? prev : { ...prev, y, vh }))
      }
    }
    // 「取消上一个 rAF 再排新的」在快速滚动时会被连续的 scroll 事件反复打断，
    // 导致 update 只在手指停下那一刻才跑一次——方向判断变成看那一瞬间的抖动，
    // 而不是整个滚动过程。改成「已经排了就不再抢」，保证每帧都真正采样一次。
    const onScroll = () => {
      if (ticking) return
      ticking = true
      requestAnimationFrame(update)
    }
    lastY.current = window.scrollY
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  return state
}

export function MobileQuickNav({
  active,
  tools,
}: {
  active: React.ComponentProps<typeof SiteNav>['active']
  /** 搜索、筛选等当前页面操作；与页面入口收进同一个固定胶囊。 */
  tools?: ReactNode
}) {
  return <PageNavCapsule active={active} tools={tools} />
}

/**
 * 长页快捷导航：离开页首后只留一个小胶囊，需要时再展开页面列表。
 * 手机与桌面共用同一套交互，避免同一个功能在不同设备上长成两种东西。
 * 胶囊停在页面统一版心的上沿，不占文档流；往下读时让开，往上滑时出现。
 */
function PageNavCapsule({
  active,
  tools,
}: {
  active: React.ComponentProps<typeof SiteNav>['active']
  tools?: ReactNode
}) {
  const { y, up } = useScrollState()
  const pathname = usePathname()
  const copy = useSiteCopy()
  const [open, setOpen] = useState(false)
  const [pendingHref, setPendingHref] = useState<string | null>(null)
  const [mounted, setMounted] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const navigationId = useId()
  const pendingResetTimerRef = useRef<number | null>(null)
  // 胶囊里的搜索框、筛选正在用时（焦点在胶囊内），往下滑也不能把它藏掉。
  const [engaged, setEngaged] = useState(false)
  /*
   * 页头离开后才需要胶囊（原先半屏以上的阈值很像组件迟迟没加载）。
   * 往下读时藏起来、往上滑一点就出现，和右下角「回到顶部」同一个规矩；
   * 菜单展开、正在跳转或正在用胶囊里的工具时保持显示。方向判断自带 5px 死区，手指微抖不会闪。
   */
  const shown = y > 96 && (up || open || engaged || pendingHref !== null)
  /**
   * 页头是 sticky 的页面上，胶囊正好浮在页头最左边（直播状态那一格）。以前写死 top-3 / top-4，
   * 页头这一行的高度一变（导航换行、状态格有无内容），胶囊就比导航高出一截。
   * 现在量页头这一行的真实位置，让两者垂直居中对齐；页头滚走了（非 sticky 页面）才退回默认位置。
   */
  const [alignTop, setAlignTop] = useState<number | null>(null)
  useEffect(() => {
    if (!shown) return
    /*
     * 只在胶囊出现的那一刻、以及窗口尺寸变化时量一次，不跟着每一帧滚动量：
     * 胶囊出现时（y > 96）页头要么是 sticky 的——位置固定，之后不会变；要么已经滚出屏幕。
     * 以前依赖 y，全站每一帧滚动都要强制算一次布局。
     */
    const measure = () => {
      // 页头上下内边距对称，页头自身的垂直中心就是导航那一行的中心（各页页头结构不同，不去找内层）。
      const row = document.querySelector<HTMLElement>('header')
      const capsule = rootRef.current
      if (!row || !capsule) {
        setAlignTop(null)
        return
      }
      const rect = row.getBoundingClientRect()
      setAlignTop(rect.bottom > 0 ? Math.round(rect.top + rect.height / 2 - capsule.offsetHeight / 2) : null)
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [shown])
  const items = NAV_ITEMS.map((item) => ({ ...item, label: copy.nav.find((nav) => nav.id === item.id)?.label ?? item.label }))
  const current = items.find((item) => active === item.id || (active === 'entry' && item.id === 'archive')) ?? items[0]
  const pendingItem = items.find((item) => item.href === pendingHref)

  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true))
    return () => {
      cancelAnimationFrame(frame)
      if (pendingResetTimerRef.current !== null) window.clearTimeout(pendingResetTimerRef.current)
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPendingHref(null)
    if (pendingResetTimerRef.current !== null) {
      window.clearTimeout(pendingResetTimerRef.current)
      pendingResetTimerRef.current = null
    }
  }, [pathname])

  function beginNavigation(href: string, selected: boolean) {
    if (selected) {
      setOpen(false)
      return
    }

    setPendingHref(href)
    setOpen(false)
    if (pendingResetTimerRef.current !== null) window.clearTimeout(pendingResetTimerRef.current)
    pendingResetTimerRef.current = window.setTimeout(() => {
      setPendingHref(null)
      pendingResetTimerRef.current = null
    }, 12_000)
  }

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent | TouchEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('touchstart', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('touchstart', close)
    }
  }, [open])

  if (!mounted) return null

  return createPortal(
    <div
      aria-hidden={!shown}
      className={`pointer-events-none fixed inset-x-0 top-3 z-40 block transition-[opacity,transform] duration-200 sm:top-4 ${
        shown ? 'translate-y-0 opacity-100' : '-translate-y-3 opacity-0'
      }`}
      style={{ transitionTimingFunction: 'var(--ease-out-expo)', ...(alignTop !== null ? { top: alignTop } : null) }}
    >
      <div className="site-header-container px-page">
        <div
          ref={rootRef}
          onFocus={(event) => setEngaged(event.target !== (triggerRef.current as EventTarget | null))}
          onBlur={(event) => {
            if (event.currentTarget.contains(event.relatedTarget)) return
            setOpen(false)
            setEngaged(false)
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Escape' || !open) return
            event.preventDefault()
            event.stopPropagation()
            setOpen(false)
            triggerRef.current?.focus()
          }}
          inert={!shown}
          className="px-key pointer-events-auto relative inline-flex max-w-full items-center"
        >
          <button
            ref={triggerRef}
            type="button"
            tabIndex={shown ? 0 : -1}
            aria-expanded={shown && open}
            aria-controls={shown && open ? navigationId : undefined}
            aria-busy={Boolean(pendingItem)}
            aria-label={pendingItem ? `${pendingItem.label}打开中` : `${current.label}，打开页面导航`}
            onClick={() => setOpen((value) => !value)}
            className={`flex h-10 items-center gap-3 px-3 font-sign text-[1.125rem] leading-none text-ink ${pendingItem ? 'motion-safe:animate-pulse' : ''}`}
          >
            <span aria-live="polite">{pendingItem ? `${pendingItem.label}打开中` : current.label}</span>
            <svg viewBox="0 0 7 4" width="14" height="8" fill="currentColor" shapeRendering="crispEdges" aria-hidden className={open ? 'rotate-180' : ''}>
              <path d="M0 0h7v1h-1v1h-1v1h-1v1h-1v-1h-1v-1h-1v-1h-1z" />
            </svg>
          </button>

          {tools && (
            <div className="flex min-w-0 items-center px-0.5">
              {tools}
            </div>
          )}

          {shown && open && (
            <nav
              id={navigationId}
              aria-label="页面导航"
              className="ui-sheet-in px-key absolute left-0 top-full mt-4 w-52 p-2"
            >
              <ul className="grid gap-0.5">
                {items.map((item) => {
                  const selected = active === item.id || (active === 'entry' && item.id === 'archive')
                  return (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        prefetch={false}
                        aria-current={selected ? 'page' : undefined}
                        aria-busy={pendingHref === item.href || undefined}
                        onClick={() => beginNavigation(item.href, selected)}
                        className={`nav-door flex min-h-11 items-center pl-5 pr-3 font-sign text-[1.125rem] leading-none ${
                          selected ? 'text-ink' : 'text-muted hover:text-ink'
                        }`}
                      >
                        <NavItemLabel label={item.label} />
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </nav>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

/**
 * 回到顶部：右下角小圆钮。
 * 离开第一屏后，向上滚才出现；继续向下浏览时保持隐藏。
 * 挂到 body，避免页面入场动画的 transform 把 fixed 限制在 main 内，
 * 导致按钮看起来只出现在文档最底部。
 */
export function BackToTop() {
  const { y, up, vh } = useScrollState()
  const [mounted, setMounted] = useState(false)
  const shown = vh > 0 && y > vh && up

  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true))
    return () => cancelAnimationFrame(frame)
  }, [])

  const button = (
    <button
      type="button"
      tabIndex={shown ? 0 : -1}
      aria-hidden={!shown}
      onClick={() => {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
      }}
      className={`px-btn px-btn--quiet !fixed bottom-6 right-4 z-40 h-11 w-11 !p-0 hover:border-live/60 hover:text-ink sm:bottom-8 sm:right-8 ${
        shown ? '' : 'pointer-events-none opacity-0'
      }`}
    >
      <span className="sr-only">回到顶部</span>
      <svg viewBox="0 0 7 7" width="21" height="21" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
        <path d="M3 0h1v1h1v1h1v1h1v1h-2v3h-3v-3h-2v-1h1v-1h1v-1h1z" />
      </svg>
    </button>
  )

  return mounted ? createPortal(button, document.body) : null
}
