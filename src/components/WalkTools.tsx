'use client'

import { memo, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { EGGS, foundAllPlain, foundEggs, noEggs, SECRETS, secretsShown, watchEggs, type EggPlace } from '@/lib/egg-book'
import type { Rect, WalkArt } from '@/lib/walk-art'
import { noBag, walkBag, watchWalkBag } from '@/lib/walk-bag'
import { useSiteTexts } from './LiveContentProvider'
import { PixelArt } from './PixelArt'
import { WalkFindIcon } from './WalkFindIcon'

const INK = '#17131f'
/** 一颗蛋，11×13：没找到的是灰的，画个问号；找到了上色 */
const egg = (shell: string, shade: string, marks: readonly Rect[]): WalkArt => ({
  w: 11, h: 13,
  rects: [[4, 0, 3, 1, INK], [3, 1, 5, 1, INK], [2, 2, 7, 2, INK], [1, 4, 9, 2, INK], [0, 6, 11, 4, INK], [1, 10, 9, 1, INK], [2, 11, 7, 1, INK], [3, 12, 5, 1, INK],
    [4, 1, 3, 1, shell], [3, 2, 5, 2, shell], [2, 4, 7, 2, shell], [1, 6, 9, 4, shell], [2, 10, 7, 1, shade], [3, 11, 5, 1, shade], ...marks],
})
const HIDDEN = egg('#4a5a9c', '#3a4684', [[4, 3, 3, 1, '#c8d2f4'], [6, 4, 1, 2, '#c8d2f4'], [5, 6, 1, 1, '#c8d2f4'], [5, 8, 1, 1, '#c8d2f4']])
/** 特别难的那几个：壳是暗金的 */
const LOCKED = egg('#7a6230', '#5c4922', [[4, 3, 3, 1, '#ffcf4d'], [6, 4, 1, 2, '#ffcf4d'], [5, 6, 1, 1, '#ffcf4d'], [5, 8, 1, 1, '#ffcf4d']])
const SHELLS: readonly WalkArt[] = ([['#ffcf4d', '#d99f26', '#ff6b6b'], ['#ff8fb0', '#d9607f', '#fff6e6'], ['#6ccf8a', '#43a066', '#ffcf4d'], ['#6cc7e8', '#3f8fc4', '#fff6e6'], ['#b79bf0', '#8a6cc9', '#ffcf4d']] as const)
  .map(([shell, shade, mark]) => egg(shell, shade, [[2, 5, 2, 1, mark], [5, 5, 2, 1, mark], [8, 5, 1, 1, mark], [1, 7, 1, 1, mark], [3, 7, 2, 1, mark], [6, 7, 2, 1, mark], [9, 7, 1, 1, mark]]))
/** 手册：一本翻旧了的小书 */
const BOOK: WalkArt = { w: 11, h: 12, rects: [[0, 0, 11, 12, INK], [1, 1, 9, 9, '#ff6b6b'], [1, 1, 2, 9, '#c94a4f'], [1, 10, 9, 1, '#fff6e6'], [4, 3, 5, 5, '#ffcf4d'], [5, 4, 3, 3, '#fff6e6']] }

const PLACES: readonly { place: EggPlace; title: string }[] = [
  { place: 'road', title: 'home-book-road' },
  { place: 'tunnel', title: 'home-book-tunnel' },
  { place: 'night', title: 'home-book-night' },
]

const SECRET_TITLE = 'home-book-secret'

/** 翻开手册的按钮；刚找到一个的时候亮一会儿它的名字 */
export const EggBookButton = memo(function EggBookButton() {
  const t = useSiteTexts()
  const found = useSyncExternalStore(watchEggs, foundEggs, noEggs)
  const [open, setOpen] = useState(false)
  /** 刚找到的那一个，亮一会儿名字 */
  const [fresh, setFresh] = useState<string | null>(null)
  const had = useRef(found.length)
  useEffect(() => {
    if (found.length <= had.current) { had.current = found.length; return }
    had.current = found.length
    const last = EGGS.find((one) => one.id === found[found.length - 1])
    setFresh(last ? last.text : null)
    const timer = window.setTimeout(() => setFresh(null), 3200)
    return () => window.clearTimeout(timer)
  }, [found])
  return (
    <>
      <button type="button" className="walk__tool" data-fresh={fresh ? '' : undefined} onClick={(event) => { event.currentTarget.blur(); setOpen(true) }}>
        <PixelArt key={found.length} art={fresh ? SHELLS[(found.length - 1) % SHELLS.length] : BOOK} />
        <span className="walk__tool-name">{fresh ? t(fresh).split('\n')[0] : t('home-book-open')}</span>
        <b>{found.length}/{EGGS.length}</b>
      </button>
      {open && <EggBook found={found} onClose={() => setOpen(false)} />}
    </>
  )
})

/** `secrets`：打开就翻到隐藏成就那一栏 */
export function EggBook({ found, onClose, secrets = false }: { found: readonly string[]; onClose: () => void; secrets?: boolean }) {
  const t = useSiteTexts()
  const ref = useRef<HTMLDialogElement>(null)
  const shelf = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const book = ref.current
    if (!book) return
    book.showModal()
    book.focus()
    if (secrets && shelf.current) book.scrollTop = shelf.current.offsetTop - 80
  }, [secrets])
  const shown = secretsShown(found)
  const bag = useSyncExternalStore(watchWalkBag, walkBag, noBag)
  return (
    <dialog ref={ref} tabIndex={-1} className="egg-book px-window" aria-label={t('home-book-title')} onClose={onClose} onClick={(event) => { if (event.target === event.currentTarget) ref.current?.close() }}>
      <div className="egg-book__page">
        <header className="egg-book__head">
          <h2>{t('home-book-title')}</h2>
          <p>{t('home-book-count', { n: found.length, total: EGGS.length })}</p>
          <button type="button" className="px-btn px-btn--quiet" onClick={() => ref.current?.close()}>{t('home-book-close')}</button>
        </header>
        {foundAllPlain(found) && !shown && <p className="egg-book__full">{t('home-book-full')}</p>}
        {bag.all.length > 0 && (
          <section>
            <h3>{t('home-book-bag')} <small>{bag.found.length}/{bag.all.length}</small></h3>
            <div aria-hidden className="egg-book__bag">{bag.all.map((name) => <span key={name} data-got={bag.found.includes(name)}><WalkFindIcon name={name} size="24px" /></span>)}</div>
          </section>
        )}
        {PLACES.map(({ place, title }) => <EggShelf key={place} title={title} eggs={EGGS.filter((one) => one.place === place && !SECRETS.includes(one.id))} found={found} />)}
        <div ref={shelf}><EggShelf title={SECRET_TITLE} eggs={EGGS.filter((one) => SECRETS.includes(one.id))} found={found} secret={!shown} open={shown} /></div>
      </div>
    </dialog>
  )
}

/** 手册里的一栏；`secret`：没找到的连怎么找都遮住 */
function EggShelf({ title, eggs, found, secret = false, open = false }: { title: string; eggs: readonly (typeof EGGS)[number][]; found: readonly string[]; secret?: boolean; /** 揭开了：没找到的也写出名字 */ open?: boolean }) {
  const t = useSiteTexts()
  return (
    <section>
      <h3>{t(title)}</h3>
      <ul>
        {eggs.map((one, i) => {
          const [name, how = ''] = t(one.text).split('\n')
          const got = found.includes(one.id)
          return (
            <li key={one.id} data-got={got || undefined}>
              <PixelArt art={got ? SHELLS[i % SHELLS.length] : secret || open ? LOCKED : HIDDEN} />
              <div><strong>{got || open ? name : '？？？'}</strong><span>{got || !secret ? how : '？？？'}</span></div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
