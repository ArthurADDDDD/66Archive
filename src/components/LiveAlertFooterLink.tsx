'use client'

import { SiteText } from './SiteText'
import { openLiveAlertSignup } from '@/lib/live-alert-open'

/** 页脚里低调的「开播时提醒我」：与旁边的页脚链接同级，点了打开全站同一个订阅弹窗。 */
export function LiveAlertFooterLink() {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={event => openLiveAlertSignup({ returnFocus: event.currentTarget })}
      data-analytics-event="nav.click"
      data-analytics-target="live-alert-footer"
      className="ui-press flex min-h-11 items-center rounded-sm text-control text-muted transition-colors hover:text-ink"
    >
      <SiteText id="site-footer-live-alert" />
    </button>
  )
}
