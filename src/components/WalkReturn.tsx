'use client'

import { useCallback, useEffect, useState } from 'react'
import { forgetEggs, foundEggs } from '@/lib/egg-book'
import { forgetWalk, justPicked, loadWalkProgress, reachedChapter } from '@/lib/walk-progress'
import { START } from '@/lib/walk-road'
import { useSiteTexts } from './LiveContentProvider'
import { ChapterSwitch } from './WalkChapters'

/** 打开页面以后只问一次：去翻一场录像再回来的不再问，刷新、改天再来的问 */
let asked = false

/** 这台浏览器上有没有走过；第一次来的人什么都看不到。一走起来、点一下路，就收起来 */
export function useReturning(): boolean {
  const [returning, setReturning] = useState(false)
  useEffect(() => {
    if (asked) return
    asked = true
    const kept = loadWalkProgress()
    // 刚在「选章节」里挑过的、刷新前人在时光机或夜空里的，都不用再问从哪儿开始
    if (justPicked() || kept?.trip !== undefined) return
    if (foundEggs().length > 0 || (kept && (kept.done || kept.x > START + 1 || kept.found.length > 0))) queueMicrotask(() => setReturning(true))
  }, [])
  const stay = useCallback(() => setReturning(false), [])
  useEffect(() => {
    if (!returning) return
    const key = (event: KeyboardEvent) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', ' '].includes(event.key) || document.querySelector('dialog[open], .walk-chapters')) return
      if (event.target instanceof Element && event.target.closest('.walk-return')) return
      stay()
    }
    const press = (event: PointerEvent) => {
      const at = event.target
      if (at instanceof Element && at.closest('.home-play') && !at.closest('.walk-return, .walk-chapters, dialog')) stay()
    }
    window.addEventListener('keydown', key)
    window.addEventListener('pointerdown', press)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('pointerdown', press)
    }
  }, [returning, stay])
  return returning
}

/** 来过的人：对话框里正文的位置先放这两颗按钮。没有「继续」，直接走就是继续 */
export function WalkReturn({ className = '' }: { className?: string }) {
  const t = useSiteTexts()
  const [sure, setSure] = useState(false)
  /** 只走过第一章的没得选 */
  const [chapters] = useState(() => reachedChapter() > 1)
  const restart = () => {
    forgetWalk()
    forgetEggs()
    window.location.reload()
  }
  return (
    <div className={`walk-return ${className}`} role="group" aria-label={t('home-walk-return')}>
      {sure ? (
        <>
          <span>{t('home-walk-restart-ask')}</span>
          <button key="yes" type="button" className="px-btn" onClick={restart}>{t('home-walk-restart-yes')}</button>
          <button key="no" type="button" className="px-btn px-btn--quiet" onClick={() => setSure(false)}>{t('home-walk-restart-no')}</button>
        </>
      ) : (
        <>
          {chapters && <ChapterSwitch onTop className="px-btn px-btn--quiet" />}
          <button key="again" type="button" className="px-btn px-btn--quiet" onClick={() => setSure(true)}>{t('home-walk-restart')}</button>
        </>
      )}
    </div>
  )
}
