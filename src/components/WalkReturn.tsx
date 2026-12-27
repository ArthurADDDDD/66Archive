'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { forgetEggs, foundEggs } from '@/lib/egg-book'
import { forgetWalk, loadWalkProgress, reachedChapter } from '@/lib/walk-progress'
import { START } from '@/lib/walk-road'
import { useSiteTexts } from './LiveContentProvider'
import { ChapterButtons } from './WalkChapters'

/** 打开页面以后只问一次：去翻一场录像再回来的不再问，刷新、改天再来的问 */
let asked = false

/** 这台浏览器上有没有可以「继续」的东西；第一次来的人什么都看不到 */
export function useReturning(): [boolean, () => void] {
  const [returning, setReturning] = useState(false)
  useEffect(() => {
    if (asked) return
    asked = true
    const kept = loadWalkProgress()
    if (foundEggs().length > 0 || (kept && (kept.done || kept.x > START + 1 || kept.found.length > 0))) queueMicrotask(() => setReturning(true))
  }, [])
  return [returning, useCallback(() => setReturning(false), [])]
}

/** 来过的人进门看到的牌子。不拦路：直接走起来就算「继续」 */
export function WalkReturn({ onStay }: { onStay: () => void }) {
  const t = useSiteTexts()
  const ref = useRef<HTMLDivElement>(null)
  const [sure, setSure] = useState(false)
  const [picking, setPicking] = useState(false)
  /** 只走过第一章的没得选 */
  const [chapters] = useState(() => reachedChapter() > 1)
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', ' '].includes(event.key) || document.querySelector('dialog[open]')) return
      if (event.target instanceof Node && ref.current?.contains(event.target)) return
      onStay()
    }
    const press = (event: PointerEvent) => {
      const at = event.target
      if (!(at instanceof Element) || at.closest('.walk-return, .walk__tools, dialog')) return
      if (at.closest('.home-play')) onStay()
    }
    window.addEventListener('keydown', key)
    window.addEventListener('pointerdown', press)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('pointerdown', press)
    }
  }, [onStay])
  const restart = () => {
    forgetWalk()
    forgetEggs()
    window.location.reload()
  }
  return (
    <div ref={ref} className="walk-help walk-return" role="group" aria-label={t('home-walk-return')}>
      <p>{sure ? t('home-walk-restart-ask') : t('home-walk-return')}</p>
      <div className="walk-return__go" data-picking={picking || undefined}>
        {picking ? <ChapterButtons onBack={() => setPicking(false)} /> : sure ? (
          <>
            <button key="yes" type="button" className="px-btn" onClick={restart}>{t('home-walk-restart-yes')}</button>
            <button key="no" type="button" className="px-btn px-btn--quiet" onClick={() => setSure(false)}>{t('home-walk-restart-no')}</button>
          </>
        ) : (
          <>
            <button key="go" type="button" className="px-btn" onClick={onStay}>{t('home-walk-resume')}</button>
            {chapters && <button key="chapters" type="button" className="px-btn px-btn--quiet" onClick={() => setPicking(true)}>{t('home-walk-chapters')}</button>}
            <button key="again" type="button" className="px-btn px-btn--quiet" onClick={() => setSure(true)}>{t('home-walk-restart')}</button>
          </>
        )}
      </div>
    </div>
  )
}
