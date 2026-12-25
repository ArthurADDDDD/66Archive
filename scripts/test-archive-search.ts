/**
 * 录播室「搜索全部记录」与「在游戏列表中查找」的匹配，跑在真实载荷上。
 *
 * 这段逻辑出错时不报错，表现只会是「明明有那一场，就是搜不到」。所以这里只测用户能直接感受到的几件事：
 *
 * 1. 只加不减：旧规则能搜到的，新规则一条也不能少；
 * 2. 常用别名和常见写法能搜到对应游戏的每一场；
 * 3. 写成日期样子的词按日期搜，光写数字不当日期；
 * 4. 字段之间不拼接，不产生跨字段的假命中；
 * 5. 载荷里的别名表不会悄悄膨胀。
 */
import assert from 'node:assert/strict'
import { brotliCompressSync, constants } from 'node:zlib'
import { archivePayload } from '../src/lib/archive-data-url'
import { decodeArchivePayload } from '../src/lib/archive-payload'
import {
  buildEntrySearchIndex,
  buildTextSearchIndex,
  matchesSearch,
  parseDateWord,
  parseSearchQuery,
  searchAliasesFor,
  type GameAliasMap,
} from '../src/lib/archive-search'
import type { TimelineEntry } from '../src/lib/data'
import { filterGameList } from '../src/lib/game-list-filter'

const encoded = archivePayload()
const payload = decodeArchivePayload(encoded)
const entries = payload.entries
const aliases: GameAliasMap = payload.gameAliases ?? {}
assert.ok(entries.length > 1000, '应当拿到真实数据集')
assert.ok(Object.keys(aliases).length > 100, '载荷里应当带上别名表')

const index = new Map(entries.map((entry) => [entry, buildEntrySearchIndex(entry, aliases)]))
function search(q: string): TimelineEntry[] {
  const query = parseSearchQuery(q)
  assert.ok(query, `「${q}」不应被当成空查询`)
  return entries.filter((entry) => matchesSearch(index.get(entry)!, query))
}
const withGame = (id: string) => entries.filter((entry) => entry.games.some((game) => game.id === id))
function assertCovers(q: string, expected: TimelineEntry[], what: string) {
  assert.ok(expected.length > 0, `${what}在数据里应当至少有一场，样例需要更新`)
  const found = new Set(search(q))
  const missing = expected.filter((entry) => !found.has(entry))
  assert.equal(missing.length, 0, `「${q}」应当搜到${what}的全部 ${expected.length} 场，漏了 ${missing.slice(0, 3).map((e) => e.id).join('、')}`)
}

// 空查询（含只有空格）不过滤。
assert.equal(parseSearchQuery(''), null)
assert.equal(parseSearchQuery('   '), null)

// 1. 只加不减：拿真实标题、来源标题和游戏名切出一批查询，旧规则命中的新规则必须全部命中。
function oldMatch(entry: TimelineEntry, q: string): boolean {
  const sourceTitles = entry.sources.map((source) => source.entryTitle).join(' ')
  const haystack = `${entry.title} ${sourceTitles} ${entry.games.map((game) => game.name).join(' ')} ${entry.tags.join(' ')} ${entry.seriesName ?? ''}`
  return haystack.toLowerCase().includes(q.trim().toLowerCase())
}
let seed = 20261130
const random = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
const samples = new Set<string>(['心灵砒霜', '我的世界', '大周', '户外', 'P2', 'Minecraft', '2019.7.7', '一起See', '女流', 'mc'])
while (samples.size < 260) {
  const entry = entries[Math.floor(random() * entries.length)]
  const pool = [entry.title, ...entry.games.map((game) => game.name), ...entry.tags]
  const text = pool[Math.floor(random() * pool.length)]
  if (!text) continue
  const length = 2 + Math.floor(random() * 5)
  const start = Math.floor(random() * Math.max(1, text.length - length))
  const piece = text.slice(start, start + length).trim()
  if (piece) samples.add(piece)
}
for (const q of samples) {
  const found = new Set(search(q))
  const lost = entries.filter((entry) => oldMatch(entry, q) && !found.has(entry))
  assert.equal(lost.length, 0, `「${q}」旧规则能搜到、新规则搜不到：${lost.slice(0, 3).map((e) => e.id).join('、')}`)
}

