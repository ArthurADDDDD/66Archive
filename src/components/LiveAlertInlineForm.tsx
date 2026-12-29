'use client'

import { useEffect, useRef } from 'react'
import { useSiteTexts } from './LiveContentProvider'
import { LiveAlertConsent, LiveAlertFormMessages, LiveAlertSentNotice } from './LiveAlertEmailParts'
import { useLiveAlertEmailSignup } from '@/lib/live-alert-email'
import { trackSiteEvent } from '@/lib/site-analytics'

/** 就地订阅只在这两处：首页首屏、录播室顶部。埋点 target 与后台白名单逐字对应。 */
export type LiveAlertInlineTarget = 'live-alert-home' | 'live-alert-archive'

/**
 * 就地填写的开播提醒：一行邮箱 + 「提醒我」，下面是很小的一行同意勾选，条款点开才看。
 * 提交逻辑与弹窗共用 useLiveAlertEmailSignup；浏览器通知不放在这里（只在弹窗里）。
 * 成功提交后整块换成持续显示的「还差一步」提示。埋点只在提交成功时记一次，不带任何输入内容。
 */
export function LiveAlertInlineForm({ target, lead, keep, autoFocus = false, overlay = false, className = '' }: {
  target: LiveAlertInlineTarget
  /** 首页首屏用：宽屏上状态提示和成功提示浮在画面上，不把天空撑高。 */
  overlay?: boolean
  lead?: string
  keep?: string
  autoFocus?: boolean
  className?: string
}) {
  const t = useSiteTexts()
  // 每个 target 全站只出现一处，直接拿来当 id。不用 useId：这张表单经 next/dynamic 单独成块，
  // 服务端与浏览器算出来的 useId 不一样，每次进首页都会报一次水合不一致。
  const id = target
  const input = useRef<HTMLInputElement>(null)
  const form = useLiveAlertEmailSignup({ keep, onSent: () => trackSiteEvent('nav.click', target) })
  // 只在读者点开（录播室「下次开播提醒我」）之后挂载时才聚焦；首页首屏不抢焦点。
  useEffect(() => { if (autoFocus) input.current?.focus() }, [autoFocus])

  const retry = () => {
    form.reset()
    requestAnimationFrame(() => input.current?.focus())
  }

  if (form.sentTo) {
    if (!overlay) return <LiveAlertSentNotice email={form.sentTo} className={className} onRetry={retry} />
    // 宽屏上提示盖在路上面，原地只留表单收起时那么高，页面不往下挪。
    return (
      <div className={`relative ${className}`}>
        <div aria-hidden className="invisible hidden lg:block">
          {lead && <p className="text-control">{lead}</p>}
          <div className={`h-[4.5rem] ${lead ? 'mt-2.5' : ''}`} />
        </div>
        <div className="lg:absolute lg:inset-x-0 lg:top-0 lg:z-30 lg:rounded-2xl lg:bg-base lg:shadow-hard">
          <LiveAlertSentNotice email={form.sentTo} onRetry={retry}>
            <p className="mt-1 hidden text-right lg:block">
              <button type="button" onClick={form.reset} className="ui-press tap-area relative rounded-sm text-meta text-muted underline underline-offset-4 hover:text-ink">
                关闭
              </button>
            </p>
          </LiveAlertSentNotice>
        </div>
      </div>
    )
  }

  return (
    <form
      onSubmit={form.submit}
      className={`relative ${className}`}
      aria-labelledby={lead ? `${id}-lead` : undefined}
    >
      {lead && <p id={`${id}-lead`} className="text-control text-muted">{lead}</p>}
      <div className={`flex gap-3 ${lead ? 'mt-2.5' : ''}`}>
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
          onFocus={() => { void form.checkAvailability() }}
          onChange={event => form.setEmail(event.target.value)}
          disabled={form.submitting}
          className="min-h-11 w-full min-w-0 flex-1 border border-line bg-surface px-4 text-control text-ink placeholder:text-faint focus:border-ink focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={form.submitting}
          className="px-btn px-btn--quiet shrink-0 disabled:cursor-wait disabled:opacity-60"
        >
          {form.submitting ? t('site-live-alert-submitting') : t('site-live-alert-submit')}
        </button>
      </div>
      <LiveAlertConsent checked={form.consent} disabled={form.submitting} onChange={form.setConsent} className="mt-1.5" />
      <LiveAlertFormMessages availability={form.availability} error={form.error} className={overlay ? 'mt-1 lg:absolute lg:inset-x-0 lg:top-full lg:z-30 lg:bg-surface' : 'mt-1'} />
    </form>
  )
}
