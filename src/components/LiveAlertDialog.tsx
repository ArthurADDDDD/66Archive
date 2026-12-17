'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { streamerShortName } from '@/config/site'
import { Bell } from './LiveAlertBell'
import { LiveAlertPushSection } from './LiveAlertPushSection'
import { LiveAlertConsent, LiveAlertFormMessages, LiveAlertSentNotice } from './LiveAlertEmailParts'
import { useSiteTexts } from './LiveContentProvider'
import { useLiveAlertEmailSignup } from '@/lib/live-alert-email'
import { readAvailability, type PushAvailability } from '@/lib/live-push'

type Tab = 'email' | 'push'

/**
 * 订阅弹窗本体。只由 LiveAlertHost 经 next/dynamic 在被唤起时加载——
 * 读者不点任何入口，这一份（含推送与邮件表单）就不会下载。
 */
export default function LiveAlertDialog({ onClose, testCode, onTestCode }: { onClose: () => void; testCode: string; onTestCode: (code: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const emailTab = useRef<HTMLButtonElement>(null)
  const pushTab = useRef<HTMLButtonElement>(null)
  const initialPush = useRef(!!testCode)
  const id = useId()
  const t = useSiteTexts()
  const [tab, setTab] = useState<Tab>(() => testCode ? 'push' : 'email')
  // 邮件订阅的提交、校验与错误分类与首页 / 录播室的就地表单共用一份（lib/live-alert-email）。
  const form = useLiveAlertEmailSignup()
  const { email, setEmail, consent, setConsent, availability, submitting, error, submit } = form
  const mailSent = !!form.sentTo
  const checkAvailability = form.checkAvailability
  const [push, setPush] = useState<PushAvailability>({ enabled: false })
  const [pushLoading, setPushLoading] = useState(true)
  const [pushOn, setPushOn] = useState(false)
  // 弹窗只在点击后于浏览器端渲染，可以直接读取显示模式。
  const [standalone] = useState(() => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true)

  useEffect(() => {
    dialog.current?.showModal()
    if (!initialPush.current) dialog.current?.querySelector<HTMLInputElement>('input[type="email"]')?.focus()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 6000)
    // 浏览器通知与邮件订阅相互独立：接口不可用时只是不显示这一块，邮件部分照常。
    readAvailability(controller.signal).then(setPush).catch(() => setPush({ enabled: false })).finally(() => {
      clearTimeout(timeout)
      if (!controller.signal.aborted || dialog.current?.open) setPushLoading(false)
    })
    void checkAvailability()
    return () => {
      controller.abort(); clearTimeout(timeout)
      document.body.style.overflow = overflow
    }
  }, [checkAvailability])

  // 持测试码打开时，等推送接口返回、Tab 真正出现后再把焦点放到「浏览器通知」。
  useEffect(() => {
    if (!initialPush.current || !push.enabled || tab !== 'push') return
    const frame = requestAnimationFrame(() => pushTab.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [push.enabled, tab])

  // 测试阶段只对持有测试码的设备显示浏览器通知（主屏幕 Web App 里可以手动输入测试码）。
  const pushReady = push.enabled && (push.mode === 'public' || !!testCode || standalone) ? push : null
  const showTabs = !!pushReady || pushLoading
  const activeTab: Tab = pushReady ? tab : 'email'
  const emailStatus = mailSent ? '需确认' : ''
  const pushStatus = pushOn ? '已开启' : ''

  function chooseTab(next: Tab) {
    if (next === 'push' && !pushReady) return
    setTab(next)
  }
  function onTabKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const next: Tab = event.key === 'Home' ? 'email' : event.key === 'End' ? 'push' : activeTab === 'email' ? 'push' : 'email'
    if (next === 'push' && !pushReady) return
    setTab(next)
    requestAnimationFrame(() => (next === 'email' ? emailTab : pushTab).current?.focus())
  }

  return <dialog ref={dialog} aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`}
    onCancel={event => { event.preventDefault(); onClose() }}
    onClick={event => { if (event.target === event.currentTarget) {
      const rect = event.currentTarget.getBoundingClientRect()
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose()
    } }}
    className="m-auto max-h-[calc(100dvh-2rem)] w-[min(28rem,calc(100vw-2rem))] overflow-y-auto rounded-[1.75rem] border border-line bg-base p-0 text-ink shadow-[0_30px_100px_rgba(0,0,0,0.5)] backdrop:bg-black/65 backdrop:backdrop-blur-sm">
    <div className="relative p-5 sm:p-7">
      <button type="button" onClick={onClose} aria-label="关闭开播提醒" className="absolute right-2.5 top-2.5 flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-live">
        <span aria-hidden="true" className="text-h3">×</span>
      </button>
      <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-live/25 bg-live/10 text-live"><Bell className="h-5 w-5" /></div>
      <p className="text-meta text-live">下一次开播，不用碰运气。</p>
      <h2 id={`${id}-title`} className="mt-1.5 text-[1.75rem] font-semibold leading-tight sm:text-[2rem]">开播提醒</h2>
      <p id={`${id}-description`} className="mt-2 text-body leading-relaxed text-muted">
        {showTabs ? '选择适合你的提醒方式，两种方式都可以开启。' : `留下邮箱，${streamerShortName}在抖音开播时，我们就给你发一封提醒。只提醒开播，随时可以退订。`}
      </p>

      {showTabs && <div role="tablist" aria-label="开播提醒方式" onKeyDown={onTabKeyDown}
        className="mt-4 grid grid-cols-2 gap-1 rounded-2xl border border-line/80 bg-surface/60 p-1">
        <button ref={emailTab} id={`${id}-email-tab`} type="button" role="tab" aria-selected={activeTab === 'email'} aria-controls={`${id}-email-panel`}
          tabIndex={activeTab === 'email' ? 0 : -1} onClick={() => chooseTab('email')}
          className={`ui-press flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 text-control font-medium transition-colors ${activeTab === 'email' ? 'bg-live/10 text-ink shadow-[inset_0_0_0_1px_rgba(91,200,232,0.42)]' : 'text-muted hover:bg-raised/60 hover:text-ink'}`}>
          <span className="truncate">邮件提醒</span>
          {emailStatus && <span className="shrink-0 text-[0.6875rem] font-normal leading-none text-live">{emailStatus}</span>}
        </button>
        <button ref={pushTab} id={`${id}-push-tab`} type="button" role="tab" aria-selected={activeTab === 'push'} aria-controls={pushReady ? `${id}-push-panel` : undefined}
          tabIndex={activeTab === 'push' ? 0 : -1} onClick={() => chooseTab('push')} disabled={!pushReady}
          className={`ui-press flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 text-control font-medium transition-colors disabled:cursor-wait ${activeTab === 'push' ? 'bg-live/10 text-ink shadow-[inset_0_0_0_1px_rgba(91,200,232,0.42)]' : 'text-muted hover:bg-raised/60 hover:text-ink'}`}>
          <span className="truncate">浏览器通知</span>
          {pushStatus && <span className="shrink-0 text-[0.6875rem] font-normal leading-none text-live">{pushStatus}</span>}
        </button>
      </div>}

      <div role={showTabs ? 'tabpanel' : undefined} id={`${id}-email-panel`} aria-labelledby={showTabs ? `${id}-email-tab` : undefined}
        hidden={activeTab !== 'email'} className="mt-5">
        {mailSent ? <LiveAlertSentNotice email={form.sentTo} onRetry={form.reset}>
          <button type="button" onClick={onClose} className="ui-press mt-4 min-h-11 w-full rounded-full border border-live/45 bg-live/10 px-5 text-control font-medium text-live hover:border-live/80 hover:bg-live/15">我去邮箱完成确认</button>
          {pushReady && <button type="button" onClick={() => chooseTab('push')} className="ui-press mt-2 min-h-11 w-full rounded-full border border-line px-5 text-control text-muted hover:border-live/50 hover:text-ink">改用浏览器通知</button>}
        </LiveAlertSentNotice> : <form onSubmit={submit}>
          <div className="rounded-xl border border-live/35 bg-live/5 p-3.5 text-control leading-relaxed">
            <p className="font-semibold text-ink">订阅需要邮件确认，填写邮箱还不算成功</p>
            <p className="mt-1.5 text-muted">提交后，请打开收到的邮件，进入确认页面并点击「确认订阅」，提醒才会开启。</p>
          </div>
          <label htmlFor={`${id}-email`} className="mt-4 block text-control font-medium">你的邮箱</label>
          <input id={`${id}-email`} name="email" type="email" inputMode="email" autoComplete="email" required maxLength={254}
            pattern="[^\s@]+@[^\s@]+\.[^\s@]+" placeholder="you@example.com" value={email}
            onChange={event => setEmail(event.target.value)} disabled={submitting}
            aria-describedby={`${id}-hint`} className="mt-2 min-h-12 w-full rounded-xl border border-line bg-surface px-4 py-3 text-body text-ink placeholder:text-faint focus:border-live focus:outline-none focus:ring-2 focus:ring-live/20 disabled:opacity-60" />
          <p id={`${id}-hint`} className="mt-2 text-meta leading-relaxed text-faint">将申请发送至该邮箱，之后还需要在邮件打开的网页上确认。</p>
          <LiveAlertConsent checked={consent} disabled={submitting} onChange={setConsent} className="mt-4" />
          <LiveAlertFormMessages availability={availability} error={error} showChecking className="mt-3" />
          <button type="submit" disabled={availability !== 'ready' || submitting || !consent}
            className="ui-press mt-4 min-h-12 w-full rounded-full bg-live px-5 py-3 text-control font-semibold text-on-light transition-opacity disabled:cursor-not-allowed disabled:opacity-40">
            {submitting ? t('site-live-alert-submitting') : availability === 'unavailable' ? '订阅即将开放' : '发送确认邮件（还需确认）'}
          </button>
          <p className="mt-3 text-center text-meta leading-relaxed text-faint">{t('site-live-alert-delay-note')}</p>
        </form>}
      </div>

      {pushReady && <div role="tabpanel" id={`${id}-push-panel`} aria-labelledby={`${id}-push-tab`} hidden={activeTab !== 'push'} className="mt-5">
        <LiveAlertPushSection availability={pushReady} testCode={testCode} onTestCode={onTestCode}
          onSubscribedChange={setPushOn} onUseEmail={() => chooseTab('email')} />
      </div>}
    </div>
  </dialog>
}
