import assert from 'node:assert/strict'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { PopularContent, PopularSkeleton, TOP_N } from '../src/components/PopularContent'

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

console.log('popular placeholder ok')
