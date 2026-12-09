import assert from 'node:assert/strict'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { getPublicDataset, toTimelineEntries } from '../src/lib/data'
import { labelPartRange, sourceStartHref } from '../src/lib/source-links'
import { EntryDetailBody } from '../src/components/EntryDetail'
import { EntryWatch } from '../src/components/EntryWatch'

// The CLI JSX transform uses React globals; Next supplies the automatic runtime.
Object.assign(globalThis, { React })

const entries = toTimelineEntries(getPublicDataset())
const collection = 'https://www.bilibili.com/video/BV12hBKY8ELa'
const entry = entries.find(entry => entry.sources.some(source => source.url.split('?')[0] === collection && source.partDetails?.[0]?.page === 7))!
assert.ok(entry, 'real multi-day collection has a session starting at P7')
// 数据里这条来源已带 label / ?p=，这里还原成只有 partDetails 的形态，专测「由首个分 P 推起播页」这条路径
const source = { ...entry.sources.find(source => source.url.split('?')[0] === collection)!, url: collection, label: undefined }
const original = JSON.stringify(source)
const href = sourceStartHref(source)
assert.equal(new URL(href).searchParams.get('p'), '7')
assert.equal(JSON.stringify(source), original, 'source and chapter identity stay unchanged')
const html = renderToStaticMarkup(<EntryDetailBody entry={{ ...entry, sources: [source], primaryUrl: source.url, chapters: undefined }} />)
const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map(match => match[1].replaceAll('&amp;', '&'))
assert.ok(hrefs.filter(value => value === href).length >= 3, 'cover, title and first part all open P7')
assert.ok(!hrefs.includes(collection), 'entry cover/title must not fall back to collection P1')
assert.ok(hrefs.some(value => value.includes('p=8')), 'other declared parts remain available')
const watchHtml = renderToStaticMarkup(<EntryWatch entryId={entry.id} sources={[source]} segments={[]} totalSec={0} accent="#65bcd3" gameNames={entry.games.map(game => game.name)} entryCover={entry.cover} entryTitle={entry.title} entryDate={entry.date} />)
const watchHrefs = [...watchHtml.matchAll(/href="([^\"]+)"/g)].map(match => match[1].replaceAll('&amp;', '&'))
assert.ok(watchHrefs.filter(value => value === href).length >= 3, 'archive watch cover, main CTA and first part all open P7')
assert.ok(!watchHrefs.includes(collection), 'archive watch surface must not reopen collection P1')

assert.equal(sourceStartHref({ ...source, url: `${collection}?p=8&t=12` }), `${collection}?p=8&t=12`, 'explicit location wins')
assert.equal(sourceStartHref({ ...source, url: `${collection}?t=12` }), `${collection}?t=12`, 'explicit time is preserved')
assert.equal(sourceStartHref({ ...source, partDetails: undefined }), collection, 'unknown parts are never inferred')
let checked = 0
for (const entry of entries) for (const source of entry.sources) {
  const before = JSON.stringify(source)
  const href = sourceStartHref(source)
  assert.equal(JSON.stringify(source), before)
  const range = labelPartRange(source.label)
  const target = range && range.from > 1 ? range.from : source.partDetails?.[0]?.page
  if (href !== source.url) {
    assert.ok(target && target > 1)
    const url = new URL(href)
    if (url.hostname.endsWith('bilibili.com')) assert.equal(Number(url.searchParams.get('p')), target)
    else assert.ok(url.pathname.endsWith(`_${target}`))
  }
  checked++
}
console.log(`OK collection entry cover/title open the declared first part; ${checked} source identities retained`)

// ---- label 里的分 P 范围 ----
for (const [label, expected] of [
  ['当天两场合录：P12–P16 是这场', { from: 12, to: 16 }],
  ['P14–P15 是这场', { from: 14, to: 15 }],
  ['P4–P6 是这场（纯净版）', { from: 4, to: 6 }],
  ['当天三场合录：P12–P17 是这场', { from: 12, to: 17 }],
  ['官方录像：P20 是这场', { from: 20, to: 20 }],
  ['P5-P8 是这场', { from: 5, to: 8 }],
  ['P5~P8 是这场', { from: 5, to: 8 }],
  ['P5～P8 是这场前半', { from: 5, to: 8 }],
  ['P1–P3 是这场（弹幕版）', { from: 1, to: 3 }],
] as const) assert.deepEqual(labelPartRange(label), expected, label)
for (const label of ['P1-聊天', 'P2', 'P12–P16', '当天两场合录', '是这场', 'P9–P3 是这场', 'P0 是这场', '', undefined]) {
  assert.equal(labelPartRange(label), null, `not a range: ${label}`)
}

