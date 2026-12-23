import assert from 'node:assert/strict'
import { getPublicDataset, toTimelineEntries } from '../src/lib/data'
import { groupSources, sourceVersionNames } from '../src/lib/source-groups'

const s = (url: string, accountName?: string, label?: string, kind = 'replay') => ({ url, kind, accountName, label, entryTitle: '晚上见6' })
const BV = 'https://www.bilibili.com/video/BV'

// 同账号收成一组，组按首次出现排序，组内保持原顺序
const mixed = [s(`${BV}1`, 'A', '纯净版'), s(`${BV}2`, 'B', '前半'), s(`${BV}3`, 'A', '弹幕版'), s(`${BV}4`, 'B', '后半'), s(`${BV}5`, 'C')]
assert.deepEqual(groupSources(mixed).map((g) => g.indexes), [[0, 2], [1, 3], [4]])

// 没登记账号的不合并；切片不和完整录像合并；同名账号跨平台不合并
assert.equal(groupSources([s(`${BV}1`), s(`${BV}2`)]).length, 2)
assert.equal(groupSources([s(`${BV}1`, 'A'), s(`${BV}2`, 'A', undefined, 'clip')]).length, 2)
assert.equal(groupSources([s(`${BV}1`, 'A'), s('https://www.acfun.cn/v/ac1', 'A')]).length, 2)
assert.deepEqual(groupSources([]), [])

// 版本名：说明 → 分 P → 原条目标题 → 序号；重名补序号
assert.deepEqual(sourceVersionNames([mixed[0], s(`${BV}1?p=3`, 'A'), s(`${BV}2`, 'A')], '晚上见6'), ['纯净版', 'P3', '第 3 份'])
assert.deepEqual(sourceVersionNames([s(`${BV}1`, 'A')], '别的标题'), ['晚上见6'])
assert.deepEqual(sourceVersionNames([s(`${BV}1`, 'A', '补段'), s(`${BV}2`, 'A', '补段')], ''), ['补段 · 1', '补段 · 2'])

// 真实数据：每条来源恰好出现一次，同组内版本名互不相同
for (const entry of toTimelineEntries(getPublicDataset())) {
  const groups = groupSources(entry.sources)
  assert.deepEqual(groups.flatMap((g) => g.indexes).sort((a, b) => a - b), entry.sources.map((_, i) => i), entry.id)
  for (const group of groups) {
    const names = sourceVersionNames(group.indexes.map((i) => entry.sources[i]), entry.title)
    assert.equal(new Set(names).size, names.length, entry.id)
  }
}
console.log('source groups ok')
