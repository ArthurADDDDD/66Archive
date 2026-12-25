'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Bell } from './LiveAlertBell'
import { useSiteTexts } from './LiveContentProvider'
import dynamic from 'next/dynamic'

/** 表单只在读者点开「下次开播提醒我」之后才需要，按需加载，不进录播室首屏的包。 */
const LiveAlertInlineForm = dynamic(() => import('./LiveAlertInlineForm').then((mod) => mod.LiveAlertInlineForm), { ssr: false })
const preloadForm = () => { void import('./LiveAlertInlineForm') }
import { daysSinceLastLive, useLatestLiveStatus } from '@/lib/live-status-latest'

/**
 * 录播室的加载外壳和接管后的 Timeline 是两棵树，这一行会随之重新挂载；
 * 「已经展开」记在模块里，换树时不收起。
 */
let openedOnce = false

/**
 * 录播室标题下的一行：「上次开播是 X 天前 · 下次开播提醒我」。
 *
 * 「上次开播」读全站直播状态灯已经拉到的那份快照（不另发请求）；正在直播、观测过期、
 * 或者干脆没拿到时只显示「下次开播提醒我」，不显示可能错的天数。
 * 行高固定（min-h-11），首屏不会因为数据晚到而上下跳；表单只在读者点开之后才出现。
 */
export function ArchiveLiveAlert() {
  const t = useSiteTexts()
  const id = useId()
  const status = useLatestLiveStatus()
  const days = daysSinceLastLive(status)
  const [open, setOpen] = useState(openedOnce)
  const [justOpened, setJustOpened] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)

  const close = () => {
    openedOnce = false
    setOpen(false)
    setJustOpened(false)
  }

  // 表单浮在标题下面，不推开下面的内容：点外面收起；按 Esc 收起并把焦点还给按钮。
  useEffect(() => {
    if (!open) return
    // 「接着上次」浮在屏幕底下，会盖住这张表：填的时候让它先收起来（见 .resume-strip）
    document.documentElement.dataset.asking = ''
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) close()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      close()
      toggle.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      delete document.documentElement.dataset.asking
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={root} className="relative mt-3">
      <p className="flex min-h-11 flex-wrap items-center gap-x-2 text-meta text-muted">
        {days !== null && (
          <>
            <span className="tnum">{days >= 1 ? t('archive-live-alert-last', { days }) : t('archive-live-alert-last-recent')}</span>
            <span aria-hidden className="text-faint/60">·</span>
          </>
        )}
        <button
          ref={toggle}
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-form`}
          onPointerEnter={preloadForm}
          onFocus={preloadForm}
          onClick={() => {
            const next = !open
            openedOnce = next
            setOpen(next)
            setJustOpened(next)
          }}
          className="ui-press tap-area relative inline-flex items-center gap-1.5 rounded-sm text-live transition-opacity hover:opacity-80"
        >
          <Bell className="h-3.5 w-3.5" />
          {t('archive-live-alert-toggle')}
        </button>
      </p>
      <div id={`${id}-form`} hidden={!open} className="absolute left-0 top-full z-20 w-full max-w-[28rem] border border-line bg-base p-3 text-left shadow-hard">
        {open && (
          <>
            <div className="flex justify-end">
              <button
                type="button"
                aria-label="关闭开播提醒"
                onClick={() => { close(); toggle.current?.focus() }}
                className="ui-press tap-area relative rounded-sm px-1 text-meta text-muted hover:text-ink"
              >
                关闭
              </button>
            </div>
            <LiveAlertInlineForm target="live-alert-archive" keep="archive" autoFocus={justOpened} className="mt-2" />
          </>
        )}
      </div>
    </div>
  )
}
