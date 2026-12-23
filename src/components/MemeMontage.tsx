import Link from 'next/link'
import type { MontageSample } from '@/lib/narrative'
import { AutoScrollText } from './AutoScrollText'

export function MemeMontage({
  title,
  description,
  href,
  linkLabel,
  samples,
}: {
  title: string
  description: string
  href: string
  linkLabel: string
  samples: MontageSample[]
}) {
  if (samples.length === 0) return null

  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-h3 text-ink">{title}</p>
          <p className="measure-body mt-1.5 text-control leading-relaxed text-muted">{description}</p>
        </div>
        <Link prefetch={false} href={href} className="ui-press flex min-h-11 items-center rounded-sm text-control text-live underline decoration-live/40 underline-offset-4 hover:decoration-live">
          {linkLabel}
        </Link>
      </div>

      <div className="bleed-page mt-4 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label={`${title}视频列表`}>
        <div className="bleed-inset flex w-max gap-3 pb-1">
          {samples.map((sample) => (
            <Link prefetch={false} key={sample.id} href={`/e/${sample.id}/`} className="group w-[clamp(12rem,18vw,17rem)] shrink-0">
              <div className="aspect-video overflow-hidden rounded-sm bg-raised">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={sample.cover}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover opacity-90 transition-opacity duration-300 group-hover:opacity-100"
                />
              </div>
              <AutoScrollText className="mt-1.5 text-meta text-faint tnum">{`${sample.date} · ${sample.title}`}</AutoScrollText>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
