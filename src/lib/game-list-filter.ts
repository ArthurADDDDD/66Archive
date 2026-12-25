import { normalizeSearchText, type GameAliasMap } from '@/lib/archive-search'

/**
 * 录播室筛选面板里「在游戏列表中查找」的匹配。
 *
 * 只决定列表里**显示哪几行**，不改顺序（仍按场次从多到少）、不碰已选的游戏，
 * 也不进档案搜索词——它和「搜索全部记录」是两回事。
 *
 * 认显示名、id 和别名。别名表来自录播室载荷顶层的 `gameAliases`（和「搜索全部记录」共用一份，
 * 只含显示名覆盖不到的那几条）；边缘上的旧载荷没有它时，只认显示名和 id。
 * 归一化与「搜索全部记录」相同：大小写、全半角、空白和标点都不影响。
 */
export function filterGameList<T extends { id: string; name: string }>(games: T[], keyword: string, aliases: GameAliasMap = {}): T[] {
  const needle = normalizeSearchText(keyword)
  if (!needle) return games
  return games.filter(
    (game) =>
      normalizeSearchText(game.name).includes(needle) ||
      normalizeSearchText(game.id).includes(needle) ||
      (aliases[game.id] ?? []).some((alias) => normalizeSearchText(alias).includes(needle)),
  )
}

/** 游戏厅「未分类」入口：genres 为空的游戏。它不是词表里的类型。 */
export const UNCLASSIFIED_GENRE = 'unclassified'

/**
 * 游戏厅类型筛选：多选取**并集**，游戏只要属于任一所选类型就显示（「视觉小说 + 橙光」= 两类合起来）。
 *
 * 结果保持输入顺序、每款只出现一次；排序由调用方照常做。空选择原样返回整份列表。
 * 「未分类」与其他类型互斥（界面上选它会清掉其他类型），选中时只看 genres 为空的游戏。
 */
export function filterGamesByGenres<T extends { genres: string[] }>(games: T[], selected: string[]): T[] {
  if (selected.length === 0) return games
  if (selected.includes(UNCLASSIFIED_GENRE)) return games.filter((game) => game.genres.length === 0)
  const wanted = new Set(selected)
  return games.filter((game) => game.genres.some((id) => wanted.has(id)))
}

/** 游戏厅列表的状态，写在 `/games/` 的地址里。默认值不写，地址保持干净。 */
export type GameListQuery = { q: string; genres: string[]; sort: string | null; page: number }

/** 认不出的类型、排序和页码一律当没写，不让一个坏链接把列表筛空。 */
export function readGameListQuery(search: string, sorts: readonly string[], genreIds: readonly string[]): GameListQuery {
  const params = new URLSearchParams(search)
  const requested = (params.get('genre') ?? '').split(',')
  // 「未分类」和具体类型互斥，与按钮的规则一致。
  const genres = requested.includes(UNCLASSIFIED_GENRE)
    ? [UNCLASSIFIED_GENRE]
    : [...new Set(requested)].filter((id) => genreIds.includes(id))
  const sort = params.get('sort')
  const page = params.get('page') ?? ''
  return {
    q: params.get('q') ?? '',
    genres,
    sort: sort !== null && sorts.includes(sort) ? sort : null,
    page: /^[1-9]\d{0,3}$/.test(page) ? Number(page) : 1,
  }
}

export function writeGameListQuery({ q, genres, sort, page }: GameListQuery): string {
  const params = new URLSearchParams()
  if (q.trim()) params.set('q', q)
  if (genres.length > 0) params.set('genre', genres.join(','))
  if (sort) params.set('sort', sort)
  if (page > 1) params.set('page', String(page))
  return params.toString()
}
