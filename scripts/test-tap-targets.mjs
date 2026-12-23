// 手机端点击热区的静态守卫：这些元素的字高只有 14–28px，
// 热区靠 .tap-area（触屏下伪元素外扩）撑到 32px 以上。有人把类名删了就在这里报错。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (file) => readFileSync(file, 'utf8')

const css = read('src/app/globals.css')
assert.match(css, /@media \(any-pointer: coarse\)\s*\{\s*\.tap-area::after/, 'globals.css 缺少触屏 .tap-area::after 规则')
assert.match(css, /\.tap-area-tight::after/, 'globals.css 缺少 .tap-area-tight::after 规则')

// 文件 -> 必须带 tap-area 的元素片段
const required = [
  ['src/components/GalleryFeatureCredits.tsx', 'ui-press tap-area relative whitespace-nowrap', '素材出处里的「档案馆条目」链接'],
  ['src/components/GalleryFeatureCredits.tsx', 'ui-press tap-area relative block rounded-sm text-ink', '素材出处里的来源标题链接'],
  ['src/components/GalleryFeatureVideo.tsx', 'ui-press tap-area relative rounded-sm hover:text-live', '主视频标题链接'],
  ['src/components/GalleryBoard.tsx', 'ui-press tap-area relative rounded-control px-2.5', '画质档位按钮'],
  ['src/components/GalleryFeatureVideo.tsx', 'ui-press tap-area relative mt-6', '「去观看」链接'],
  ['src/components/GalleryBoard.tsx', 'ui-press tap-area relative shrink-0', '「这一年的大事件」链接'],
  ['src/app/gallery/page.tsx', 'ui-press tap-area relative mt-6', '「提供线索」链接'],
  ['src/components/TodayInHistoryList.tsx', 'ui-press tap-area-tight relative min-w-0', '今日往年条目标题链接'],
  ['src/components/TodayInHistoryList.tsx', 'ui-press tap-area relative mt-3', '「展开这一天的全部」按钮'],
  ['src/components/CoverageMap.tsx', 'ui-press tap-area absolute', '「展开看每个月」按钮'],
  ['src/components/LiveStatusIndicator.tsx', 'ui-press tap-area relative rounded-sm text-live underline', '直播状态面板「留下邮箱」链接'],
  ['src/components/ArchiveLiveAlert.tsx', 'ui-press tap-area relative inline-flex items-center gap-1.5', '录播室「下次开播提醒我」按钮'],
  ['src/components/LiveAlertEmailParts.tsx', 'ui-press tap-area relative rounded-sm text-meta text-live underline', '开播提醒成功提示「换个邮箱」'],
  ['src/app/stats/page.tsx', 'tap-area relative text-live underline', '统计页「联系页」链接'],
]
for (const [file, fragment, what] of required) {
  assert.ok(read(file).includes(fragment), `${what} 丢了 tap-area：${file}`)
}

// line-clamp / truncate 会裁掉伪元素，不能和 tap-area 落在同一个元素上
const credits = read('src/components/GalleryFeatureCredits.tsx')
assert.ok(!/tap-area[^"]*(line-clamp|truncate)/.test(credits), 'tap-area 不能和 line-clamp/truncate 同元素')

// 年度柱状图每根柱子手机端至少 36px 宽
assert.ok(read('src/components/YearCharts.tsx').includes('min-w-[2.25rem]'), '年度柱状图柱子最小宽度应为 2.25rem')

console.log('tap-targets: ok')
