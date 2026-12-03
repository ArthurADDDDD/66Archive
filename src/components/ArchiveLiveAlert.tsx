'use client'

import { useId, useState } from 'react'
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

  return (
    <div className="mt-3">
      <p className="flex min-h-11 flex-wrap items-center gap-x-2 text-meta text-muted">
        {days !== null && (
          <>
            <span className="tnum">{days >= 1 ? t('archive-live-alert-last', { days }) : t('archive-live-alert-last-recent')}</span>
            <span aria-hidden className="text-faint/60">·</span>
          </>
        )}
        <button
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
      <div id={`${id}-form`} hidden={!open} className="max-w-[28rem]">
        {open && <LiveAlertInlineForm target="live-alert-archive" keep="archive" autoFocus={justOpened} className="mt-1 pb-1" />}
      </div>
    </div>
  )
}