// 2. 别名和常见写法：每一场都要搜得到。
const aliasCases: Array<[string, string]> = [
  ['Fall Guys', 'fall-guys'],
  ['fallguys', 'fall-guys'],
  ['吃鸡', 'pubg'],
  ['Stardew Valley', 'stardew-valley'],
  ['老头环', 'elden-ring'],
  ['荒野之息', 'zelda-botw'],
  ['黑神话悟空', 'black-myth-wukong'],
  ['大表哥2', 'red-dead-redemption-2'],
  ['土豆兄弟', 'brotato'],
  ['Minecraft', 'minecraft'],
]
for (const [q, id] of aliasCases) assertCovers(q, withGame(id), `游戏 ${id} `)

// 全角、大小写与多余空格不影响。
assertCovers('ＦＡＬＬ　ＧＵＹＳ', withGame('fall-guys'), '游戏 fall-guys ')
assertCovers('  stardew   valley ', withGame('stardew-valley'), '游戏 stardew-valley ')

// B 站搜惯了的写法：泛词「女流」「直播」在还有别的词时忽略。
assertCovers('女流 黑神话', withGame('black-myth-wukong'), '游戏 black-myth-wukong ')
assertCovers('女流66 直播 老头环', withGame('elden-ring'), '游戏 elden-ring ')

// 3. 日期。
const sample = entries.find((entry) => entries.filter((other) => other.date === entry.date).length >= 1 && entry.date >= '2016')!
const [y, mm, dd] = sample.date.split('-')
const m = String(Number(mm))
const d = String(Number(dd))
const onDay = entries.filter((entry) => entry.date === sample.date)
for (const q of [`${y}-${mm}-${dd}`, `${y}.${m}.${d}`, `${y}/${m}/${d}`, `${y}${mm}${dd}`, `${y}年${m}月${d}日`]) {
  assertCovers(q, onDay, `${sample.date} `)
}
assertCovers(`${m}月${d}日`, entries.filter((entry) => entry.date.slice(5) === `${mm}-${dd}`), `每年 ${mm}-${dd} `)
assertCovers(`${y}年${m}月`, entries.filter((entry) => entry.date.startsWith(`${y}-${mm}`)), `${y}-${mm} `)
const year2016 = entries.filter((entry) => entry.date.startsWith('2016-'))
assertCovers('2016年', year2016, '2016 年')
assertCovers('黑神话 2024年', withGame('black-myth-wukong').filter((entry) => entry.date.startsWith('2024-')), '2024 年的黑神话')
// 和别的词一起写的四位年份按年份比；单独一个「2016」仍只按文字搜（见下）。
assertCovers('黑神话 2024', withGame('black-myth-wukong').filter((entry) => entry.date.startsWith('2024-')), '2024 年的黑神话')
assertCovers('fall guys 2021', withGame('fall-guys').filter((entry) => entry.date.startsWith('2021-')), '2021 年的糖豆人')
// 光写数字不当日期：「2016」只搜文字，不该把 2016 年整年都捞出来；版本号也一样。
assert.ok(search('2016').length < year2016.length, '「2016」不应按年份匹配整年档案')
assert.equal(parseDateWord('2016'), null)
assert.equal(parseDateWord('1.12'), null)
assert.equal(parseDateWord('13月1日'), null)
assert.deepEqual(parseDateWord('2016.4.8'), { year: 2016, month: 4, day: 8 })
assert.deepEqual(parseDateWord('2016年4月'), { year: 2016, month: 4, day: undefined })
assert.deepEqual(parseDateWord('4月8号'), { year: undefined, month: 4, day: 8 })

// 4. 字段之间不拼接：标题尾巴 + 游戏名开头不能拼成一个词命中；分开写成两个词则应命中。
const fake: TimelineEntry = { ...entries[0], title: 'Alpha', sources: [], games: [{ id: 'fake-game', name: 'Beta' }], tags: [], seriesName: undefined }
const fakeIndex = buildEntrySearchIndex(fake, {})
assert.equal(matchesSearch(fakeIndex, parseSearchQuery('alphabeta')!), false, '不应跨字段命中')
assert.equal(matchesSearch(fakeIndex, parseSearchQuery('alpha beta')!), true, '两个词分别命中两个字段时应当命中')
// 查询只有标点时退回旧的原样子串匹配，而不是什么都搜不到。
const punct = buildEntrySearchIndex({ ...fake, title: '？？？' }, {})
assert.equal(matchesSearch(punct, parseSearchQuery('？？')!), true)

