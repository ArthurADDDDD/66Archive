'use client'

import { useEffect, useRef } from 'react'
import type { Rect } from '@/lib/walk-art'
import { useSiteTexts } from './LiveContentProvider'
import { PixelArt } from './PixelArt'

/** 白金奖杯，左右对称，只写左半边 */
const CUP = [
  '...KKKKKKKKK',
  '...KWWWWWWWW',
  '.KKKKLLLLLLL',
  'KLLKWLLLLLLL',
  'KLKKWLLLLLLY',
  'KLK.KWLLLLYY',
  'KLK.KWLYYYYY',
  'KLLKKWLLYYYY',
  '.KLLKWLLYYYY',
  '..KKKKWLYYLL',
  '.....KWLLLLL',
  '.....KKWLLLL',
  '......KKWLLL',
  '........KKWL',
  '..........KW',
  '..........KW',
  '........KKKW',
  '.......KWLLL',
  '.....KKKKKKK',
  '.....KBBBBBB',
  '.....KBBBBBB',
  '.....KKKKKKK',
] as const
const CUP_COLORS: Record<string, string> = { K: '#17131f', W: '#ffffff', L: '#bcd6f2', Y: '#6f9bd6', B: '#33427f' }
const TROPHY = {
  w: 24,
  h: CUP.length,
  rects: CUP.flatMap((row, y) => [...row].flatMap((cell, x) => (cell === '.' ? [] : [[x, y, 1, 1, CUP_COLORS[cell]], [23 - x, y, 1, 1, CUP_COLORS[cell]]] as Rect[]))),
}

export function WalkCup() {
  return <PixelArt art={TROPHY} />
}

/** 一路上的东西都找齐了：本站颁发的白金奖杯 */
export function WalkTrophy({ onKeep }: { onKeep: () => void }) {
  const t = useSiteTexts()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    // 刚才还在连着按空格跳：别让焦点落在按钮上，一按就把奖杯关了
    dialog?.focus()
  }, [])
  return (
    <dialog ref={ref} tabIndex={-1} className="trophy px-window" aria-label={t('home-walk-trophy-kind')} onClose={onKeep} onKeyDown={(event) => { if (event.key === ' ' && event.target === event.currentTarget) event.preventDefault() }}>
      <span className="trophy__cup"><WalkCup /></span>
      <p className="trophy__kind">{t('home-walk-trophy-kind')}</p>
      <p className="trophy__name">{t('home-walk-trophy-name')}</p>
      <p className="trophy__line">{t('home-walk-trophy-line')}</p>
      <button type="button" className="px-btn" onClick={() => ref.current?.close()}>{t('home-walk-trophy-keep')}</button>
    </dialog>
  )
}
