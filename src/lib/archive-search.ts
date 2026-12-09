import { searchAliases } from '@/config/site'
import type { TimelineEntry } from './data'

/**
 * 录播室「搜索全部记录」的匹配。
 *
 * 以前的做法是把标题、来源标题、游戏显示名、标签和系列名拼成一串，再对小写查询做 `includes`。
 * 这样有两类搜不到：
 *
 * - **别名**：游戏厅可以用别名搜（「PUBG」找到《绝地求生》），录播室不行，因为载荷里没有别名表。
 *   按真实数据算，455 款游戏合计约 1,700 条档案只能靠别名搜到，例如「Fall Guys」「MC」
 *   「Stardew Valley」「老头环」「荒野之息」「大表哥2」。
 * - **写法**：「黑神话悟空」搜不到显示名「黑神话：悟空」，全角字母、多打或少打空格也搜不到。
 *
 * 现在的规则，都为了「搜得到那一场」：
 *
 * 1. **归一化**：NFKC、转小写，去掉空白、标点和符号。查询与被搜文本用同一套规则。
 * 2. **逐字段匹配**：整句查询是任一字段的子串就算命中。字段之间不拼接，避免出现跨字段的假命中。
 * 3. **多个词**（用空格分开）：整句没命中时，每个词都要命中某个字段，或者命中日期。
 *    「女流」「66」「直播」「录播」这类每条档案都沾边的泛词，只要还有别的词就忽略。
 *    在 B 站搜惯了的人常打「女流 黑神话」，这样也能搜到。
 * 4. **日期**：只有写成日期样子的词才按日期比，支持 2016-04-08、2016.4.8、20160408、
 *    2016年4月8日、2016年4月、2016年、4月8日。光写数字（「2016」「6」「1.12」）不当日期，
 *    以免一个年份或版本号就把整年的档案捞出来，也不影响「足球经理2024」这类带年份的游戏名。
 *    例外：和别的词一起写、单独成词的四位年份（「黑神话 2024」）按年份比，也照样按文字比。
 */

/** 游戏 id → 搜索用别名。录播室载荷顶层的可选表，缺了就当空表。 */
export type GameAliasMap = Record<string, string[]>

const STRIP = /[\s\p{P}\p{S}]/gu

export function normalizeSearchText(value: string): string {
  return value.normalize('NFKC').toLowerCase().replace(STRIP, '')
}

/** 每条档案都和她有关，这些词区分不出哪一场。查询里还有别的词时忽略它们。 */
const GENERIC_WORDS = new Set(
  [...searchAliases, '直播', '录播', '录像', '回放', '全程', '完整版'].map(normalizeSearchText),
)

type DateQuery = { year?: number; month?: number; day?: number }

function validDate(year: number | undefined, month: number | undefined, day: number | undefined): DateQuery | null {
  if (year !== undefined && (year < 2008 || year > 2040)) return null
  if (month !== undefined && (month < 1 || month > 12)) return null
  if (day !== undefined && (day < 1 || day > 31)) return null
  return { year, month, day }
}

/** 整个词长成日期才算日期；返回 null 表示按普通文字搜。 */
export function parseDateWord(word: string): DateQuery | null {
  const text = word.normalize('NFKC').trim()
  let m = text.match(/^(\d{4})[-./年](\d{1,2})[-./月](\d{1,2})[日号]?$/)
  if (m) return validDate(Number(m[1]), Number(m[2]), Number(m[3]))
  m = text.match(/^(\d{4})(\d{2})(\d{2})$/)
  if (m) return validDate(Number(m[1]), Number(m[2]), Number(m[3]))
  m = text.match(/^(\d{4})[-./年](\d{1,2})月?$/)
  if (m) return validDate(Number(m[1]), Number(m[2]), undefined)
  m = text.match(/^(\d{4})年$/)
  if (m) return validDate(Number(m[1]), undefined, undefined)
  m = text.match(/^(\d{1,2})月(\d{1,2})[日号]?$/)
  if (m) return validDate(undefined, Number(m[1]), Number(m[2]))
  return null
}

/** 多个词里单独写的四位年份（「黑神话 2024」）。只有一个词时不这样认，免得「2016」捞出整年。 */
function parseYearWord(word: string): DateQuery | null {
  const m = word.normalize('NFKC').trim().match(/^(\d{4})$/)
  return m ? validDate(Number(m[1]), undefined, undefined) : null
}