const bv = 'https://www.bilibili.com/video/BV1NqC8YGE4c'
const day = Array.from({ length: 20 }, (_, i) => ({ page: i + 1, title: `P${i + 1}` }))
const labelled = { url: bv, label: '当天两场合录：P12–P16 是这场' } as Parameters<typeof sourceStartHref>[0]
assert.equal(sourceStartHref(labelled), `${bv}/?p=12`, 'label only: jump to from')
assert.equal(sourceStartHref({ ...labelled, partDetails: day } as typeof labelled), `${bv}/?p=12`, 'whole-day partDetails + label: jump to from')
assert.equal(sourceStartHref({ ...labelled, label: 'P1–P4 是这场' }), bv, 'from=1 stays')
assert.equal(sourceStartHref({ ...labelled, label: 'P2' }), bv, 'label without 是这场 ignored')
assert.equal(sourceStartHref({ ...labelled, label: 'P1-聊天' }), bv, 'label without 是这场 ignored')
assert.equal(sourceStartHref({ ...labelled, url: `${bv}?p=3` }), `${bv}?p=3`, 'explicit ?p wins over label')
assert.equal(sourceStartHref({ ...labelled, url: `${bv}?t=5` }), `${bv}?t=5`, 'explicit t wins over label')
assert.equal(sourceStartHref({ ...labelled, url: 'https://example.com/x' }), 'https://example.com/x', 'unknown host unchanged')
assert.equal(sourceStartHref({ ...labelled, url: 'https://www.acfun.cn/v/ac123_4' }), 'https://www.acfun.cn/v/ac123_4', 'acfun _N wins')
assert.equal(sourceStartHref({ ...labelled, url: 'https://www.acfun.cn/v/ac123' }), 'https://www.acfun.cn/v/ac123_12', 'acfun label jump')

// ---- 全库：所有「是这场」label ----
let labelledCount = 0, changed = 0, marks = 0
for (const entry of entries) for (const source of entry.sources) {
  if (!source.label?.includes('是这场')) continue
  // 单页长录像只能用时间点划分两场（如「约1:55:30前是这场」），没有页范围可解析
  if (!/P\d/.test(source.label) && /\d:\d\d:\d\d/.test(source.label)) { assert.equal(labelPartRange(source.label), null, `${entry.id}: time label is not a page range`); continue }
  labelledCount++
  const range = labelPartRange(source.label)
  assert.ok(range, `${entry.id}: unparsable label ${source.label}`)
  assert.ok(range.from <= range.to, `${entry.id}: bad range ${source.label}`)
  const count = Math.max(source.parts ?? 0, ...(source.partDetails?.map(p => p.page) ?? [0]))
  if (count) assert.ok(range.to <= count, `${entry.id}: range beyond parts ${source.label} (${count}P)`)
  if (sourceStartHref(source) !== sourceStartHref({ ...source, label: undefined })) changed++
  const inR = source.partDetails?.filter(p => p.page >= range.from && p.page <= range.to).length ?? 0
  if (source.partDetails && inR > 0 && inR < source.partDetails.length) marks++
}
console.log(`OK label part ranges: ${labelledCount} labelled sources, ${changed} change the open link, ${marks} get list markers`)

// ---- 分 P 列表标记（合成：整天分 P + 这场范围）----
{
  const synthetic = { ...source, url: bv, label: '当天两场合录：P12–P16 是这场', partDetails: day, parts: 20 }
  const markup = renderToStaticMarkup(<EntryDetailBody entry={{ ...entry, sources: [synthetic], primaryUrl: bv, chapters: undefined }} />)
  assert.equal((markup.match(/border-l-live/g) ?? []).length, 5, 'exactly P12-P16 are marked')
  assert.equal((markup.match(/opacity-60/g) ?? []).length, 15, 'other parts are dimmed')
  assert.ok(markup.includes('p=12'), 'open link starts at P12')
  const plain = renderToStaticMarkup(<EntryDetailBody entry={{ ...entry, sources: [{ ...synthetic, label: 'P1–P20 是这场' }], primaryUrl: bv, chapters: undefined }} />)
  assert.ok(!plain.includes('border-l-live') && !plain.includes('opacity-60'), 'range covering every part marks nothing')
  const watch = renderToStaticMarkup(<EntryWatch entryId={entry.id} sources={[synthetic]} segments={[]} totalSec={0} accent="#65bcd3" gameNames={[]} entryCover={entry.cover} entryTitle={entry.title} entryDate={entry.date} />)
  assert.equal((watch.match(/border-l-live/g) ?? []).length, 5, 'archive watch list marks P12-P16')
  assert.equal((watch.match(/opacity-60 hover:opacity-100/g) ?? []).length, 15, 'archive watch list dims the rest')
  console.log('OK part list marks the range named in the label')
}
