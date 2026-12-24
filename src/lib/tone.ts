import { eraColors, eraTone, palette } from '../config/site'

/**
 * 把数据里存的色值换成对应的 CSS 变量，配色只在 globals.css 改一处。
 *
 * 叙事数据和后台「三幕」里存的是 hex（后台表单只收 #RRGGBB）。认得出来的换成对应变量，认不出来的（后台自己挑的新颜色）原样返回。
 * 旧值也认：后台内容库里存的还是改版前那一组。
 */
const KNOWN: Record<string, string> = {
  [eraColors.video.toUpperCase()]: eraTone.video,
  [eraColors.live.toUpperCase()]: eraTone.live,
  [eraColors.douyin.toUpperCase()]: eraTone.douyin,
  [palette.today.toUpperCase()]: eraTone.today,
  // 改版前的同一组语义色
  '#E0A244': eraTone.video,
  '#5BC8E8': eraTone.live,
  '#FF6B75': eraTone.douyin,
  '#E5568A': eraTone.today,
  '#A78BFA': eraTone.violet,
  // 平台品牌色（lib/platforms.ts）：在浅底上直接当文字色看不清
  '#3AA0FF': 'var(--pf-youku)',
  '#FB7299': 'var(--pf-bilibili)',
  '#FF3B30': 'var(--pf-youtube)',
  '#FF7E00': 'var(--pf-douyu)',
  '#25F4EE': 'var(--pf-douyin)',
  '#FD4C5C': 'var(--pf-acfun)',
}

export function tone(color: string): string {
  return KNOWN[color.toUpperCase()] ?? color
}

/** 成品色变量背后那个三元组变量叫什么（globals.css 里 `--era-video: rgb(var(--c-video))` 这样一对一对的） */
const TRIPLET: Record<string, string> = { 'era-unknown': 'faint' }
const triplet = (name: string) => `--c-${TRIPLET[name] ?? name.replace(/^(era|tone)-/, '')}`

/**
 * 半透明的同色：`tint(color, 12)` = 12% 不透明度。hex 与 CSS 变量都能用。
 * 不用 `color-mix()`：Chromium 111、iOS 16.2 才认得，微信和 360 里还有不少更旧的，整条颜色会没掉。
 */
export function tint(color: string, percent: number): string {
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color)
  if (hex) return `rgb(${hex.slice(1).map((part) => parseInt(part, 16)).join(' ')} / ${percent}%)`
  const named = /^var\(--((?:era|tone|game|pf)-[\w-]+)\)$/.exec(color)
  if (named) return `rgb(var(${triplet(named[1])}) / ${percent}%)`
  const spaced = /^rgb\(([^/]+)\)$/.exec(color)
  if (spaced) return `rgb(${spaced[1]} / ${percent}%)`
  return `color-mix(in srgb, ${color} ${percent}%, transparent)`
}
