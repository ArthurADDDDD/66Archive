import assert from 'node:assert/strict'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { PopularContent, PopularSkeleton, TOP_N, hrefFor, rankPopularItems } from '../src/components/PopularContent'

// The CLI JSX transform uses React globals; Next supplies the automatic runtime.
Object.assign(globalThis, { React })

// Skeleton alone: TOP_N rows, busy + hidden from assistive tech, no readable text.
const skeleton = renderToStaticMarkup(<PopularSkeleton />)
assert.equal(skeleton.match(/data-popular-skeleton-row/g)?.length, TOP_N, 'one skeleton row per ranked slot')
assert.ok(skeleton.includes('aria-busy="true"'), 'skeleton is marked busy')
assert.ok(skeleton.includes('aria-hidden="true"'), 'skeleton is hidden from assistive tech')
const visibleText = skeleton.replace(/<[^>]*>/g, '').replaceAll('&nbsp;', '').replaceAll('\u00a0', '').trim()
assert.equal(visibleText, '', 'skeleton shows no wording')

// The real component in its initial (loading) state renders the section shell + skeleton,
// so the sections below do not jump when data arrives.
const loading = renderToStaticMarkup(
  <PopularContent questionId="stats-popular-q" fallback="测试问题" accent="#65bcd3" legend="图例" labelIndexUrl="/x.json" />,
)
assert.ok(loading.includes('测试问题'), 'loading state keeps the section title')
assert.ok(loading.includes('图例'), 'loading state keeps the legend')
assert.equal(loading.match(/data-popular-skeleton-row/g)?.length, TOP_N, 'loading state has TOP_N skeleton rows')
assert.ok(loading.includes('aria-busy="true"'), 'loading state is aria-busy')

// Ranking: numeric order by count even if the service hands back text order
// (the 2026-12 bug returned 9,7,61,6); ties keep the service order; malformed items drop.
const served = [
  { targetKey: 'game:a', kind: 'game', id: 'a', count: 9 },
  { targetKey: 'entry:b', kind: 'entry', id: 'b', count: 7 },
  { targetKey: 'entry:c', kind: 'entry', id: 'c', count: 7 },
  { targetKey: 'entry:d', kind: 'entry', id: 'd', count: 61 },
  { targetKey: 'entry:e', kind: 'entry', id: 'e', count: 6 },
  { targetKey: 'entry:bad', kind: 'video', id: 'bad', count: 99 },
  { targetKey: 'entry:zero', kind: 'entry', id: 'zero', count: 0 },
]
assert.deepEqual(rankPopularItems(served).map((item) => item.targetKey), ['entry:d', 'game:a', 'entry:b', 'entry:c', 'entry:e'])

// 画廊照片要直达那一张，而不是落在画廊首页（GalleryBoard 认 `?photo=<id>` 打开灯箱）。
assert.equal(hrefFor({ kind: 'gallery', id: 'g55-0123' }), '/gallery/?photo=g55-0123', 'gallery item links to its own photo')
assert.equal(hrefFor({ kind: 'gallery', id: 'a b/c' }), '/gallery/?photo=a%20b%2Fc', 'gallery photo id is URL-encoded')
assert.equal(hrefFor({ kind: 'entry', id: '2017-04-24-live-01' }), '/e/2017-04-24-live-01/')

console.log('popular placeholder ok')
