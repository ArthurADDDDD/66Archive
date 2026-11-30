/** 首页「历史上的今天」按北京时间取日期：UTC 的傍晚和深夜已经是北京的第二天。 */
import assert from 'node:assert/strict'
import { beijingToday } from '../src/lib/beijing-date'

assert.deepEqual(beijingToday(new Date('2026-11-29T15:59:00Z')), { year: 2026, md: '11-29' }) // 北京 23:59
assert.deepEqual(beijingToday(new Date('2026-11-29T16:00:00Z')), { year: 2026, md: '11-30' }) // 北京 00:00
assert.deepEqual(beijingToday(new Date('2026-11-29T18:45:00Z')), { year: 2026, md: '11-30' }) // 18:30 UTC 那轮采集落盘后的部署
assert.deepEqual(beijingToday(new Date('2026-12-31T16:30:00Z')), { year: 2027, md: '01-01' }) // 跨年
assert.deepEqual(beijingToday(new Date('2028-02-28T17:00:00Z')), { year: 2028, md: '02-29' }) // 闰日
console.log('beijing date ok')