export type SearchableEntry = Pick<TimelineEntry, 'title' | 'date' | 'games' | 'tags' | 'seriesName' | 'sources'>

export type EntrySearchIndex = {
  /** 归一化后的各字段，去重、去空。 */
  fields: string[]
  /** 原样小写拼起来的文本：查询归一化后为空（只打了标点）时退回旧的子串匹配。 */
  raw: string
  /** 日期可能不全（画廊里有只知道年份或年月的照片）；缺的那一级，查询一问到就不算命中。 */
  year?: number
  month?: number
  day?: number
}

/**
 * 任意几段文字加一个可能不全的日期（「2019」「2019-07」「2019-07-09」）建索引。
 * 录播室的条目和画廊的照片共用这一套匹配规则。
 */
export function buildTextSearchIndex(texts: ReadonlyArray<string | null | undefined>, date: string | null | undefined): EntrySearchIndex {
  const present = texts.filter((text): text is string => typeof text === 'string' && text !== '')
  const fields = [...new Set(present.map(normalizeSearchText).filter(Boolean))]
  const [year, month, day] = (date ?? '').split('-').map((part) => (/^\d+$/.test(part) ? Number(part) : undefined))
  return { fields, raw: present.join('\n').toLowerCase(), year, month, day }
}

export function buildEntrySearchIndex(entry: SearchableEntry, aliases: GameAliasMap): EntrySearchIndex {
  return buildTextSearchIndex(
    [
      entry.title,
      ...entry.sources.map((source) => source.entryTitle),
      ...entry.games.flatMap((game) => [game.name, ...(aliases[game.id] ?? [])]),
      ...entry.tags,
      entry.seriesName,
    ],
    entry.date,
  )
}

export type SearchQuery = {
  raw: string
  phrase: string
  phraseDate: DateQuery | null
  /** 用空格分开的词数（含泛词）。只有一个词时不走「逐词都要命中」。 */
  wordCount: number
  words: Array<{ text: string; date: DateQuery | null }>
}

/** 空查询返回 null，表示不过滤。 */
export function parseSearchQuery(query: string): SearchQuery | null {
  const raw = query.trim().toLowerCase()
  if (!raw) return null
  const parts = query.normalize('NFKC').trim().split(/\s+/).filter(Boolean)
  const words = parts
    .map((part) => ({ text: normalizeSearchText(part), date: parseDateWord(part) ?? (parts.length > 1 ? parseYearWord(part) : null) }))
    .filter((word) => word.text !== '' || word.date !== null)
  const specific = words.filter((word) => !GENERIC_WORDS.has(word.text))
  return {
    raw,
    phrase: normalizeSearchText(query),
    phraseDate: parseDateWord(query),
    wordCount: parts.length,
    words: specific.length > 0 ? specific : words,
  }
}

function matchesDate(index: EntrySearchIndex, date: DateQuery): boolean {
  return (
    (date.year === undefined || date.year === index.year) &&
    (date.month === undefined || date.month === index.month) &&
    (date.day === undefined || date.day === index.day)
  )
}

function inFields(index: EntrySearchIndex, text: string): boolean {
  return text !== '' && index.fields.some((field) => field.includes(text))
}

export function matchesSearch(index: EntrySearchIndex, query: SearchQuery): boolean {
  if (query.phrase === '' && query.phraseDate === null) return index.raw.includes(query.raw)
  if (query.phraseDate !== null && matchesDate(index, query.phraseDate)) return true
  if (inFields(index, query.phrase)) return true
  if (query.wordCount < 2) return false
  return query.words.every((word) => (word.date !== null && matchesDate(index, word.date)) || inFields(index, word.text))
}

/**
 * 载荷里给一款游戏带上哪些别名。
 *
 * 归一化后被显示名或另一条别名包含的别名不带：凡是能命中它的查询，本来就能命中显示名或那条更长的别名。
 * 带上只会让全站最大的那份载荷白白变大。
 */
export function searchAliasesFor(name: string, aliases: readonly string[]): string[] {
  const nameKey = normalizeSearchText(name)
  const byKey = new Map<string, string>()
  for (const alias of aliases) {
    const key = normalizeSearchText(alias)
    if (key && !nameKey.includes(key) && !byKey.has(key)) byKey.set(key, alias)
  }
  const keys = [...byKey.keys()]
  return keys.filter((key) => !keys.some((other) => other !== key && other.includes(key))).map((key) => byKey.get(key)!)
}
