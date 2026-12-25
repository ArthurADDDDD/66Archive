'use client'

import { useEffect, useId, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react'
import { createPortal } from 'react-dom'
import Link, { useLinkStatus } from 'next/link'
import { usePathname } from 'next/navigation'
import { useSiteCopy } from './LiveContentProvider'
import { PixelIcon } from './PixelIcon'

export const NAV_ITEMS = [
  { href: '/', label: '首页', id: 'home' },
  { href: '/chronicle/', label: '大事件', id: 'chronicle' },
  { href: '/archive/', label: '录播室', id: 'archive' },
  { href: '/games/', label: '游戏', id: 'games' },
  { href: '/series/', label: '节目', id: 'series' },
  { href: '/stats/', label: '数据', id: 'stats' },
  { href: '/gallery/', label: '画廊', id: 'gallery' },
  { href: '/contact/', label: '联系我们', id: 'contact' },
] as const

/**
 * 主导航。
 * 宽屏（lg+）：横向一排菜单，光标停在当前那一项。
 * 手机与中屏（<lg）：顶部一行 = 直播状态/站名 + 灯的开关 + 「当前栏目」按钮；
 * 点击展开整宽的菜单（不引入任何 drawer 库）——触控目标 ≥44px、
 * Escape / 点击外部关闭、键盘可达、当前栏目明显、无横向滚动。
 */
export function SiteNav({
  active,
  compact = false,
  statusSlot = true,
}: {
  active: 'home' | 'chronicle' | 'archive' | 'games' | 'series' | 'stats' | 'gallery' | 'contact' | 'entry'
  compact?: boolean
  /** 快捷导航里关闭，保证全站只有页头主导航承载直播状态入口。 */
  statusSlot?: boolean
}) {
  const pathname = usePathname()
  // 导航显示名可以由后台改（去哪个页面是固定的）。拉不到就用基线里的名字。
  const copy = useSiteCopy()
  const items = NAV_ITEMS.map((item) => ({ ...item, label: copy.nav.find((nav) => nav.id === item.id)?.label ?? item.label }))
  const [open, setOpen] = useState(false)
  // 一个页面上可能同时存在两个 SiteNav（页头一个 + 下拉唤起的快捷导航一个），
  // 菜单面板的 id 必须各自唯一，否则 aria-controls 会指向错的那一个。
  const menuId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const [panelTop, setPanelTop] = useState(0)
  const navigatingToRef = useRef<string | null>(null)
  const navigationResetTimerRef = useRef<number | null>(null)
  const [pendingHref, setPendingHref] = useState<string | null>(null)
  // 面板要挂到 body 上（见下方注释），SSR 阶段没有 document，先不渲染。
  const [portalReady, setPortalReady] = useState(false)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPortalReady(true)
  }, [])

  /**
   * Next Link 默认会把视口里的链接全部预取。主导航同时露出七个目标时，首页会立刻
   * 拉下整套子页 RSC（仅录播室压缩前就有 3MB+）和页面脚本，反而把用户真正点的
   * 导航与背景音乐堵在后面。这里关掉视口预取，只在一个目标被 hover / focus 一小段
   * 时间后预热它：桌面仍保留“指向即将打开”的速度，触屏也不会为没点的页面花流量。
   */
  /**
   * 慢网下重复点同一个入口不会让导航队列越积越长。第一次点击照常交给 Next，
   * 后续同目标点击在路由完成前只保留为一次；12 秒后自动放开，避免网络失败时无法重试。
   */
  function beginNavigation(event: ReactMouseEvent<HTMLAnchorElement>, href: string, selected: boolean) {
    if (selected) return
    /**
     * 带修饰键的点击（Cmd/Ctrl 开新标签、Shift 开新窗口、中键）根本不会让**当前**
     * 标签页导航，所以不能上重复点击的锁：解锁只靠 `pathname` 变化或 12 秒兜底定时器，
     * 而当前页压根没换地址。锁着的这 12 秒里，同一个入口的普通点击会被下面的
     * `preventDefault()` 直接吞掉，按钮还一直显示「XX 打开中」——看起来像页面卡死。
     */
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    if (navigatingToRef.current === href) {
      event.preventDefault()
      return
    }

    navigatingToRef.current = href
    setPendingHref(href)
    if (navigationResetTimerRef.current !== null) window.clearTimeout(navigationResetTimerRef.current)
    navigationResetTimerRef.current = window.setTimeout(() => {
      navigatingToRef.current = null
      navigationResetTimerRef.current = null
      setPendingHref(null)
    }, 12_000)
  }

  useEffect(
    () => () => {
      if (navigationResetTimerRef.current !== null) window.clearTimeout(navigationResetTimerRef.current)
    },
    [],
  )

  // 路由已经完成：立即解除重复点击保护，不依赖组件是否被新页面复用。
  useEffect(() => {
    navigatingToRef.current = null
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPendingHref(null)
    if (navigationResetTimerRef.current !== null) {
      window.clearTimeout(navigationResetTimerRef.current)
      navigationResetTimerRef.current = null
    }
  }, [pathname])

  const current = items.find((i) => active === i.id || (active === 'entry' && i.id === 'archive')) ?? items[1]
  const pendingItem = items.find((item) => item.href === pendingHref)

  // 路由变化时自动收起：无需监听——菜单项点击自带 setOpen(false)，
  // 跨页导航则整个组件卸载重置；usePathname 在这里没有收起的意义。

  // 打开时：测 header 底边 → 面板挂在其下；Escape 关闭并归还焦点；点击外部关闭。
  // 面板是 fixed 且只测一次——所以打开期间必须锁住页面滚动，
  // 否则 header 滚走了、面板还悬在原处，变成一块脱离导航的浮空菜单。
  useEffect(() => {
    if (!open) return
    const header = rootRef.current?.closest('header')
    const rect = header?.getBoundingClientRect()
    setPanelTop(Math.max(0, Math.min(rect ? rect.bottom : 0, window.innerHeight)))
    panelRef.current?.querySelector('a')?.focus()

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node
      if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) return
      setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('touchstart', onPointerDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('touchstart', onPointerDown)
    }
  }, [open])

  return (
    <div ref={rootRef} className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2 lg:flex-none lg:gap-4">
      {!compact && (
        statusSlot
          ? <span data-live-status-slot className="flex h-11 min-w-[7.25rem] shrink-0 items-center" />
          : <span className="flex h-11 shrink-0 items-center font-sign text-[1.25rem] text-ink">{copy.site.title}</span>
      )}

      {/* 桌面：一排栏目名，每个下面有一扇窗；当前那间亮着。 */}
      <nav
        aria-label="主导航"
        className="hidden min-w-0 flex-1 items-center overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:flex"
      >
        {items.map((item) => {
          const selected = active === item.id || (active === 'entry' && item.id === 'archive')
          return (
            <Link
              key={item.id}
              href={item.href}
              prefetch={false}
              onClick={(event) => beginNavigation(event, item.href, selected)}
              data-analytics-event="nav.click"
              data-analytics-target={item.id}
              aria-current={selected ? 'page' : undefined}
              aria-busy={pendingHref === item.href || undefined}
              className={`nav-door flex h-11 shrink-0 items-center whitespace-nowrap pl-[0.95rem] pr-1.5 font-sign text-[1.125rem] leading-none xl:pr-2.5 ${selected ? 'text-ink' : 'text-muted hover:text-ink'}`}
            >
              <NavItemLabel label={item.label} />
            </Link>
          )
        })}
      </nav>

      {/* 移动端：当前栏目 + Menu 按钮（≥44px 触控） */}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={menuId}
        aria-haspopup="menu"
        aria-busy={Boolean(pendingItem)}
        className="px-key ml-auto flex h-10 min-w-0 shrink items-center gap-3 px-3 max-[389px]:gap-2 max-[389px]:px-2 font-sign text-[1.125rem] leading-none text-ink lg:hidden"
      >
        <span className="truncate" aria-live="polite">{pendingItem ? `${pendingItem.label}打开中` : current.label}</span>
        <span aria-hidden className="grid w-3.5 shrink-0 gap-[3px]">
          <span className={`h-[2px] bg-current transition-transform duration-200 ${open ? 'translate-y-[5px] rotate-45' : ''}`} />
          <span className={`h-[2px] bg-current transition-opacity duration-200 ${open ? 'opacity-0' : ''}`} />
          <span className={`h-[2px] bg-current transition-transform duration-200 ${open ? '-translate-y-[5px] -rotate-45' : ''}`} />
        </span>
        <span className="sr-only">{open ? '收起菜单' : '展开菜单'}</span>
      </button>

      {/*
        移动端 dropdown：整宽面板，挂在 header 之下。
        必须 portal 到 body——面板虽然是 fixed z-50，但它的父级 header 是 sticky z-30，
        z-index 只在那个层叠上下文内部有效，于是回到顶部按钮 / 下拉快捷导航（都是 z-40）
        和顶部阅读进度条（z-50）会盖在展开的菜单上面。挂到 body 之后 z-[60] 才是全局生效的。
      */}
      {open && portalReady && createPortal(
        <div
          id={menuId}
          role="menu"
          ref={panelRef}
          className="ui-slide-down fixed inset-x-0 z-[60] max-h-[calc(100svh-4rem)] overflow-y-auto bg-base pb-2 shadow-hard lg:hidden"
          style={{ top: panelTop }}
        >
          {/* 游戏菜单：两列大格子，拇指够得着；一格一个图标，当前那格亮边。 */}
          <ul className="site-container-wide grid grid-cols-2 gap-2.5 px-page pb-6 pt-2 sm:grid-cols-4">
            {items.map((item) => {
              const selected = active === item.id || (active === 'entry' && item.id === 'archive')
              return (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    prefetch={false}
                    data-analytics-event="nav.click"
                    data-analytics-target={item.id}
                    role="menuitem"
                    aria-current={selected ? 'page' : undefined}
                    aria-busy={pendingHref === item.href || undefined}
                    onClick={(event) => {
                      beginNavigation(event, item.href, selected)
                      setOpen(false)
                    }}
                    className={`flex min-h-[4rem] items-center gap-3 px-3 active:bg-raised ${selected ? 'bg-raised text-ink' : 'bg-surface text-muted hover:text-ink'}`}
                  >
                    <PixelIcon name={item.id} className="h-9 w-9" />
                    <span className="font-sign text-[1.125rem] leading-none"><NavItemLabel label={item.label} /></span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>,
        document.body,
      )}
    </div>
  )
}

/** Link 的真实路由 pending 状态：点击后下一帧就反馈，不依赖网络或代理速度。 */
export function NavItemLabel({ label }: { label: string }) {
  const { pending } = useLinkStatus()
  return (
    <span className={pending ? 'motion-safe:animate-pulse' : undefined} aria-live="polite">
      {pending ? `${label}打开中` : label}
    </span>
  )
}
