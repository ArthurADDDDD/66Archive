/**
 * 数据校验闸门。任何数据 PR 必须先过这里。
 *   npm run validate
 */
import fs from 'node:fs'
import path from 'node:path'
import yaml from 'js-yaml'
import {
  AccountsFile,
  EntriesFile,
  GamesFile,
  GameTimelinesFile,
  SeriesFile,
  TagsFile,
  type Entry,
} from '../src/lib/schema'
import { checkGameTimelines } from '../src/lib/game-timeline-check'
import { RETIRED_GAME_PAGES } from '../src/lib/games'

const DATA = path.join(process.cwd(), 'data')
const errors: string[] = []
const warnings: string[] = []

function load(file: string): unknown {
  const p = path.join(DATA, file)
  if (!fs.existsSync(p)) return []
  return yaml.load(fs.readFileSync(p, 'utf8')) ?? []
}

function loadDir(dir: string): { file: string; items: unknown[] }[] {
  const p = path.join(DATA, dir)
  if (!fs.existsSync(p)) return []
  return fs
    .readdirSync(p)
    .filter((f) => /\.ya?ml$/.test(f))
    .sort()
    .map((f) => {
      const parsed = yaml.load(fs.readFileSync(path.join(p, f), 'utf8')) ?? []
      return { file: `${dir}/${f}`, items: Array.isArray(parsed) ? parsed : [parsed] }
    })
}

function parseOrFail<T>(schema: { parse: (v: unknown) => T }, value: unknown, where: string): T | null {
  try {
    return schema.parse(value)
  } catch (err) {
    const issues = (err as { issues?: { path: (string | number)[]; message: string }[] }).issues
    if (issues) {
      for (const i of issues) errors.push(`${where} → [${i.path.join('.')}] ${i.message}`)
    } else {
      errors.push(`${where} → ${String(err)}`)
    }
    return null
  }
}

const games = parseOrFail(GamesFile, load('games.yaml'), 'games.yaml') ?? []
const series = parseOrFail(SeriesFile, load('series.yaml'), 'series.yaml') ?? []
const accounts = parseOrFail(AccountsFile, load('accounts.yaml'), 'accounts.yaml') ?? []
const tags = parseOrFail(TagsFile, load('tags.yaml'), 'tags.yaml') ?? []

const gameIds = new Set(games.map((g) => g.id))
const seriesIds = new Set(series.map((s) => s.id))
const accountIds = new Set(accounts.map((a) => a.id))
const tagNames = new Set(tags.map((t) => t.name))

// id 重复必须拦：getDataset() 用 new Map(...) 建索引，同 id 的后一条会静默覆盖前一条，
// 前一条的名称与别名就此消失，页面上不会有任何异常。此前只查了 entries 的 id。
for (const [label, ids] of [
  ['games.yaml', games.map((g) => g.id)],
  ['series.yaml', series.map((s) => s.id)],
  ['accounts.yaml', accounts.map((a) => a.id)],
] as const) {
  const seen = new Set<string>()
  for (const id of ids) {
    if (seen.has(id)) errors.push(`${label} → id 重复 "${id}"（后一条会静默覆盖前一条）`)
    seen.add(id)
  }
}

// 词表自身的一致性
const seenTag = new Set<string>()
for (const tag of tags) {
  if (seenTag.has(tag.name)) errors.push(`tags.yaml → 标签 "${tag.name}" 重复登记`)
  seenTag.add(tag.name)
  if (tag.binds_series && !seriesIds.has(tag.binds_series)) {
    errors.push(`tags.yaml → 标签 "${tag.name}" 的 binds_series 指向未登记的系列 "${tag.binds_series}"`)
  }
}

// 与系列同名的标签是承重耦合（series.ts / relations.ts 按名字精确匹配），必须显式声明。
// 不声明的话，将来给 series.yaml 加一个恰好与某标签同名的系列，会静默改变前台归类。
const seriesNameToId = new Map(series.map((s) => [s.name, s.id]))
for (const tag of tags) {
  const collidingId = seriesNameToId.get(tag.name)
  if (collidingId && tag.binds_series !== collidingId) {
    errors.push(
      `tags.yaml → 标签 "${tag.name}" 与系列 "${collidingId}" 同名，前端会据此归类，` +
        `必须写明 binds_series: ${collidingId}`,
    )
  }
  if (tag.binds_series && !collidingId) {
    errors.push(`tags.yaml → 标签 "${tag.name}" 声明了 binds_series，但没有同名系列，归类不会发生`)
  }
}

const entries: Entry[] = []
const seenId = new Map<string, string>()

