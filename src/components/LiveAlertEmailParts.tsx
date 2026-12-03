'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import Link from 'next/link'
import { SiteText } from './SiteText'
import { useSiteTexts } from './LiveContentProvider'
import type { LiveAlertAvailability, LiveAlertSubmitError } from '@/lib/live-alert-email'

/**
 * 开播提醒 · 邮件订阅表单里弹窗与就地表单共用的几块：同意勾选与隐私说明、提交状态、
 * 提交成功后的提示。口径（自愿勾选、非官方、隐私说明、需要邮件确认）只在这里写一份。
 */

/** 同意勾选（默认不勾、必填）+ 非官方与隐私说明。withNotes 时再附「要去邮箱确认」「可能稍晚」两句。 */
export function LiveAlertConsent({ checked, disabled, onChange, withNotes = false, className = '' }: {
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
  withNotes?: boolean
  className?: string
}) {
  const t = useSiteTexts()
  return (
    <div className={className}>
      <label className="flex cursor-pointer items-start gap-2.5 text-meta leading-relaxed text-muted">
        <input type="checkbox" required checked={checked} disabled={disabled} onChange={event => onChange(event.target.checked)} className="mt-[0.2rem] h-4 w-4 shrink-0 accent-live" />
        <span>{t('site-live-alert-consent')}</span>
      </label>
      <p className="mt-1.5 pl-[1.625rem] text-meta leading-relaxed text-faint">
        {withNotes && <>{t('site-live-alert-confirm-note')}</>}
        <SiteText id="site-live-alert-privacy" vars={{
          link: <Link href="/privacy/" target="_blank" rel="noopener noreferrer" className="text-live underline underline-offset-4"><SiteText id="site-live-alert-privacy-link" /></Link>,
        }} />
        {withNotes && <>{t('site-live-alert-delay-note')}</>}
      </p>
    </div>
  )
}

/** 提交区下方的状态一句：是否开放、提交失败的原因。 */
export function LiveAlertFormMessages({ availability, error, showChecking = false, className = '' }: {
  availability: LiveAlertAvailability
  error: LiveAlertSubmitError
  showChecking?: boolean
  className?: string
}) {
  const t = useSiteTexts()
  const message = error === 'rate' ? t('site-live-alert-error-rate')
    : error === 'invalid' ? t('site-live-alert-error-invalid')
      : error === 'unknown' ? t('site-live-alert-error-unknown')
        : ''
  return (
    <div className={`text-meta leading-relaxed ${className}`} aria-live="polite" aria-atomic="true">
      {showChecking && availability === 'loading' && <p className="text-faint">{t('site-live-alert-checking')}</p>}
      {availability === 'unavailable' && <p className="rounded-xl border border-line bg-surface/60 p-3 text-muted">{t('site-live-alert-unavailable')}</p>}
      {message && <p role="alert" className="mt-2 text-today">{message}</p>}
    </div>
  )
}

/**
 * 提交成功之后，换掉输入框的那一块提示。一直留着，不会自动消失：
 * 接口只说明「申请被接下了」，真正生效要读者去邮箱点确认，这件事必须一直摆在眼前。
 */
export function LiveAlertSentNotice({ email, onRetry, className = '', children }: {
  email: string
  onRetry?: () => void
  className?: string
  children?: ReactNode
}) {
  const t = useSiteTexts()
  const root = useRef<HTMLDivElement>(null)
  // 输入框随提交消失，焦点挪到提示上，键盘与读屏用户不会被丢回页面顶部。
  useEffect(() => { root.current?.focus({ preventScroll: true }) }, [])
  return (
    <div ref={root} tabIndex={-1} role="status" aria-live="polite" className={`rounded-2xl border border-live/40 bg-live/[0.06] p-4 text-left outline-none ${className}`}>
      <p className="flex items-start gap-2 text-control font-semibold leading-snug text-ink">
        <span aria-hidden className="mt-[0.45rem] h-1.5 w-1.5 shrink-0 rounded-full bg-live" />
        <span>{t('site-live-alert-sent-title')}</span>
      </p>
      <p className="mt-2 pl-3.5 text-meta leading-relaxed text-muted">
        <SiteText id="site-live-alert-sent-body" vars={{ email: <span className="break-all font-medium text-ink">{email}</span> }} />
      </p>
      <p className="mt-1.5 pl-3.5 text-meta leading-relaxed text-muted">{t('site-live-alert-sent-spam')}</p>
      {onRetry && (
        <p className="mt-2 pl-3.5">
          <button type="button" onClick={onRetry} className="ui-press tap-area relative rounded-sm text-meta text-live underline underline-offset-4 hover:opacity-80">
            {t('site-live-alert-sent-retry')}
          </button>
        </p>
      )}
      {children}
    </div>
  )
}
