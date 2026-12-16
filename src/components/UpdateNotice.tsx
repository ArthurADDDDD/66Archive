'use client'

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { UpdateTag } from './UpdateTag'
import { UpdateCopy } from './UpdateCopy'
import { SiteText } from './SiteText'
import { useLiveEditActive, useSiteText } from './LiveContentProvider'
import {
  getUpdateNotice,
  shouldShowUpdateNotice,
  UPDATE_NOTICE_STORAGE_KEY,
  type UpdateNoticeData,
} from '@/lib/update-notice'

/**
 * Recent feature highlights are announced once per browser version.
 * Visitors first get a small pill, so nothing covers the page. Where it sits (站长 12-16：原来叠在
 * 音乐按钮正上方，两颗浮钮挤在一起很丑):
 * - 宽屏（≥1024）：并进左下角的音乐胶囊里（BgmPlayer 留的 #site-dock-slot），跟着它一起避让页脚；
 * - 手机、平板：底部已经有音乐钮、「接着上次」、目录胶囊，挤不下，改到顶部右侧：和导航胶囊同高同样式、
 *   右边对齐页面安全边距。页首时贴在导航按钮下方；往下滚、导航收成左上角的浮动胶囊后，
 *   它停在同一排的右边（top-3 / sm:top-4，与浮动导航一致），一左一右、一样大。
 * tapping it opens the full card (mobile: centered dialog, desktop: non-blocking card).
 * The live-edit preview opens the card directly.
 * Full history lives on /updates/ and opens in a separate tab.
 */
