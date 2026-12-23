'use client'

import { useEffect, useRef, useState } from 'react'
import { entryShareUrl } from '@/lib/share-moment'
import { useSiteTexts } from './LiveContentProvider'

/**
 * 「复制这一刻的链接」。一枚小图标：
 * 鼠标设备上平时不出现，指针移到所在行（行需带 `group/row`）或键盘聚焦时才显出；
 * 触屏没有悬停，就以淡色常驻。点一下复制 `/e/<id>/#<锚点>`，图标换成对勾 1.5 秒。
 * 剪贴板不可用时退到 prompt，让人手动复制。
 */
export function ShareMomentButton({
  entryId,
  anchor,
  kind,
}: {
  entryId: string
  anchor: string
  kind: 'segment' | 'source'
}) {
  const t = useSiteTexts()
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  const label = kind === 'source' ? t('entry-share-source') : t('entry-share-segment')

  async function copy() {
    const url = entryShareUrl(window.location.origin, entryId, anchor)
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      window.prompt(t('entry-share-prompt'), url)
      return
    }
    setCopied(true)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 1500)
  }

  return (
    <>
      <button
        type="button"
        onClick={copy}
        aria-label={label}
        title={label}
        data-share-anchor={anchor}
        className={`ui-press tap-area relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-control transition-[opacity,color] focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/row:opacity-100 [@media(hover:hover)]:group-focus-within/row:opacity-100 ${
          copied ? 'text-live [@media(hover:hover)]:opacity-100' : 'text-faint/70 hover:text-live'
        }`}
      >
        {copied ? (
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="stroke-current">
            <path d="M5 12.5l4.5 4.5L19 7.5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="stroke-current">
            <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" strokeWidth="2" strokeLinecap="round" />
            <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" strokeWidth="2" strokeLinecap="round" />
          </svg>
        )}
      </button>
      <span role="status" className="sr-only">{copied ? t('entry-share-copied') : ''}</span>
    </>
  )
}
