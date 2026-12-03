'use client'

import { Bell } from './LiveAlertBell'
import { openLiveAlertSignup } from '@/lib/live-alert-open'

/** 首页首屏的「开播提醒」按钮。弹窗不在这里：它由全站唯一的 LiveAlertHost 挂载。 */
export function LiveAlertSignup() {
  return (
    <button type="button" onClick={event => openLiveAlertSignup({ returnFocus: event.currentTarget })} aria-haspopup="dialog"
      className="ui-press inline-flex items-center gap-2 rounded-full border border-live/35 bg-live/5 px-5 py-3 text-control font-medium text-live transition-colors hover:border-live/70 hover:bg-live/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-live">
      <Bell className="h-4 w-4" />开播提醒
    </button>
  )
}
