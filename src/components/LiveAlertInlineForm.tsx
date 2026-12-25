'use client'

import { useEffect, useRef, useState } from 'react'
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
  // 每个 target 全站只出现一处，直接拿来当 id。不用 useId：这张表单经 next/dynamic 单独成块，
  // 服务端与浏览器算出来的 useId 不一样，每次进首页都会报一次水合不一致。
  const id = target
  const input = useRef<HTMLInputElement>(null)
  const [engaged, setEngaged] = useState(!collapsible)
  const formElement = useRef<HTMLFormElement>(null)
  const form = useLiveAlertEmailSignup({ keep, onSent: () => trackSiteEvent('nav.click', target) })
  // 只在读者点开（录播室「下次开播提醒我」）之后挂载时才聚焦；首页首屏不抢焦点。
  useEffect(() => { if (autoFocus) input.current?.focus() }, [autoFocus])

  // 宽屏首页：说明是浮在路上面的一层，点外面或按 Esc 收起。手机上订阅在游戏下面，照旧原位展开。
  const floating = collapsible && engaged && !form.sentTo
  useEffect(() => {
    if (!floating) return
    const wide = () => window.matchMedia('(min-width: 1024px)').matches
    const onPointerDown = (event: PointerEvent) => {
      if (wide() && !formElement.current?.contains(event.target as Node)) setEngaged(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && wide()) setEngaged(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [floating])

  const retry = () => {
    form.reset()
    requestAnimationFrame(() => input.current?.focus())
  }

  if (form.sentTo) {
    if (!collapsible) return <LiveAlertSentNotice email={form.sentTo} className={className} onRetry={retry} />
    // 宽屏上提示盖在路上面，原地只留表单收起时那么高，页面不往下挪。
    return (
      <div className={`relative ${className}`}>
        <div aria-hidden className="invisible hidden lg:block">
          {lead && <p className="text-control">{lead}</p>}
          <div className={`h-11 ${lead ? 'mt-2.5' : ''}`} />
        </div>
        <div className="lg:absolute lg:inset-x-0 lg:top-0 lg:z-30 lg:rounded-2xl lg:bg-base lg:shadow-hard">
          <LiveAlertSentNotice email={form.sentTo} onRetry={retry}>
            <p className="mt-1 hidden text-right lg:block">
              <button type="button" onClick={() => { form.reset(); setEngaged(false) }} className="ui-press tap-area relative rounded-sm text-meta text-muted underline underline-offset-4 hover:text-ink">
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
      ref={formElement}
      onSubmit={event => {
        setEngaged(true)
        // 说明收起时勾选框不在页面上，浏览器拦不住：先展开，再让它指出没勾的那一项。
        if (!form.consent) {
          event.preventDefault()
          requestAnimationFrame(() => formElement.current?.reportValidity())
          return
        }
        void form.submit(event)
      }}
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
          onFocus={() => { setEngaged(true); void form.checkAvailability() }}
          onClick={() => setEngaged(true)}
          onChange={event => { setEngaged(true); form.setEmail(event.target.value) }}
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
      {/* 读屏的播报区要一直在页面上：收起时这个盒子不卸载，宽屏上只从画面里藏掉，免得提示把页面撑高 */}
      <div className={floating ? 'lg:absolute lg:inset-x-0 lg:top-full lg:z-30 lg:mt-2 lg:border lg:border-line lg:bg-surface lg:p-3 lg:shadow-hard' : collapsible && !engaged ? 'lg:sr-only' : ''}>
        {engaged && <LiveAlertConsent checked={form.consent} disabled={form.submitting} onChange={form.setConsent} withNotes className={`mt-3 ${collapsible ? 'ui-reveal lg:mt-0' : ''}`} />}
        <LiveAlertFormMessages availability={form.availability} error={form.error} className="mt-1" />
      </div>
    </form>
  )
}
