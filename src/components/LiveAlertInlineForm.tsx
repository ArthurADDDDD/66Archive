'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { useSiteTexts } from './LiveContentProvider'
import { LiveAlertConsent, LiveAlertFormMessages, LiveAlertSentNotice } from './LiveAlertEmailParts'
import { useLiveAlertEmailSignup } from '@/lib/live-alert-email'
import { trackSiteEvent } from '@/lib/site-analytics'

/** 就地订阅只在这两处：首页首屏、录播室顶部。埋点 target 与后台白名单逐字对应。 */
export type LiveAlertInlineTarget = 'live-alert-home' | 'live-alert-archive'

/**
 * 就地填写的开播提醒：一行邮箱 + 「提醒我」，下面是同意勾选与隐私说明。
 * 提交逻辑与弹窗共用 useLiveAlertEmailSignup；浏览器通知不放在这里（只在弹窗里）。
 * 成功提交后整块换成持续显示的「还差一步」提示。埋点只在提交成功时记一次，不带任何输入内容。
 */
export function LiveAlertInlineForm({ target, lead, keep, autoFocus = false, collapsible = false, className = '' }: {
  target: LiveAlertInlineTarget
  /** 首页首屏用：同意勾选与说明先收起，读者点进输入框或开始填写后再展开。 */
  collapsible?: boolean
  lead?: string
  keep?: string
  autoFocus?: boolean
  className?: string
}) {
  const t = useSiteTexts()
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [engaged, setEngaged] = useState(!collapsible)
  const form = useLiveAlertEmailSignup({ keep, onSent: () => trackSiteEvent('nav.click', target) })
  // 只在读者点开（录播室「下次开播提醒我」）之后挂载时才聚焦；首页首屏不抢焦点。
  useEffect(() => { if (autoFocus) input.current?.focus() }, [autoFocus])

  if (form.sentTo) {
    return (
      <LiveAlertSentNotice
        email={form.sentTo}
        className={className}
        onRetry={() => {
          form.reset()
          requestAnimationFrame(() => input.current?.focus())
        }}
      />
    )
  }

  return (
    <form onSubmit={form.submit} className={className} aria-labelledby={lead ? `${id}-lead` : undefined}>
      {lead && <p id={`${id}-lead`} className="text-control text-muted">{lead}</p>}
      <div className={`flex flex-col gap-2 sm:flex-row ${lead ? 'mt-2.5' : ''}`}>
        <label htmlFor={`${id}-email`} className="sr-only">{t('site-live-alert-email-label')}</label>
        <input
          ref={input}
          id={`${id}-email`}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          maxLength={254}
          pattern="[^\s@]+@[^\s@]+\.[^\s@]+"
          placeholder={t('site-live-alert-email-placeholder')}
          value={form.email}
          onFocus={() => { setEngaged(true); void form.checkAvailability() }}
          onChange={event => { setEngaged(true); form.setEmail(event.target.value) }}
          disabled={form.submitting}
          className="min-h-11 w-full min-w-0 flex-1 rounded-full border border-line bg-surface/70 px-4 text-control text-ink placeholder:text-faint focus:border-live focus:outline-none focus:ring-2 focus:ring-live/20 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={form.submitting}
          className="ui-press min-h-11 shrink-0 rounded-full border border-live/45 bg-live/10 px-5 text-control font-medium text-live transition-colors hover:border-live/80 hover:bg-live/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-live disabled:cursor-wait disabled:opacity-60"
        >
          {form.submitting ? t('site-live-alert-submitting') : t('site-live-alert-submit')}
        </button>
      </div>
      {engaged && <LiveAlertConsent checked={form.consent} disabled={form.submitting} onChange={form.setConsent} withNotes className={`mt-3 ${collapsible ? 'ui-reveal' : ''}`} />}
      <LiveAlertFormMessages availability={form.availability} error={form.error} className="mt-1" />
    </form>
  )
}
