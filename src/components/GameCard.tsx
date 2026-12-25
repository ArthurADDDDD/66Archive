'use client'

import { tint } from '@/lib/tone'
import { useState } from 'react'
import Link from 'next/link'
import type { GameCardData } from '@/lib/games'
import { ResponsiveCover } from './ResponsiveCover'
import { eraTone } from '@/config/site'

/** 首页游戏预告：grid-cols-2 → lg:grid-cols-4。 */
const CARD_WIDTHS = [320, 640] as const
const CARD_SIZES = '(min-width: 1024px) 23vw, 45vw'

/** 缺封面时的底色跟着首次年份的时期走。 */
const ERAS = [
  { maxYear: 2014, color: eraTone.video },
  { maxYear: 2023, color: eraTone.live },
  { maxYear: 9999, color: eraTone.douyin },
] as const

function eraFor(firstDate: string | null) {
  const year = firstDate ? Number(firstDate.slice(0, 4)) : 0
  return ERAS.find((e) => year <= e.maxYear) ?? ERAS[2]
}

/**
 * 游戏架上的一盒：封面、名字、陪过哪些年。不写播了多少场、多少小时——那是在算她的工时。
 * 要看的都直接写在封面下面，不藏在悬停浮层里：手指没有悬停，触屏笔记本上还会先弹一层挡住封面。
 * 没有封面、或封面远程加载失败（onError）时，退化为字排版档案封面——绝不用假图。
 */
export function GameCard({ profile: p }: { profile: GameCardData }) {
  const [broken, setBroken] = useState(false)
  const coverOk = Boolean(p.cover) && !broken
  const era = eraFor(p.firstDate)

  return (
    <Link
      href={`/games/${p.id}/`}
      prefetch={false}
      data-analytics-event="content.open"
      data-analytics-target={`game:${p.id}`}
      className="ui-press group block"
    >
      <div className="px-pick">
      <div className="relative aspect-video overflow-hidden bg-raised">
        {coverOk ? (
          <ResponsiveCover
            src={p.cover!}
            /* 首页预告卡在 lg 下是四列、约 280 CSS px 宽；两档让 DPR 1 少下一半像素。 */
            widths={CARD_WIDTHS}
            sizes={CARD_SIZES}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setBroken(true)}
            className="h-full w-full object-cover opacity-90 transition-opacity duration-300 group-hover:opacity-100"
          />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center px-4"
            style={{ background: tint(era.color, 14) }}
          >
            <span className="max-w-full text-center font-sign text-[1.375rem] leading-tight" style={{ color: era.color }}>
              {p.name}
            </span>
          </div>
        )}
      </div>
      </div>
      <p className="mt-3 truncate text-body font-medium text-ink">{p.name}</p>
      {p.firstDate && (
        <p className="text-meta text-muted tnum">
          {p.firstDate.slice(0, 4)}{p.lastDate && p.lastDate.slice(0, 4) !== p.firstDate.slice(0, 4) ? ` — ${p.lastDate.slice(0, 4)}` : ''}
        </p>
      )}
    </Link>
  )
}
