import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// 订阅表单：弹窗（LiveAlertDialog）与首页 / 录播室的就地表单（LiveAlertInlineForm）
// 共用提交逻辑（lib/live-alert-email.ts）与口径块（LiveAlertEmailParts.tsx）；文字在 SITE_COPY.texts。
const signup = readFileSync('src/lib/live-alert-email.ts', 'utf8')
const parts = readFileSync('src/components/LiveAlertEmailParts.tsx', 'utf8')
const dialog = readFileSync('src/components/LiveAlertDialog.tsx', 'utf8')
const inline = readFileSync('src/components/LiveAlertInlineForm.tsx', 'utf8')
const copy = readFileSync('src/lib/site-copy.ts', 'utf8')
const confirm = readFileSync('src/components/LiveAlertAction.tsx', 'utf8')
const text = (id) => {
  const match = new RegExp(`id: '${id}'[^\\n]*text: '([^']*)'`).exec(copy)
  assert.ok(match, `site-copy 缺少 ${id}`)
  return match[1]
}

// The POST response only means an application was accepted. It can be identical
// for active / pending / new addresses and cannot prove mail delivery.
assert.match(signup, /result\.status !== 'confirmation_required'/)
assert.match(text('site-live-alert-sent-title'), /还差一步：去邮箱打开确认邮件，在打开的页面上点「确认订阅」，才算订阅成功/)
assert.match(text('site-live-alert-sent-body'), /「打开确认页面」/)
assert.match(text('site-live-alert-sent-body'), /已经订阅过的邮箱不会再收到确认信/)
assert.match(text('site-live-alert-sent-spam'), /垃圾箱或推广邮件/)
assert.match(text('site-live-alert-sent-spam'), /24 小时/)
assert.match(text('site-live-alert-sent-retry'), /换个邮箱/)
assert.match(text('site-live-alert-confirm-note'), /点「确认订阅」，才算订阅成功/)
assert.doesNotMatch(copy, /确认邮件已发送到|确认信已发送到/)
// The success notice stays until the reader acts; never an auto-dismissing toast.
assert.doesNotMatch(parts, /setTimeout|setInterval/)
assert.match(parts, /role="status"/)
assert.match(dialog, /<LiveAlertSentNotice email=\{form\.sentTo\}/)
assert.match(inline, /<LiveAlertSentNotice/)
assert.match(dialog, /我去邮箱完成确认/)
// 「还要去邮箱确认」在弹窗里只说一遍：输入框上面的方框，读屏时跟着输入框一起念
assert.match(dialog, /<div id=\{`\$\{id\}-hint`\}[^\n]*\n\s*<p[^>]*>订阅需要邮件确认，填写邮箱还不算成功<\/p>/)
assert.match(dialog, /aria-describedby=\{`\$\{id\}-hint`\}/)
assert.match(dialog, /'发送确认邮件'/)
assert.doesNotMatch(dialog, />知道了<\/button>/)

// Retain explicit, unchecked marketing consent (both forms) and independent browser push.
assert.match(signup, /const \[consent, setConsent\] = useState\(initial\?\.consent \?\? false\)/)
assert.match(signup, /if \(busy\.current \|\| !consent\) return/)
assert.match(parts, /type="checkbox" required checked=\{checked\}/)
assert.match(text('site-live-alert-consent'), /我自愿订阅女流档案馆的开播邮件提醒/)
assert.match(text('site-live-alert-privacy'), /粉丝独立维护的非官方服务/)
assert.match(parts, /href="\/privacy\/"/)
for (const source of [dialog, inline]) assert.match(source, /<LiveAlertConsent /)
assert.match(dialog, /onUseEmail=\{\(\) => chooseTab\('email'\)\}/)
assert.match(dialog, /const emailStatus = mailSent \? '需确认' : ''/)

// Opening a confirmation link is read-only; an explicit user click performs the POST.
assert.match(confirm, /最后一步：确认订阅/)
assert.match(confirm, /打开邮件链接还不算订阅成功/)
assert.match(confirm, /关闭页面不会自动确认订阅/)
assert.match(confirm, /onClick=\{act\}/)
assert.match(confirm, /method:'POST'/)
assert.match(confirm, /邮箱已确认|订阅成功，开播时见/)
console.log('email confirmation guidance tests passed')
