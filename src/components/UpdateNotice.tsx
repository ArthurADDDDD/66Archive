'use client'

import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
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
 * 先是左下角那台录音机说一句「网站有新变化」（气泡用 portal 放进 BgmPlayer 的 #site-dock-slot，
 * 跟着它一起避让页脚、一起在往下滑时收起）；点开才是整张清单（手机居中，宽屏在右下角、不挡操作）。
 * 首屏不说话：首页第一屏是给人玩的，等读者往下看了再出现；真的出现过才算提醒过。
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
  const [speaking, setSpeaking] = useState(false)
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
    }, liveEditing ? 0 : 1200)
    return () => window.clearTimeout(timer)
  }, [pathname, liveEditing])

  // 离开首屏一半以后才开口；页面很短时按能滑的一半算。
  useEffect(() => {
    if (!notice || expanded) return
    const check = () => {
      const room = document.documentElement.scrollHeight - window.innerHeight
      setDockSlot(document.getElementById('site-dock-slot'))
      setSpeaking(window.scrollY >= Math.min(room, window.innerHeight) * 0.5)
    }
    check()
    window.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    return () => {
      window.removeEventListener('scroll', check)
      window.removeEventListener('resize', check)
    }
  }, [notice, expanded])

  // 看得见了才算提醒过；后台预览不算。
  useEffect(() => {
    if (!notice || liveEditing || !(speaking || expanded)) return
    try {
      window.localStorage.setItem(UPDATE_NOTICE_STORAGE_KEY, notice.version)
    } catch {
      // No personal data or server-side tracking is involved.
    }
  }, [notice, speaking, expanded, liveEditing])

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
    if (!speaking) return null
    const bubble = (
      <span data-dock-notice className="dock-say">
        <button type="button" onClick={() => setExpanded(true)} className="dock-say__open">
          <SiteText id="site-update-notice-pill" />
        </button>
        <button type="button" onClick={() => setNotice(null)} aria-label={closeLabel} className="dock-say__close">
          <PixelCross />
        </button>
      </span>
    )
    return dockSlot ? createPortal(bubble, dockSlot) : <div className="sound-dock sound-dock--bare">{bubble}</div>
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
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/65 p-4 sm:pointer-events-none sm:items-end sm:justify-end sm:bg-transparent sm:p-6 sm:"
      onMouseDown={(event) => { if (mobile && event.target === event.currentTarget) setNotice(null) }}
    >
      <aside
        ref={cardRef}
        role={mobile ? 'dialog' : 'complementary'}
        aria-modal={mobile ? true : undefined}
        aria-labelledby="visitor-update-notice-title"
        onKeyDown={onCardKeyDown}
className="ui-sheet-in px-window pointer-events-auto flex max-h-[min(84dvh,39rem)] w-full max-w-[28rem] flex-col sm:max-h-[min(78dvh,37rem)]"
      >
        <header className="shrink-0 bg-raised px-5 pb-4 pt-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="visitor-update-notice-title" className="font-sign text-h3 text-ink"><SiteText id="site-update-notice-title" /></h2>
              <p className="mt-1 text-meta leading-relaxed text-muted"><SiteText id="site-update-notice-lede" /></p>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={() => setNotice(null)}
              aria-label={closeLabel}
              className="ui-press -mr-2 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center text-muted hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-live"
            >
              <PixelCross />
            </button>
          </div>
        </header>

        <div
          role="region"
          aria-label={regionLabel}
          tabIndex={0}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 [scrollbar-width:thin] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-live"
        >
          <ol className="py-2">
            {notice.updates.map((update) => (
              <li key={`${update.date}-${update.source ?? update.title}`} className="py-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <time dateTime={update.date} className="mr-1 font-sign text-[1.125rem] leading-none text-lamp tnum">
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

        <footer className="flex shrink-0 items-center justify-between gap-3 bg-raised px-5 pb-5 pt-4">
          <p className="text-meta text-faint"><SiteText id="site-update-notice-once" /></p>
          <Link
            href="/updates/"
            prefetch={false}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setNotice(null)}
            className="px-btn shrink-0"
          >
            <SiteText id="site-update-notice-history" />
          </Link>
        </footer>
      </aside>
    </div>
  )
}

function PixelCross() {
  return (
    <svg viewBox="0 0 5 5" width="15" height="15" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M0 0h1v1h1v1h1v-1h1v-1h1v1h-1v1h-1v1h1v1h1v1h-1v-1h-1v-1h-1v1h-1v1h-1v-1h1v-1h1v-1h-1v-1h-1z" />
    </svg>
  )
}