// 画廊照片走同一套规则，日期可能不全。
const photo = buildTextSearchIndex(['黑神话：悟空 发布会', null, '现场', '2024-08-20', '20:00'], '2024-08-20')
for (const q of ['黑神话悟空', '2024.8.20', '2024年8月', '8月20日', '2024-08', '现场 2024']) {
  assert.equal(matchesSearch(photo, parseSearchQuery(q)!), true, `照片应当被「${q}」搜到`)
}
const yearOnly = buildTextSearchIndex(['周年合影', '2016'], '2016')
assert.equal(matchesSearch(yearOnly, parseSearchQuery('2016年')!), true, '只知道年份的照片应当被「2016年」搜到')
assert.equal(matchesSearch(yearOnly, parseSearchQuery('2016年4月')!), false, '只知道年份的照片不应被具体月份搜到')
assert.equal(matchesSearch(yearOnly, parseSearchQuery('2016')!), true, '旧规则下年份文字就在被搜文本里，「2016」照样能搜到')

// 游戏厅的搜索框也走同一套规则：没有日期，空格、标点、全半角都不影响。
const zelda = buildTextSearchIndex(['塞尔达传说：王国之泪', 'Tears of the Kingdom'], null)
for (const q of ['塞尔达 王国之泪', '王国之泪', 'tearsofthekingdom', 'ＴＥＡＲＳ']) {
  assert.equal(matchesSearch(zelda, parseSearchQuery(q)!), true, `游戏应当被「${q}」搜到`)
}
assert.equal(matchesSearch(zelda, parseSearchQuery('塞尔达 旷野之息')!), false, '有一个词对不上就不该命中')

// 别名裁剪：被显示名或更长别名覆盖的不带。
assert.deepEqual(searchAliasesFor('黑神话：悟空', ['Black Myth: Wukong', '黑神话悟空']), ['Black Myth: Wukong'])
assert.deepEqual(searchAliasesFor('燕云十六声', ['Where Winds Meet', '燕云', '燕云十六声手机端']), ['Where Winds Meet', '燕云十六声手机端'])
assert.deepEqual(searchAliasesFor('X', ['abc', 'ABCD', 'a-b-c']), ['ABCD'])

// 游戏列表查找也认别名；旧载荷没有别名表时退回只认名字和 id。
const counts = [...new Set(entries.flatMap((entry) => entry.games.map((game) => game.id)))].map((id) => ({
  id,
  name: entries.find((entry) => entry.games.some((game) => game.id === id))!.games.find((game) => game.id === id)!.name,
  count: withGame(id).length,
}))
assert.ok(filterGameList(counts, '吃鸡', aliases).some((game) => game.id === 'pubg'), '列表查找「吃鸡」应当找到《绝地求生》')
assert.ok(!filterGameList(counts, '吃鸡').some((game) => game.id === 'pubg'), '没有别名表时不应凭空命中')

// 5. 载荷体积：别名表单独算一笔，防止以后有人把整份词库塞进来。
const withoutAliases = JSON.stringify({ ...encoded, gameAliases: undefined })
const full = JSON.stringify(encoded)
const br = (text: string, quality: number) =>
  brotliCompressSync(Buffer.from(text), { params: { [constants.BROTLI_PARAM_QUALITY]: quality } }).length
const rawDelta = Buffer.byteLength(full) - Buffer.byteLength(withoutAliases)
const brDelta4 = br(full, 4) - br(withoutAliases, 4)
const brDelta11 = br(full, 11) - br(withoutAliases, 11)
assert.ok(rawDelta < 60_000, `别名表不应超过 60 KB（实际 ${rawDelta} B）`)
console.log(
  `archive search ok: ${samples.size} 个回归查询、${aliasCases.length} 个别名样例；` +
    `别名表 ${Object.keys(aliases).length} 款，载荷 +${rawDelta} B 原始 / +${brDelta4} B br q4 / +${brDelta11} B br q11`,
)
