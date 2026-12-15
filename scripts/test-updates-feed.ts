import assert from 'node:assert/strict'
import { getUpdateHistory, type UpdateHistoryItem } from '../src/lib/update-notice'
import { resolveUpdateCopy, updateCopyId } from '../src/lib/update-copy'
import { buildUpdatesFeed, escapeXml, feedTimestamp, updateAnchor } from '../src/lib/updates-feed'

/** 够用的良构检查：标签配对、属性引号、实体合法、无未转义的 < &。 */
function assertWellFormed(xml: string): void {
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="utf-8"?>'), 'XML 声明')
  const body = xml.replace(/^<\?xml[^>]*\?>\s*/, '')
  const stack: string[] = []
  const tag = /<(\/?)([A-Za-z][\w:-]*)((?:\s+[\w:-]+="[^"<&]*(?:&(?:amp|lt|gt|quot|apos);[^"<&]*)*")*)\s*(\/?)>/g
  let last = 0
  for (const m of body.matchAll(tag)) {
    const between = body.slice(last, m.index)
    assert.ok(!/[<]/.test(between), `标签之间出现裸 <：${between.slice(0, 40)}`)
    assert.ok(!/&(?!(?:amp|lt|gt|quot|apos);)/.test(between), `文本里有未转义的 &：${between.slice(0, 40)}`)
    last = m.index! + m[0].length
    if (m[4]) continue
    if (m[1]) assert.equal(stack.pop(), m[2], `标签没配对：${m[2]}`)
    else stack.push(m[2])
  }
  assert.equal(body.slice(last).trim(), '', '末尾有多余内容')
  assert.deepEqual(stack, [], '有标签没闭合')
}

// 转义
assert.equal(escapeXml(`a & b < c > d "e" 'f'`), 'a &amp; b &lt; c &gt; d &quot;e&quot; &apos;f&apos;')
assert.equal(escapeXml('a\u0000b\u0008c\u000Bd\td\ne'), 'abcd\td\ne', '去掉非法控制字符，保留制表与换行')
assert.equal(escapeXml('女流档案馆 ← 😀'), '女流档案馆 ← 😀')

// RFC 3339
assert.equal(feedTimestamp('2026-08'), '2026-08-01T00:00:00+08:00', '只记到月的条目按当月 1 日')
assert.match(feedTimestamp('2026-12-02'), /^\d{4}-\d{2}-\d{2}T00:00:00\+08:00$/)

const origin = 'https://example.org'
const fixture: UpdateHistoryItem[] = [
  { date: '2026-12-02', source: 'abc123 / def', title: '含 & 与 <尖括号> 的标题', text: '说明 "引号" & \'单引号\'', category: '功能', tags: ['游戏'] },
  { date: '2026-11-30', title: '收录', text: '正文', category: '收录' },
  { date: '2026-12-01', source: 'zzz', title: '乱序日期', text: 'x', category: '功能' },
]
const xml = buildUpdatesFeed({ siteName: '测试站 & 档案', title: '更新', subtitle: '副标题', origin, items: fixture })
assertWellFormed(xml)
assert.equal((xml.match(/<entry>/g) ?? []).length, fixture.length, '条数与数据一致')
assert.ok(xml.includes('<title>含 &amp; 与 &lt;尖括号&gt; 的标题</title>'))
assert.ok(xml.includes('<title>测试站 &amp; 档案 · 更新</title>'))
assert.ok(xml.includes('<updated>2026-12-02T00:00:00+08:00</updated>\n  <link rel="self"'), '订阅源更新时间取最新一条')
assert.ok(xml.includes('href="https://example.org/updates/feed.xml"'))
assert.ok(xml.includes(`href="https://example.org/updates/#${updateAnchor(fixture[0])}"`))
assert.ok(xml.includes('<category term="功能"/>') && xml.includes('<category term="游戏"/>'))
assert.equal(xml, buildUpdatesFeed({ siteName: '测试站 & 档案', title: '更新', subtitle: '副标题', origin, items: fixture }), '同一输入输出一致')

// 后台改过的文字覆盖基线；空白覆盖等于没改
const overrides = new Map([
  [updateCopyId('feature', fixture[0], 'title'), '后台改过的标题'],
  [updateCopyId('archive', fixture[1], 'text'), '   '],
])
const edited = buildUpdatesFeed({ siteName: 'x', title: 't', subtitle: 's', origin, items: fixture, overrides })
assertWellFormed(edited)
assert.ok(edited.includes('<title>后台改过的标题</title>') && !edited.includes('尖括号'))
assert.ok(edited.includes('<content type="text">正文</content>'))

// 真实数据：条数一致、id 唯一、锚点安全、日期合法
const history = getUpdateHistory()
const real = buildUpdatesFeed({ siteName: '女流档案馆', title: '更新记录', subtitle: '说明', origin: 'https://nvliu.wiki', items: history })
assertWellFormed(real)
assert.equal((real.match(/<entry>/g) ?? []).length, history.length)
const ids = [...real.matchAll(/<id>([^<]+)<\/id>/g)].map((m) => m[1])
assert.equal(new Set(ids).size, ids.length, '条目 id 必须唯一')
assert.ok(ids.every((id) => /^tag:[a-z0-9.-]+,\d{4}(-\d{2}(-\d{2})?)?:[A-Za-z0-9_-]+$/.test(id)), 'tag URI 形态')
for (const m of real.matchAll(/<updated>([^<]+)<\/updated>/g)) {
  assert.match(m[1], /^\d{4}-\d{2}-\d{2}T00:00:00\+08:00$/)
  assert.ok(Number.isFinite(Date.parse(m[1])), `时间可解析：${m[1]}`)
}
const anchors = history.map(updateAnchor)
assert.equal(new Set(anchors).size, anchors.length, '页面锚点必须唯一')
assert.ok(anchors.every((a) => /^[A-Za-z0-9_-]+$/.test(a)))
console.log(`updates-feed: ok (${history.length} entries)`)

const revised = history.find(item => item.source?.startsWith('34eddfc5'))!
assert.equal(resolveUpdateCopy('feature', revised, 'title', '新直播收得更快、更全'), revised.title, '旧基线不能覆盖本次校订')
assert.equal(resolveUpdateCopy('feature', revised, 'title', '维护者自定义标题'), '维护者自定义标题', '保留不同于旧基线的现场编辑')
