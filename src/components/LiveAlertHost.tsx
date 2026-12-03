'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import dynamic from 'next/dynamic'
import { onLiveAlertOpen } from '@/lib/live-alert-open'

/**
 * 弹窗本体按需加载：只有被唤起之后才会下载这一块（邮件表单 + 浏览器通知），
 * 不点任何入口的读者一个字节都不会为它付出。ssr:false——弹窗只在点击后于浏览器端出现。
 */
const LiveAlertDialog = dynamic(() => import('./LiveAlertDialog'), { ssr: false })

type Session = { returnFocus: HTMLElement | null }

/**
 * 全站唯一的订阅弹窗挂载点（放在 layout 上）。平时只是一个事件监听，不渲染任何节点。
 * 入口（首页按钮、页脚链接、直播状态面板）通过 openLiveAlertSignup() 唤起它。
 */
export function LiveAlertHost() {
  const [session, setSession] = useState<Session | null>(null)
  const [testCode, setTestCode] = useState('')

  useEffect(() => onLiveAlertOpen(request => {
    const active = document.activeElement
    setTestCode(request.testCode ?? '')
    setSession({
      returnFocus: request.returnFocus ?? (active instanceof HTMLElement && active !== document.body ? active : null),
    })
  }), [])

  // 后台生成的一次性测试链接（#push-test=XXXX）：读出后立刻从地址栏移除，并打开弹窗。
  useEffect(() => {
    const code = /(?:^#|&)push-test=([A-Za-z0-9]{10})(?:&|$)/.exec(location.hash)?.[1]
    if (!code) return
    history.replaceState(null, '', location.pathname + location.search)
    const timer = setTimeout(() => {
      const upper = code.toUpperCase()
      setTestCode(upper)
      setSession({ returnFocus: null })
    })
    return () => clearTimeout(timer)
  }, [])

  if (!session) return null
  function close() {
    const back = session?.returnFocus
    setSession(null)
    requestAnimationFrame(() => { if (back?.isConnected) back.focus() })
  }
  return createPortal(<LiveAlertDialog onClose={close} testCode={testCode} onTestCode={setTestCode} />, document.body)
}
