/**
 * 开播提醒入口：全站唤起 + 按需加载的守卫。
 *
 *   npm run test:live-alert-entry
 *
 * 1. 唤起协议（纯函数）：事件送达、请求参数带上、取消订阅后不再送达、无 window 时不抛错。
 * 2. 结构守卫：订阅弹窗只能经 next/dynamic 加载（有人改回静态 import 会让每个页面都背上它）；
 *    页脚与直播面板走 openLiveAlertSignup；不得出现新的自动弹出。
 * 3. 就地订阅（首页、录播室）：与弹窗共用提交逻辑与口径，成功提示不自动消失。
 * 4. 埋点：nav.click 只用 live-alert-home / -archive / -footer / -panel 四个 target。
 * 5. 录播室「上次开播」：拿不到可靠答案时不显示天数。
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { daysSinceLastLive, LIVE_STATUS_STALE_MS } from '../src/lib/live-status-latest'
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
assert.match(read('src/app/layout.tsx'), /<LiveAlertHost \/>/, 'layout 必须挂载唯一的 LiveAlertHost')
for (const [file, label] of [
  ['src/components/LiveAlertFooterLink.tsx', '页脚链接'],
  ['src/components/LiveStatusIndicator.tsx', '直播状态面板'],
] as const) {
  assert.match(read(file), /openLiveAlertSignup\(/, `${label}应通过 openLiveAlertSignup 唤起弹窗`)
}
assert.match(read('src/components/primitives.tsx'), /<LiveAlertFooterLink \/>/, 'SiteFooter 应包含开播提醒入口')

// 入口只响应点击：宿主里没有定时打开（唯一的 setTimeout 是测试链接 #push-test 的下一帧）
assert.ok(!/setInterval/.test(host), 'LiveAlertHost 不应有定时逻辑')
assert.equal((host.match(/setTimeout/g) ?? []).length, 1, 'LiveAlertHost 里只允许测试链接那一处 setTimeout')

// —— 3. 就地订阅（首页首屏、录播室顶部）——
const inline = read('src/components/LiveAlertInlineForm.tsx')
const hero = read('src/components/HomeHero.tsx')
const archiveRow = read('src/components/ArchiveLiveAlert.tsx')
const parts = read('src/components/LiveAlertEmailParts.tsx')
const dialog = read('src/components/LiveAlertDialog.tsx')
const signup = read('src/lib/live-alert-email.ts')
assert.ok(!fs.existsSync('src/components/LiveAlertSignup.tsx'), '首页不再用「开播提醒」按钮唤起弹窗')
assert.match(hero, /<LiveAlertInlineForm target="live-alert-home"/, '首页首屏应是就地订阅表单')
assert.match(archiveRow, /<LiveAlertInlineForm target="live-alert-archive"/, '录播室顶部应是就地订阅表单')
for (const file of ['src/components/ArchiveLoader.tsx', 'src/components/Timeline.tsx']) {
  assert.match(read(file), /<ArchiveHead \/>/, `${file}：加载外壳与 Timeline 都要用同一个页头，接管时才不跳`)
}
assert.match(read('src/components/ArchiveParts.tsx'), /<ArchiveLiveAlert \/>/, '录播室页头里要有开播提醒那一行')
// 就地表单不能把推送或弹窗拉进首页 / 录播室的首屏包
for (const [file, source] of [['LiveAlertInlineForm', inline], ['LiveAlertEmailParts', parts], ['live-alert-email', signup], ['ArchiveLiveAlert', archiveRow]] as const) {
  assert.ok(!/from ['"][^'"]*(LiveAlertPushSection|live-push|LiveAlertDialog)['"]/.test(source), `${file} 不应引入推送模块或弹窗本体`)
}
// 弹窗与就地表单共用同一份提交逻辑与口径（同意勾选、隐私说明、成功提示）
for (const [label, source] of [['弹窗', dialog], ['就地表单', inline]] as const) {
  assert.match(source, /useLiveAlertEmailSignup\(/, `${label}应使用共享的 useLiveAlertEmailSignup`)
  assert.match(source, /<LiveAlertConsent\s/, `${label}应包含共享的同意勾选与隐私说明`)
  assert.match(source, /<LiveAlertSentNotice\s/, `${label}的成功态应是共享的「还差一步」提示`)
  assert.ok(!/fetch\(/.test(source), `${label}不应自己发订阅请求`)
}
assert.equal((signup.match(/\/api\/live-alerts\/subscriptions/g) ?? []).length, 1, '订阅接口地址只写在 live-alert-email 一处')
// 成功提示一直显示：不许有定时收起
assert.ok(!/setTimeout|setInterval/.test(parts), '成功提示不能自动消失')
assert.ok(!/setTimeout|setInterval/.test(inline), '就地表单不能有定时逻辑')
assert.ok(!/setTimeout|setInterval/.test(archiveRow), '录播室那一行不能定时展开')

// —— 4. 埋点：只有这四个 target，拼写与后台白名单逐字一致；不带输入内容 ——
const TARGETS = ['live-alert-home', 'live-alert-archive', 'live-alert-footer', 'live-alert-panel']
const seenTargets = new Set<string>()
for (const name of fs.readdirSync('src/components')) {
  if (!/\.(ts|tsx)$/.test(name)) continue
  for (const match of read(`src/components/${name}`).matchAll(/['"](live-alert-[a-z-]+)['"]/g)) seenTargets.add(match[1])
}
assert.deepEqual([...seenTargets].sort(), [...TARGETS].sort(), `组件里出现的 live-alert-* 埋点值必须正好是这四个：${[...seenTargets].join(', ')}`)
assert.match(read('src/components/LiveAlertFooterLink.tsx'), /data-analytics-event="nav\.click"\s+data-analytics-target="live-alert-footer"/, '页脚链接点击埋点')
assert.match(read('src/components/LiveStatusIndicator.tsx'), /data-analytics-event="nav\.click"\s+data-analytics-target="live-alert-panel"/, '直播面板「留下邮箱」点击埋点')
// 就地表单只在提交成功（onSent）时记一次，target 是组件参数，不是输入内容
assert.match(inline, /onSent: \(\) => trackSiteEvent\('nav\.click', target\)/, '就地表单只在提交成功时记 nav.click')
assert.equal((inline.match(/trackSiteEvent\(/g) ?? []).length, 1, '就地表单只有一处埋点')
assert.match(inline, /export type LiveAlertInlineTarget = 'live-alert-home' \| 'live-alert-archive'/, 'target 类型只允许首页与录播室两个值')
assert.match(signup, /sentCallback\.current\?\.\(\)/, 'onSent 不带参数（不把邮箱交给回调）')
assert.ok(signup.indexOf("result.status !== 'confirmation_required'") < signup.indexOf('sentCallback.current?.()'), '只有拿到 confirmation_required 才算提交成功、才记埋点')

// —— 5. 上次开播天数 ——
const DAY = 86_400_000
const at = Date.parse('2026-12-03T12:00:00Z')
const offline = (endedAgo: number, observedAgo = 30_000) => ({ status: 'offline' as const, lastEndedAt: new Date(at - endedAgo).toISOString(), observedAt: new Date(at - observedAgo).toISOString(), receivedAt: at })
assert.equal(daysSinceLastLive(null), null, '没有快照不显示')
assert.equal(daysSinceLastLive(offline(3 * DAY + 3_600_000)), 3, '按整天向下取整')
assert.equal(daysSinceLastLive(offline(5 * 3_600_000)), 0, '不到一天为 0')
assert.equal(daysSinceLastLive({ ...offline(DAY), status: 'live' }), null, '正在直播时不说上次')
assert.equal(daysSinceLastLive({ ...offline(DAY), lastEndedAt: undefined }), null, '没有结束时间不显示')
assert.equal(daysSinceLastLive(offline(2 * DAY, LIVE_STATUS_STALE_MS + 1)), null, '观测过期不显示')
assert.equal(daysSinceLastLive(offline(-3_600_000)), null, '结束时间在未来不显示')

console.log('live-alert-entry: ok')