for (const { file, items } of [...loadDir('entries'), ...loadDir('_demo')]) {
  const parsed = parseOrFail(EntriesFile, items, file)
  if (!parsed) continue
  for (const e of parsed) {
    const prev = seenId.get(e.id)
    if (prev) errors.push(`${file} → id 重复 "${e.id}"（另一处在 ${prev}）`)
    else seenId.set(e.id, file)

    // 引用完整性：外键必须存在，否则前端会静默显示成裸 id
    for (const g of e.games) {
      if (!gameIds.has(g)) errors.push(`${file} → "${e.id}" 引用了未登记的游戏 "${g}"`)
    }
    if (e.series && !seriesIds.has(e.series)) {
      errors.push(`${file} → "${e.id}" 引用了未登记的系列 "${e.series}"`)
    }
    for (const s of e.sources) {
      if (s.account && !accountIds.has(s.account)) {
        errors.push(`${file} → "${e.id}" 的源引用了未登记的账号 "${s.account}"`)
      }
    }
    for (const t of e.tags) {
      if (!tagNames.has(t)) {
        errors.push(`${file} → "${e.id}" 使用了未登记的标签 "${t}"（需先加进 data/tags.yaml）`)
      }
    }

    // 数据质量提醒（不阻断合并，但要看得见）
    // no_public_replay = 已经查过、确实没有公开录像。这种条目没有来源、没有时长都是结论，
    // 不是待补的缺口，再提醒就成了噪音，会把真正漏填的条目淹掉。
    if (e.no_public_replay && e.sources.length > 0) {
      warnings.push(`"${e.id}" 标了 no_public_replay 却又有来源链接，二者矛盾`)
    }
    if (e.missing_footage && e.sources.length === 0) {
      warnings.push(`"${e.id}" 标了 missing_footage 却没有任何来源；整场没有录像应改用 no_public_replay`)
    }
    if (!e.no_public_replay) {
      if (e.sources.length === 0) warnings.push(`"${e.id}" 没有任何来源链接`)
      if (e.type === 'live' && !e.duration_min) warnings.push(`"${e.id}" 是直播但缺时长`)
    }
    if (e.confidence === 'low' && !e.note) {
      warnings.push(`"${e.id}" 标了 confidence: low 但没写 note 说明存疑点`)
    }
    if (e.date > new Date().toISOString().slice(0, 10)) {
      errors.push(`${file} → "${e.id}" 的日期在未来`)
    }
    entries.push(e)
  }
}

// —— 拿掉的游戏页：旧 id 不能复活成游戏，跳转去处必须真实存在 ——
for (const [oldId, target] of Object.entries(RETIRED_GAME_PAGES)) {
  if (gameIds.has(oldId)) errors.push(`RETIRED_GAME_PAGES → "${oldId}" 仍在 games.yaml 里，不能同时是游戏和旧地址`)
  const m = /^\/(games|series|e)\/([^/]+)\/$/.exec(target)
  const exists = m && (m[1] === 'games' ? gameIds.has(m[2]) : m[1] === 'series' ? seriesIds.has(m[2]) : seenId.has(m[2]))
  if (!exists) errors.push(`RETIRED_GAME_PAGES → "${oldId}" 跳转去处 ${target} 不存在（只认 /games/<id>/、/series/<id>/、/e/<id>/）`)
}

// —— 游戏时间轴：跳转与游戏环节时长共用的数据，必须和条目严丝合缝 ——
const timelines = parseOrFail(GameTimelinesFile, load('game-timelines.yaml'), 'game-timelines.yaml') ?? []
{
  const checked = checkGameTimelines(entries.filter((e) => !e.demo), timelines, new Map(series.map((s) => [s.id, { name: s.name }])))
  errors.push(...checked.errors)
  warnings.push(...checked.warnings)
}

const real = entries.filter((e) => !e.demo)
const demo = entries.filter((e) => e.demo)

console.log('')
console.log(`  条目 ${real.length} 条（另有演示数据 ${demo.length} 条）`)
console.log(`  游戏 ${games.length} · 系列 ${series.length} · 账号 ${accounts.length} · 标签 ${tags.length}`)
console.log(`  游戏时间轴 ${timelines.length} 条`)

const usedTags = new Set(entries.flatMap((e) => e.tags))
const unusedTags = tags.filter((t) => !usedTags.has(t.name)).map((t) => t.name)
if (unusedTags.length) warnings.push(`标签词表里有 ${unusedTags.length} 个暂未被使用：${unusedTags.join('、')}`)

// 一场都没挂的游戏会生成一个空游戏页。改挂场次把某款游戏挂空了，就该把它挪进
// RETIRED_GAME_PAGES（跳到实际玩的那款）或从 games.yaml 拿掉；演示数据引用的不算。
const gamesInEntries = new Set(entries.flatMap((e) => [...e.games, ...(e.segments ?? []).flatMap((s) => (s.game ? [s.game] : []))]))
const emptyGames = games.filter((g) => !gamesInEntries.has(g.id)).map((g) => g.id)
if (emptyGames.length) warnings.push(`游戏库里有 ${emptyGames.length} 款一场都没挂：${emptyGames.join('、')}`)
const realGames = new Set(real.flatMap((e) => [...e.games, ...(e.segments ?? []).flatMap((s) => (s.game ? [s.game] : []))]))
const demoOnlyGames = games.filter((g) => gamesInEntries.has(g.id) && !realGames.has(g.id)).map((g) => g.id)
if (demoOnlyGames.length) console.log(`  只有演示数据用到的游戏 ${demoOnlyGames.length} 款（不进 sitemap）：${demoOnlyGames.join('、')}`)

if (warnings.length) {
  console.log(`\n  ⚠ ${warnings.length} 条提醒`)
  for (const w of warnings.slice(0, 20)) console.log(`    · ${w}`)
  if (warnings.length > 20) console.log(`    …… 还有 ${warnings.length - 20} 条`)
}

if (errors.length) {
  console.error(`\n  ✗ ${errors.length} 条错误，校验未通过\n`)
  for (const e of errors) console.error(`    · ${e}`)
  console.error('')
  process.exit(1)
}

console.log('\n  ✓ 校验通过\n')
