/**
 * 给旧内核（Chromium 80 起、iOS 14 起，360 和微信里很常见）补一份它们也认得的写法。源码照新写法写，
 * 打包时在这里统一换；新浏览器算出来的结果不变。Next 的 postcss.config.mjs 只收字符串，所以是单独一个 CommonJS 文件。
 *
 * - `inset`、`inset-inline`、`margin-inline` 这类简写（Chromium 87 / iOS 14.5）换成四条边。全站只有从左到右的排版。
 * - `svh` / `dvh`（108 / 15.4）：先写一份用 `--vh` / `--dvh` 算的（页面开头的小脚本给旧内核填上，见 lib/old-browser.ts），
 *   新单位放进 `@supports`。不能只把两条声明排在一起：带 `var()` 的那一条旧内核读得进去，算的时候才作废，前一条也跟着没了。
 * - `overflow: clip`（90 / 16）前面垫一条 `hidden`。只裁一个方向的 `overflow-x: clip` 垫不了（另一个方向会跟着被裁），见 globals.css 末尾。
 * - `aspect-ratio`（88 / 15）：垫一个按宽度撑出高度的空块。
 * - 选择器列表里混着 `:focus-visible`、`:has()`、`:where()` 时，旧内核会把整条规则都扔掉：拆成两条。
 * - `:is(a, b)`（88 / 14）：前面多写一份展开的。
 */
const NEW_PSEUDO = /:(?:focus-visible|has|where|is|modal)\b/
const SIDES = { inset: ['top', 'right', 'bottom', 'left'], 'inset-inline': ['left', 'right'], 'inset-block': ['top', 'bottom'], 'margin-inline': ['margin-left', 'margin-right'], 'margin-block': ['margin-top', 'margin-bottom'], 'padding-inline': ['padding-left', 'padding-right'], 'padding-block': ['padding-top', 'padding-bottom'] }
const SMALL_UNIT = /(\d*\.?\d+)([sld])v([hw])\b/g
const DONE = Symbol('older-browsers')

/** 按最外层的 `mark` 切开，括号里的不算 */
const split = (text, mark) => {
  const out = ['']
  let depth = 0
  for (const char of text) {
    if (char === '(' || char === '[') depth += 1
    if (char === ')' || char === ']') depth -= 1
    if (depth === 0 && (mark === ' ' ? /\s/ : /,/).test(char)) { if (mark === ',' || out[out.length - 1]) out.push('') } else out[out.length - 1] += char
  }
  return out.map((part) => part.trim()).filter(Boolean)
}

/** `a:is(b, c) d` → `ab d`、`ac d` */
const spread = (selector) => {
  const from = selector.indexOf(':is(')
  if (from < 0) return [selector]
  let [depth, to] = [1, from + 4]
  while (depth && to < selector.length) { if (selector[to] === '(') depth += 1; if (selector[to] === ')') depth -= 1; to += 1 }
  const before = selector.slice(0, from)
  return split(selector.slice(from + 4, to - 1), ',').flatMap((one) => {
    // `.a:is(b)` 里的标签名没法接在后面，这种不展开
    if (/^[a-z]/i.test(one) && !/(^|[\s>+~])$/.test(before)) return []
    return spread(before + one + selector.slice(to))
  })
}

/** `100svh` → `calc(var(--vh, 1vh) * 100)` */
const older = (value) => value.replace(SMALL_UNIT, (_, count, kind, axis) => (axis === 'w' ? `${count}vw` : `calc(var(--${kind === 'd' ? 'dvh' : 'vh'}, 1vh) * ${count})`))

const inFrames = (rule) => rule.parent && rule.parent.type === 'atrule' && /keyframes$/.test(rule.parent.name)

const plugin = () => ({
  postcssPlugin: 'older-browsers',
  OnceExit(root, { AtRule, Rule, Declaration }) {
    root.walkDecls((decl) => {
      const sides = SIDES[decl.prop]
      if (sides) {
        const [a, b = a, c = a, d = b] = split(decl.value, ' ')
        const values = sides.length === 4 ? [a, b, c, d] : [a, b]
        decl.replaceWith(sides.map((prop, i) => new Declaration({ prop, value: values[i], important: decl.important, source: decl.source })))
      } else if (decl.prop === 'overflow' && decl.value === 'clip') {
        const before = decl.prev()
        if (!before || before.type !== 'decl' || before.prop !== 'overflow') decl.before({ prop: 'overflow', value: 'hidden', source: decl.source })
      }
    })

    root.walkRules((rule) => {
      if (rule[DONE] || inFrames(rule)) return
      rule[DONE] = true

      const [fresh, box] = [[], []]
      rule.each((node) => {
        if (node.type !== 'decl') return
        if (new RegExp(SMALL_UNIT.source).test(node.value)) fresh.push(node.clone())
        if (node.prop === 'aspect-ratio') box.push(node.value)
      })
      let last = rule
      const follow = (node) => { last.after(node); last = node }
      if (fresh.length) {
        rule.each((node) => { if (node.type === 'decl') node.value = older(node.value) })
        const own = new Rule({ selector: rule.selector, source: rule.source })
        own[DONE] = true
        own.append(fresh)
        const gate = new AtRule({ name: 'supports', params: '(height: 100svh)', source: rule.source })
        gate.append(own)
        follow(gate)
      }
      const ratio = /^(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+(?:\.\d+)?))?$/.exec(box[box.length - 1] ?? '')
      if (ratio && !/::?(?:before|after)/.test(rule.selector)) {
        const gate = new AtRule({ name: 'supports', params: 'not (aspect-ratio: 1)', source: rule.source })
        const each = (tail) => rule.selectors.map((one) => one + tail).join(', ')
        const prop = new Rule({ selector: each('::before'), source: rule.source })
        prop.append([['content', "''"], ['float', 'left'], ['width', '1px'], ['margin-left', '-1px'], ['padding-top', `${((Number(ratio[2] ?? 1) / Number(ratio[1])) * 100).toFixed(4).replace(/\.?0+$/, '')}%`]].map(([name, value]) => new Declaration({ prop: name, value, source: rule.source })))
        const clear = new Rule({ selector: each('::after'), source: rule.source })
        clear.append([['content', "''"], ['display', 'table'], ['clear', 'both']].map(([name, value]) => new Declaration({ prop: name, value, source: rule.source })))
        prop[DONE] = clear[DONE] = true
        gate.append([prop, clear])
        follow(gate)
      }

      if (!NEW_PSEUDO.test(rule.selector)) return
      const plain = rule.selectors.filter((one) => !NEW_PSEUDO.test(one))
      if (plain.length && plain.length < rule.selectors.length) {
        const copy = rule.clone({ selectors: plain })
        copy[DONE] = true
        rule.before(copy)
        rule.selectors = rule.selectors.filter((one) => NEW_PSEUDO.test(one))
      }
      const opened = rule.selectors.filter((one) => one.includes(':is(')).flatMap(spread).filter((one) => !NEW_PSEUDO.test(one))
      if (opened.length) {
        const copy = rule.clone({ selectors: opened })
        copy[DONE] = true
        rule.before(copy)
      }
    })
  },
})
plugin.postcss = true
module.exports = plugin
