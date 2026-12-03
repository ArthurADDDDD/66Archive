import assert from 'node:assert/strict'
import { getPublicDataset } from '../src/lib/data'
import { toSeconds } from '../src/lib/schema'
import {
  chapterAnchors,
  clockSeconds,
  entrySharePath,
  entryShareUrl,
  segmentAnchors,
  sourceAnchors,
  sourceToken,
} from '../src/lib/share-moment'

// 分段：起始秒数；缺失 / 非法退回序号；重复补后缀
assert.deepEqual(segmentAnchors([0, 3600, 7200]), ['t-0', 't-3600', 't-7200'])
assert.deepEqual(segmentAnchors([10, 10, 10]), ['t-10', 't-10-2', 't-10-3'])
assert.deepEqual(segmentAnchors([null, undefined, NaN, -5, 12.9]), ['t-n1', 't-n2', 't-n3', 't-n4', 't-12'])
assert.deepEqual(segmentAnchors([]), [])
assert.deepEqual(segmentAnchors([5, 6]), segmentAnchors([5, 6]), '同一输入每次一致')

// 时间码
assert.equal(clockSeconds('01:02:03'), 3723)
assert.equal(clockSeconds('02:03'), 123)
assert.equal(clockSeconds('45'), 45)
assert.equal(clockSeconds('abc'), null)
assert.equal(clockSeconds(''), null)
assert.equal(clockSeconds('1:2:3:4'), null)

// 章节：多 P 同一秒不撞
assert.deepEqual(
  chapterAnchors([
    { page: 1, startSec: 0 },
    { page: 2, startSec: 0 },
    { page: 2, startSec: 90 },
    { page: 2, startSec: 90 },
    { page: 3, startSec: null },
    { page: 0, startSec: 5 },
  ]),
  ['c-p1-0', 'c-p2-0', 'c-p2-90', 'c-p2-90-2', 'c-n5', 'c-p1-5'],
)

// 来源：认视频号，认不出按序号，重复补后缀
assert.equal(sourceToken('https://www.bilibili.com/video/BV12hBKY8ELa/?p=2'), 'BV12hBKY8ELa')
assert.equal(sourceToken('https://www.acfun.cn/v/ac12345_2'), 'ac12345')
assert.equal(sourceToken('https://v.youku.com/v_show/id_XNjQ0NDI0.html'), 'XNjQ0NDI0')
assert.equal(sourceToken('https://pan.example.com/s/abc'), null)
assert.deepEqual(
  sourceAnchors([
    'https://www.bilibili.com/video/BV12hBKY8ELa',
    'https://www.bilibili.com/video/BV12hBKY8ELa?p=3',
    'https://pan.example.com/s/abc',
    'https://www.acfun.cn/v/ac12345',
  ]),
  ['src-BV12hBKY8ELa', 'src-BV12hBKY8ELa-2', 'src-n3', 'src-ac12345'],
)

// 链接拼接
assert.equal(entrySharePath('2026-12-02-live-01', 't-600'), '/e/2026-12-02-live-01/#t-600')
assert.equal(entryShareUrl('https://example.org', 'x', 'src-n1'), 'https://example.org/e/x/#src-n1')
assert.equal(entryShareUrl('https://example.org/', 'x', 't-0'), 'https://example.org/e/x/#t-0', '去掉 origin 末尾斜杠')

// 真实数据：锚点只含安全字符，每个条目内唯一
const ds = getPublicDataset()
const safe = /^[A-Za-z0-9_-]+$/
let checked = 0
for (const entry of ds.entries) {
  const seg = segmentAnchors(entry.segments.map((s) => toSeconds(s.at)))
  const src = sourceAnchors(entry.sources.map((s) => s.url))
  for (const list of [seg, src]) {
    assert.equal(new Set(list).size, list.length, `${entry.id} 锚点重复`)
    for (const a of list) assert.match(a, safe, `${entry.id} 锚点含不安全字符：${a}`)
  }
  checked++
}
assert.ok(checked > 100, '真实数据应覆盖数百个条目')
console.log(`share-moment: ok (${checked} entries)`)
