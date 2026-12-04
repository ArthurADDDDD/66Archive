import type { TimelineSource } from './data'
import { buildJump } from './game-time'

export type PartRange = { from: number; to: number }

/**
 * Part range written in a source label such as 「当天两场合录：P12–P16 是这场」.
 * Only labels that say 「是这场」 count, and only `P<n>` / `P<n>–P<n>` is read.
 */
export function labelPartRange(label: string | undefined | null): PartRange | null {
  if (!label || !label.includes('是这场')) return null
  const match = /P(\d+)(?:\s*[–\-~～]\s*P?(\d+))?/.exec(label)
  if (!match) return null
  const from = Number(match[1])
  const to = match[2] ? Number(match[2]) : from
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < from) return null
  return { from, to }
}

/** Open the entry's declared part range, without changing source identity. */
export function sourceStartHref(source: Pick<TimelineSource, 'url' | 'partDetails' | 'label'>): string {
  const range = labelPartRange(source.label)
  const firstPage = range && range.from > 1 ? range.from : source.partDetails?.[0]?.page
  if (!firstPage || firstPage <= 1) return source.url
  try {
    const url = new URL(source.url)
    // An explicitly located source takes precedence over a collection snapshot.
    if (url.searchParams.has('p') || url.searchParams.has('t') || url.hash
      || /\/ac\d+_\d+\/?$/.test(url.pathname)) return source.url
  } catch {
    return source.url
  }
  return buildJump(source.url, firstPage, 0, 'part')?.url ?? source.url
}
