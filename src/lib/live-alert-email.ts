'use client'

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'

/**
 * 开播提醒 · 邮件订阅的提交逻辑。弹窗（LiveAlertDialog）和首页 / 录播室的就地表单共用这一份：
 * 接口地址、开放与否的检查、超时、错误分类、「只有 confirmation_required 才算提交成功」都只写在这里。
 *
 * 这个 hook 不碰任何文字：错误只给出分类，由组件按 SITE_COPY.texts 取句子。
 */
const CONTENT_ORIGIN = (process.env.NEXT_PUBLIC_CONTENT_ORIGIN ?? '').replace(/\/$/, '')
const SUBSCRIPTION_URL = `${CONTENT_ORIGIN}/api/live-alerts/subscriptions`
const AVAILABILITY_TIMEOUT_MS = 6_000
const SUBMIT_TIMEOUT_MS = 10_000

export type LiveAlertAvailability = 'unknown' | 'loading' | 'ready' | 'unavailable'
/** rate：429；invalid：400；unknown：其余失败——提交可能已经到了，只是拿不到结论。 */
export type LiveAlertSubmitError = '' | 'rate' | 'invalid' | 'unknown'

/** 「订阅是否开放」整页只问一次：开放了就记住，不开放的下次再问。 */
let openConfirmed = false

/**
 * 录播室的加载外壳会被完整的 Timeline 整块替换（两棵不同的树），就地表单会随之重新挂载。
 * 用 keep 指定一个键，把填到一半的内容和「已提交」的状态留到新挂载的那一份里。
 */
type Kept = { email: string; consent: boolean; sentTo: string }
const kept = new Map<string, Kept>()

async function readAvailability(signal: AbortSignal): Promise<boolean> {
  const response = await fetch(SUBSCRIPTION_URL, { signal, cache: 'no-store', credentials: 'omit' })
  if (!response.ok) return false
  const result: unknown = await response.json()
  return !!result && typeof result === 'object' && 'enabled' in result && result.enabled === true
}

export function useLiveAlertEmailSignup({ keep, onSent }: { keep?: string; onSent?: () => void } = {}) {
  const initial = keep ? kept.get(keep) : undefined
  const [email, setEmailState] = useState(initial?.email ?? '')
  const [consent, setConsent] = useState(initial?.consent ?? false)
  const [sentTo, setSentTo] = useState(initial?.sentTo ?? '')
  const [availability, setAvailability] = useState<LiveAlertAvailability>(openConfirmed ? 'ready' : 'unknown')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<LiveAlertSubmitError>('')
  const busy = useRef(false)
  const alive = useRef(true)
  const controllers = useRef(new Set<AbortController>())
  const checking = useRef<Promise<boolean> | null>(null)
  const sentCallback = useRef(onSent)
  useEffect(() => { sentCallback.current = onSent })

  useEffect(() => {
    alive.current = true
    const pending = controllers.current
    return () => {
      alive.current = false
      for (const controller of pending) controller.abort()
      pending.clear()
    }
  }, [])

  useEffect(() => {
    if (keep) kept.set(keep, { email, consent, sentTo })
  }, [keep, email, consent, sentTo])

  /** 问一次「订阅是否开放」。同一时刻只发一个请求；接口不通按「暂未开放」处理。 */
  const checkAvailability = useCallback((): Promise<boolean> => {
    if (openConfirmed) {
      setAvailability('ready')
      return Promise.resolve(true)
    }
    if (checking.current) return checking.current
    const controller = new AbortController()
    controllers.current.add(controller)
    const timeout = setTimeout(() => controller.abort(), AVAILABILITY_TIMEOUT_MS)
    setAvailability('loading')
    checking.current = readAvailability(controller.signal)
      .catch(() => false)
      .then((open) => {
        if (open) openConfirmed = true
        if (alive.current) setAvailability(open ? 'ready' : 'unavailable')
        return open
      })
      .finally(() => {
        clearTimeout(timeout)
        controllers.current.delete(controller)
        checking.current = null
      })
    return checking.current
  }, [])

  const setEmail = useCallback((value: string) => {
    setEmailState(value)
    setError('')
  }, [])

  const submit = useCallback(async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy.current || !consent) return
    busy.current = true
    setSubmitting(true)
    setError('')
    try {
      if (!(await checkAvailability()) || !alive.current) return
      const controller = new AbortController()
      controllers.current.add(controller)
      const timeout = setTimeout(() => controller.abort(), SUBMIT_TIMEOUT_MS)
      const address = email.trim()
      try {
        const response = await fetch(SUBSCRIPTION_URL, {
          method: 'POST', signal: controller.signal, credentials: 'omit',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: address, consent: true }),
        })
        if (response.status === 429) { setError('rate'); return }
        if (response.status === 400) { setError('invalid'); return }
        if (!response.ok) throw new Error('unavailable')
        const result: unknown = await response.json()
        // 接口对新地址、待确认、已订阅的地址回同一个结果：它只说明申请被接下了，不说明信已送达。
        if (!result || typeof result !== 'object' || !('status' in result) || result.status !== 'confirmation_required') throw new Error('invalid_response')
        if (!alive.current) return
        setSentTo(address)
        sentCallback.current?.()
      } catch {
        if (alive.current) setError('unknown')
      } finally {
        clearTimeout(timeout)
        controllers.current.delete(controller)
      }
    } finally {
      busy.current = false
      if (alive.current) setSubmitting(false)
    }
  }, [checkAvailability, consent, email])

  /** 「换个邮箱」：回到空表单。同意是对某个邮箱给的，换了邮箱要重新勾。 */
  const reset = useCallback(() => {
    setSentTo('')
    setEmailState('')
    setConsent(false)
    setError('')
  }, [])

  return { email, setEmail, consent, setConsent, availability, checkAvailability, submitting, sentTo, error, submit, reset }
}