export function UpdateNotice() {
  const pathname = usePathname()
  const liveEditing = useLiveEditActive()
  const closeLabel = useSiteText('site-update-notice-close')
  const regionLabel = useSiteText('site-update-notice-region')
  const [notice, setNotice] = useState<UpdateNoticeData | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [mobile, setMobile] = useState(false)
  const [dockSlot, setDockSlot] = useState<HTMLElement | null>(null)
  const topPillRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const media = window.matchMedia('(max-width: 639px)')
    const check = () => setMobile(media.matches)
    check()
    media.addEventListener('change', check)
    return () => media.removeEventListener('change', check)
  }, [])

  useEffect(() => {
    // Reading history in this tab must never trigger or retain the announcement.
    if (pathname === '/updates' || pathname?.startsWith('/updates/')) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setNotice(null)
      return
    }
    // Inside live editing, only the dedicated preview shortcut may open this card.
    // All other editor pages stay unobstructed, including the homepage and privacy page.
    const preview = liveEditing && new URLSearchParams(window.location.search).get('edit-update-notice') === '1'
    if (liveEditing && !preview) return
    // A push-test link already opens its own dialog.
    if (!liveEditing && window.location.hash.includes('push-test=')) return
    const next = getUpdateNotice()
    if (!next) return

    let seen: string | null = null
    try {
      seen = window.localStorage.getItem(UPDATE_NOTICE_STORAGE_KEY)
    } catch {
      // The current visit still works if storage is unavailable.
    }
    if (!liveEditing && !shouldShowUpdateNotice(seen, next)) return

    const timer = window.setTimeout(() => {
      setNotice(next)
      setExpanded(liveEditing)
      // A preview must not count as a visitor seeing the release announcement.
      if (!liveEditing) {
        try {
          window.localStorage.setItem(UPDATE_NOTICE_STORAGE_KEY, next.version)
        } catch {
          // No personal data or server-side tracking is involved.
        }
      }
    }, liveEditing ? 0 : 1200)
    return () => window.clearTimeout(timer)
  }, [pathname, liveEditing])

  // 宽屏把小角标挂进音乐胶囊；窄屏（或没有音乐胶囊时）用顶部小胶囊
  useEffect(() => {
    if (!notice || expanded) return
    const media = window.matchMedia('(min-width: 1024px)')
    const pick = () => setDockSlot(media.matches ? document.getElementById('site-dock-slot') : null)
    pick()
    media.addEventListener('change', pick)
    return () => media.removeEventListener('change', pick)
  }, [notice, expanded])

  // 顶部小胶囊：放在导航按钮下方；导航随页面滚走以后停在离顶部 12px 处
  useLayoutEffect(() => {
    const pill = topPillRef.current
    if (!pill || dockSlot) return
    let frame = 0
    const place = () => {
      frame = 0
      // 页首那颗导航按钮（不是滚动后浮出来的那颗）
      const nav = [...document.querySelectorAll<HTMLElement>('button[aria-haspopup="menu"]')].find(
        (el) => el.offsetParent !== null && !el.closest('.fixed'),
      )
      const below = nav ? nav.getBoundingClientRect().bottom + 10 : 0
      const rowTop = window.matchMedia('(min-width: 640px)').matches ? 16 : 12
      pill.style.top = `${Math.max(rowTop, Math.round(below))}px`
    }
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(place) }
    place()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [notice, expanded, dockSlot])

  // Only the mobile version blocks the background. Restore scroll and focus on close.
  useEffect(() => {
    if (!notice || !mobile || !expanded) return
    const previousFocus = document.activeElement
    const originalOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    return () => {
      document.body.style.overflow = originalOverflow
      if (previousFocus instanceof HTMLElement) previousFocus.focus()
    }
  }, [notice, mobile, expanded])

  if (!notice || pathname === '/updates' || pathname?.startsWith('/updates/')) return null

  if (!expanded) {
    const open = (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className={`ui-press flex items-center gap-2 rounded-l-full pl-3.5 pr-2 text-meta text-ink hover:text-live focus-visible:outline focus-visible:outline-2 focus-visible:outline-live ${dockSlot ? 'h-11' : 'h-11 pl-4'}`}
      >
        <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-live motion-safe:animate-pulse" />
        <SiteText id="site-update-notice-pill" />
      </button>
    )
    const close = (
      <button
        type="button"
        onClick={() => setNotice(null)}
        aria-label={closeLabel}
        className="ui-press flex h-11 w-10 items-center justify-center rounded-r-full text-muted hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-live"
      >
        <span aria-hidden="true">×</span>
      </button>
    )
    // 宽屏：并进音乐胶囊，前面一道和「换一首」同样的分隔线
    if (dockSlot) {
      return createPortal(
        <span data-dock-notice className="flex items-center">
          <span aria-hidden="true" className="h-4 w-px shrink-0 bg-line/80" />
          {open}
          {close}
        </span>,
        dockSlot,
      )
    }
    // 外框与浮动导航胶囊同一套（SiteNav 收起后左上角那颗）：同高、同边框、同底色、同阴影
    return (
      <div ref={topPillRef} style={{ top: 12 }} className="pointer-events-none fixed inset-x-0 z-40">
        <div className="site-header-container px-page flex justify-end">
          <div className="ui-sheet-in pointer-events-auto inline-flex max-w-full items-center rounded-full border border-line/80 bg-base/85 shadow-[0_10px_32px_rgba(0,0,0,0.2)] backdrop-blur-xl">
            {open}
            {close}
          </div>
        </div>
      </div>
    )
  }

  function onCardKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      setNotice(null)
    }
    if (!mobile || event.key !== 'Tab') return
    const nodes = cardRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]')
    if (!nodes?.length) return
    const first = nodes[0]
    const last = nodes[nodes.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/65 p-4 backdrop-blur-[3px] sm:pointer-events-none sm:items-end sm:justify-end sm:bg-transparent sm:p-6 sm:backdrop-blur-none"
      onMouseDown={(event) => { if (mobile && event.target === event.currentTarget) setNotice(null) }}
    >
      <aside
        ref={cardRef}
        role={mobile ? 'dialog' : 'complementary'}
        aria-modal={mobile ? true : undefined}
        aria-labelledby="visitor-update-notice-title"
        onKeyDown={onCardKeyDown}
        className="ui-sheet-in pointer-events-auto flex max-h-[min(84dvh,39rem)] w-full max-w-[28rem] flex-col overflow-hidden rounded-[1.5rem] border border-live/35 bg-base text-ink shadow-[0_28px_100px_rgba(0,0,0,0.6)] sm:max-h-[min(78dvh,37rem)] sm:rounded-2xl sm:bg-base/95 sm:shadow-[0_24px_80px_rgba(0,0,0,0.46)] sm:backdrop-blur-xl"
      >
        <header className="shrink-0 border-b border-line/60 px-5 pb-3 pt-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-meta tracking-wide text-live"><SiteText id="site-update-notice-eyebrow" /></p>
              <h2 id="visitor-update-notice-title" className="mt-1 text-h3 font-semibold"><SiteText id="site-update-notice-title" /></h2>
              <p className="mt-1 text-meta leading-relaxed text-muted"><SiteText id="site-update-notice-lede" /></p>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={() => setNotice(null)}
              aria-label={closeLabel}
              className="ui-press -mr-1 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-h3 text-muted hover:bg-surface hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-live"
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>
        </header>

        <div
          role="region"
          aria-label={regionLabel}
          tabIndex={0}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 [scrollbar-width:thin] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-live"
        >
          <ol className="divide-y divide-line/50">
            {notice.updates.map((update) => (
              <li key={`${update.date}-${update.source ?? update.title}`} className="py-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <time dateTime={update.date} className="mr-1 font-mono text-meta text-faint tnum">
                    {update.date.replaceAll('-', '.')}
                  </time>
                  {(update.tags ?? []).slice(0, 2).map((tag) => <UpdateTag key={tag} label={tag} />)}
                </div>
                <h3 className="mt-2 text-control font-semibold text-ink"><UpdateCopy category="feature" entry={update} field="title" /></h3>
                <p className="mt-1 text-control leading-relaxed text-muted"><UpdateCopy category="feature" entry={update} field="text" /></p>
              </li>
            ))}
          </ol>
        </div>

        <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-line/60 px-5 py-3.5">
          <p className="text-meta text-faint"><SiteText id="site-update-notice-once" /></p>
          <Link
            href="/updates/"
            prefetch={false}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setNotice(null)}
            className="ui-press inline-flex min-h-11 shrink-0 items-center rounded-full border border-live/45 bg-live/10 px-4 text-control font-medium text-live hover:border-live/70 hover:bg-live/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-live"
          >
            <SiteText id="site-update-notice-history" />
          </Link>
        </footer>
      </aside>
    </div>
  )
}
