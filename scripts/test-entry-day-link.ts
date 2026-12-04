import assert from 'node:assert/strict'
import vm from 'node:vm'
import {
  ENTRY_DAY_DATE_ID,
  ENTRY_DAY_LINK_ID,
  ENTRY_DAY_LINK_SCRIPT,
  entryDayFromPath,
  entryDayHref,
} from '../src/lib/entry-day-link'

const cases: Array<[string, string | null]> = [
  ['/e/2017-07-18-live-01/', '2017-07-18'],
  ['/e/2016-05-03-video-02/', '2016-05-03'],
  ['/e/2017-07-18-live-99', '2017-07-18'],
  ['/e/2017-07-18/', '2017-07-18'],
  ['/e/2016-02-29-live-01/', '2016-02-29'],
  ['/e/2017-13-40-live-01/', null],
  ['/e/2017-02-29-live-01/', null],
  ['/e/2017-00-10-live-01/', null],
  ['/e/2017-04-31-live-01/', null],
  ['/e/2017-07-18x/', null],
  ['/e/2017-07-181-live/', null],
  ['/e/abc/', null],
  ['/e/', null],
  ['/e/2017-07-18-live-01/extra/', null],
  ['/entry/2017-07-18-live-01/', null],
  ['/archive/2017-07-18-live-01/', null],
  ['/2017-07-18-live-01/', null],
  ['/no-such-page/', null],
  ['/', null],
  ['', null],
]

for (const [path, expected] of cases) {
  assert.equal(entryDayFromPath(path), expected, `entryDayFromPath(${JSON.stringify(path)})`)
}
assert.equal(entryDayHref('2017-07-18'), '/archive/?q=2017-07-18')

// 内联脚本必须和纯函数逐例一致：在一个最小的假 DOM 里跑它。
for (const [path, expected] of cases) {
  const link = { href: '', hidden: true }
  const span = { dataD: '', setAttribute(name: string, value: string) { if (name === 'data-d') this.dataD = value } }
  const sandbox = {
    location: { pathname: path },
    document: { getElementById: (id: string) => (id === ENTRY_DAY_LINK_ID ? link : id === ENTRY_DAY_DATE_ID ? span : null) },
    Date,
  }
  vm.runInNewContext(ENTRY_DAY_LINK_SCRIPT, sandbox)
  if (expected === null) {
    assert.equal(link.hidden, true, `script must leave ${JSON.stringify(path)} hidden`)
    assert.equal(link.href, '')
    assert.equal(span.dataD, '')
  } else {
    assert.equal(link.hidden, false, `script must reveal link for ${path}`)
    assert.equal(link.href, entryDayHref(expected))
    assert.equal(span.dataD, expected)
  }
}

// 元素缺失（后台把文字清空）时不抛错。
vm.runInNewContext(ENTRY_DAY_LINK_SCRIPT, {
  location: { pathname: '/e/2017-07-18-live-01/' },
  document: { getElementById: () => null },
  Date,
})

console.log(`entry-day-link: ${cases.length} cases ok`)
