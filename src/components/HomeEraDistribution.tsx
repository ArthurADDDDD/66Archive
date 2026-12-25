'use client'

import Link from 'next/link'
import type { CSSProperties } from 'react'
import { tone } from '@/lib/tone'
import { liveActYears } from '@/lib/live-content'
import { ERA_SCENES, type WalkArt } from '@/lib/walk-art'
import { useLiveContent } from './LiveContentProvider'
import { PixelArt } from './PixelArt'

export type HomeEraRow = { id: string; color: string; years: string; label: string }

/** 每一段日子的画面，和它在大事件里从哪儿开始。 */
const SLOT: Record<string, { era: string; art: WalkArt }> = {
  'act-i': { era: 'video', art: ERA_SCENES.alone },
  'act-ii': { era: 'douyu', art: ERA_SCENES.live },
  'act-iii': { era: 'douyin', art: ERA_SCENES.family },
}

/**
 * 「三段日子」的三个存档位。
 *
 * 每一幕的名字、年份、配色和首页三幕舞台是同一份叙事——后台「三幕」里改了，这里跟着变。
 */
export function HomeEraDistribution({ rows }: { rows: HomeEraRow[] }) {
  const { narrative } = useLiveContent()
  return (
    <ul className="grid gap-x-8 gap-y-6 md:grid-cols-3">
      {rows.map((row) => {
        const live = narrative?.homeActs.find((act) => act.id === row.id)
        const slot = SLOT[row.id]
        const color = tone(live?.color || row.color)
        return (
          <li key={row.id}>
            <Link
              href={slot ? `/chronicle/?era=${slot.era}` : '/chronicle/'}
              prefetch={false}
              className="save-slot px-panel px-pick ui-press group block"
              style={{ '--era': color } as CSSProperties}
            >
              <span aria-hidden className="save-slot__scene">
                {slot && <PixelArt art={slot.art} className="shrink-0" />}
              </span>
              <span className="block px-5 pb-5 pt-4 sm:px-6">
                <span className="block font-sign text-control tnum max-sm:[word-break:keep-all]" style={{ color }}>{liveActYears(row.id, live?.years) || row.years}</span>
                <span className="mt-1 block text-h3 text-ink">{live?.label || row.label}</span>
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
