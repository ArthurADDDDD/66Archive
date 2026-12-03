/**
 * 开播提醒入口：全站唤起 + 按需加载的守卫。
 *
 *   npm run test:live-alert-entry
 *
 * 1. 唤起协议（纯函数）：事件送达、请求参数带上、取消订阅后不再送达、无 window 时不抛错。
 * 2. 结构守卫：订阅弹窗只能经 next/dynamic 加载（有人改回静态 import 会让每个页面都背上它）；
 *    三个入口都走 openLiveAlertSignup；不得出现新的自动弹出。
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { LIVE_ALERT_OPEN_EVENT, onLiveAlertOpen, openLiveAlertSignup, type LiveAlertOpenRequest } from '../src/lib/live-alert-open'

const read = (file: string) => fs.readFileSync(file, 'utf8')

// —— 1. 唤起协议 ——
const bus = new EventTarget()
const seen: LiveAlertOpenRequest[] = []
const off = onLiveAlertOpen(request => seen.push(request), bus)
openLiveAlertSignup({}, bus)
assert.deepEqual(seen, [{}], '无参数唤起应送达空请求')
openLiveAlertSignup({ testCode: 'ABCDEF1234' }, bus)
assert.equal(seen[1].testCode, 'ABCDEF1234', '请求参数应原样送达')
bus.dispatchEvent(new Event(LIVE_ALERT_OPEN_EVENT))
assert.deepEqual(seen[2], {}, '没有 detail 的事件按空请求处理')
off()
openLiveAlertSignup({}, bus)
assert.equal(seen.length, 3, '取消订阅后不应再收到')
assert.doesNotThrow(() => openLiveAlertSignup({}, null), '没有浏览器环境时唤起应当无事发生')
assert.equal(onLiveAlertOpen(() => {}, null)(), undefined, '没有浏览器环境时订阅应返回空的取消函数')

// —— 2. 结构守卫 ——
const host = read('src/components/LiveAlertHost.tsx')
assert.match(host, /dynamic\(\(\) => import\('\.\/LiveAlertDialog'\)/, '弹窗必须经 next/dynamic 按需加载')
assert.match(host, /ssr:\s*false/, '弹窗只在浏览器端、被唤起后才渲染')
for (const file of fs.readdirSync('src/components').map(name => `src/components/${name}`).concat(['src/app/layout.tsx'])) {
  if (!/\.(ts|tsx)$/.test(file) || file.endsWith('LiveAlertDialog.tsx')) continue
  const source = read(file)
  assert.ok(!/from ['"]\.\/LiveAlertDialog['"]|from ['"]@\/components\/LiveAlertDialog['"]/.test(source), `${file} 不能静态引入 LiveAlertDialog（必须只由 LiveAlertHost 动态加载）`)
}
assert.ok(!/LiveAlertPushSection|live-push/.test(read('src/components/LiveAlertSignup.tsx')), '首页按钮不应再把推送模块拉进首页包')
assert.match(read('src/app/layout.tsx'), /<LiveAlertHost \/>/, 'layout 必须挂载唯一的 LiveAlertHost')
for (const [file, label] of [
  ['src/components/LiveAlertSignup.tsx', '首页按钮'],
  ['src/components/LiveAlertFooterLink.tsx', '页脚链接'],
  ['src/components/LiveStatusIndicator.tsx', '直播状态面板'],
] as const) {
  assert.match(read(file), /openLiveAlertSignup\(/, `${label}应通过 openLiveAlertSignup 唤起弹窗`)
}
assert.match(read('src/components/primitives.tsx'), /<LiveAlertFooterLink \/>/, 'SiteFooter 应包含开播提醒入口')

// 入口只响应点击：宿主里没有定时打开（唯一的 setTimeout 是测试链接 #push-test 的下一帧）
assert.ok(!/setInterval/.test(host), 'LiveAlertHost 不应有定时逻辑')
assert.equal((host.match(/setTimeout/g) ?? []).length, 1, 'LiveAlertHost 里只允许测试链接那一处 setTimeout')

console.log('live-alert-entry: ok')
