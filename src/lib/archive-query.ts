import type { EntryTagSelection } from '../components/EntryTagFilter'
import type { Filters } from '../components/FilterRail'

/** URL state is shared by initial links, client navigation and browser history. */
export function readArchiveQuery(search: string, years: number[], monthsForYear: (year: number) => number[]) {
  const params = new URLSearchParams(search)
  const requestedYear = Number(params.get('y'))
  const year = years.includes(requestedYear) ? requestedYear : years[0] ?? new Date().getFullYear()
  const requestedMonth = params.has('m') ? Number(params.get('m')) : null
  const month = requestedMonth !== null && monthsForYear(year).includes(requestedMonth) ? requestedMonth : null
  const filters: Filters = {
    q: params.get('q') ?? '',
    platforms: params.get('p')?.split(',').filter(Boolean) ?? [],
    types: params.get('t')?.split(',').filter(Boolean) ?? [],
    games: params.get('g')?.split(',').filter(Boolean) ?? [],
    onlyAlive: params.get('alive') === '1',
  }
  // 列表上方那排快捷标签；标签名是自由文本，可能带逗号，所以一个标签一个参数。
  const tagSelection: EntryTagSelection = {
    games: params.get('fg')?.split(',').filter(Boolean) ?? [],
    tags: params.getAll('ft').filter(Boolean),
  }
  return { year, month, filters, tagSelection }
}

export function writeArchiveQuery(filters: Filters, year: number, month: number | null, latestYear: number, tagSelection?: EntryTagSelection): string {
  const params = new URLSearchParams()
  if (year !== latestYear) params.set('y', String(year))
  if (month !== null) params.set('m', String(month))
  if (filters.q) params.set('q', filters.q)
  if (filters.platforms.length) params.set('p', filters.platforms.join(','))
  if (filters.types.length) params.set('t', filters.types.join(','))
  if (filters.games.length) params.set('g', filters.games.join(','))
  if (filters.onlyAlive) params.set('alive', '1')
  if (tagSelection?.games.length) params.set('fg', tagSelection.games.join(','))
  for (const tag of tagSelection?.tags ?? []) params.append('ft', tag)
  return params.toString()
}

/**
 * 首屏要取哪些数据，只由地址决定（`archiveShardBootScript` 在 HTML 里按同一条规则预取）：
 *
 * - 带搜索词（`?q=`）：搜索是跨全部年份的，只拿一年会给出残缺的结果——直接要全量，宁可等；
 * - 否则只要 `?y=` 指定的那一年；没有、或不在清单里就是最新一年。
 *
 * `years` 是全部年份（构建期已知），不是已加载的年份。
 */
export function initialArchiveView(search: string, years: number[]): { year: number; all: boolean } {
  const params = new URLSearchParams(search)
  const requested = Number(params.get('y'))
  return {
    year: years.includes(requested) ? requested : years[0] ?? new Date().getFullYear(),
    all: (params.get('q') ?? '') !== '',
  }
}
