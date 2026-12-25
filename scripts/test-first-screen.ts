/**
 * 首页第一屏在桌面宽度下要整个放得下，不能把对话框底下切掉。
 * 直接读 globals.css 里的媒体查询，把每一种窗口的高度加一遍。
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const css = readFileSync(path.join(process.cwd(), 'src/app/globals.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const MAIL = 93 // 订阅框那一列有多高，名字再小这一排也不会更矮
const GAP = 8
const CARD = 188 // 对话框连边
const ROAD = 77 // 路有几格高，见 .walk 的 --tall

type Rule = { minW: number; maxW: number; minH: number; maxH: number; u?: number; logo?: number; pad?: number; nav?: number }
const px = (value: string) => (value.endsWith('rem') ? parseFloat(value) * 16 : parseFloat(value))
const rules: Rule[] = []
for (const [, query, body] of css.matchAll(/@media ([^{]+)\{((?:[^{}]+\{[^{}]*\})+)\s*\}/g)) {
  if (/pointer|orientation|prefers|hover/.test(query)) continue
  const bound = (name: string, none: number) => Number(query.match(new RegExp(`${name}: ([\\d.]+)px`))?.[1] ?? none)
  const rule: Rule = { minW: bound('min-width', 0), maxW: bound('max-width', Infinity), minH: bound('min-height', 0), maxH: bound('max-height', Infinity) }
  const u = body.match(/\.home-stage \{[^}]*--u: ([\d.]+px)/)
  const logo = body.match(/(?:^|\s)\.home-logo \{[^}]*font-size: ([\d.]+rem)/)
  const top = body.match(/\.home-dock > div \{[^}]*padding-top: ([\d.]+rem)[^}]*padding-bottom: ([\d.]+rem)/)
  const head = body.match(/\.home-head\.home-head \{[^}]*padding-top: ([\d.]+rem)[^}]*padding-bottom: ([\d.]+rem)/)
  if (u) rule.u = px(u[1])
  if (head) rule.nav = 44 + px(head[1]) + px(head[2])
  if (logo) rule.logo = px(logo[1])
  if (top) rule.pad = px(top[1]) + px(top[2])
  if (u || logo || top || head) rules.push(rule)
}

const tall = (w: number, h: number) => {
  let u = 3
  let logo = 96
  let pad = 44
  let nav = 84
  for (const rule of rules) {
    if (w < rule.minW || w > rule.maxW || h < rule.minH || h > rule.maxH) continue
    u = rule.u ?? u
    logo = rule.logo ?? logo
    pad = rule.pad ?? pad
    nav = rule.nav ?? nav
  }
  return { u, logo, height: nav + Math.max(logo, MAIL) + GAP + u * ROAD + CARD + pad }
}

for (const w of [1024, 1280, 1440, 1512, 1728, 1920, 2560]) {
  for (let h = 600; h <= 1500; h += 1) {
    const { u, logo, height } = tall(w, h)
    assert.ok(height <= h, `${w}×${h} 的窗口放不下第一屏：要 ${height}（路 ${u}px 一格，名字 ${logo}px）`)
    assert.equal(logo % 12, 0, `名字 ${logo}px 不是 12 的倍数，像素字会糊`)
  }
}
assert.equal(tall(1512, 863).u, 5)
console.log(`first screen: ${rules.length} 档，1024 宽以上、600 高以上的窗口都放得下`)
