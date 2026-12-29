'use client'

import { useState } from 'react'
import { createPortal } from 'react-dom'
import { gotoChapter, reachedChapter, type Chapter } from '@/lib/walk-progress'
import { useSiteTexts } from './LiveContentProvider'

const CHAPTERS: readonly (readonly [Chapter, string])[] = [[1, 'home-walk-chapter-1'], [2, 'home-walk-chapter-2'], [3, 'home-walk-chapter-3']]

/** 三章的按钮和一个返回；没去过的点不了 */
export function ChapterButtons({ onBack }: { onBack: () => void }) {
  const t = useSiteTexts()
  const reached = reachedChapter()
  return (
    <>
      {CHAPTERS.map(([chapter, label]) => <button key={chapter} type="button" className="px-btn" disabled={chapter > reached} onClick={() => gotoChapter(chapter)}>{t(label)}</button>)}
      <button type="button" className="px-btn px-btn--quiet" onClick={onBack}>{t('home-walk-chapter-back')}</button>
    </>
  )
}

/** 「选章节」：点开是盖在当中的一小块牌子。`onTop`：在对话框里的那颗，牌子要挂到页面最外层，不然路上的人会站到它前面 */
export function ChapterSwitch({ className, onTop = false }: { className: string; onTop?: boolean }) {
  const t = useSiteTexts()
  const [open, setOpen] = useState(false)
  const board = open && <div className="walk-chapters" role="group" aria-label={t('home-walk-chapters')}><div className="px-window"><ChapterButtons onBack={() => setOpen(false)} /></div></div>
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>{t('home-walk-chapters')}</button>
      {board && (onTop ? createPortal(board, document.body) : board)}
    </>
  )
}
