'use client'

import dynamic from 'next/dynamic'
import { useRef, useState, useSyncExternalStore } from 'react'
import { foundEggs, markEgg, noEggs, watchEggs } from '@/lib/egg-book'
import { playWalkSound } from '@/lib/walk-sound'
import { SiteText } from './SiteText'

const EggBook = dynamic(() => import('./WalkTools').then((mod) => mod.EggBook), { ssr: false })
/** 点几下；两下之间最多隔多久（毫秒） */
const [TIMES, STREAK_MS] = [5, 1500]

/** 页脚里写着谁在维护的那一句：连点五下，翻开手册，把隐藏成就全揭开。平时就是一行字，不提示能点 */
export function FooterMaker() {
  const found = useSyncExternalStore(watchEggs, foundEggs, noEggs)
  const [open, setOpen] = useState(false)
  const streak = useRef({ times: 0, at: 0 })
  return (
    <>
      <button
        type="button"
        className="cursor-default select-none text-left [touch-action:manipulation]"
        onClick={() => {
          const now = performance.now()
          const times = now - streak.current.at < STREAK_MS ? streak.current.times + 1 : 1
          streak.current = { times: times % TIMES, at: now }
          if (times > 1) playWalkSound(times === TIMES ? 'win' : 'slime')
          if (times < TIMES) return
          markEgg('name')
          setOpen(true)
        }}
      >
        <SiteText id="site-footer-takedown" />
      </button>
      {open && <EggBook found={found} secrets onClose={() => setOpen(false)} />}
    </>
  )
}
