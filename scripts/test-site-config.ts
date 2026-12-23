/**
 * 站点配置守护：身份信息只许住在 src/config/，不许在代码里再写死一份。
 *
 *   npm run test:site-config
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { SITE_CONFIG } from '../src/config/site'
import resolveConfig from 'tailwindcss/resolveConfig'
import tailwindConfig from '../tailwind.config'

const root = path.resolve(__dirname, '..')
/**
 * 禁用字面值全部从配置推导：换了配置，守护的就是新站的身份，不会停留在旧站名上。
 * 这些值只许在 src/config/ 里出现；代码里要用就 import 对应的具名常量。
 */
const FORBIDDEN = [
  SITE_CONFIG.siteName,
  SITE_CONFIG.fallbackOrigin,
  SITE_CONFIG.streamerName,
  SITE_CONFIG.douyuRoomId,
  SITE_CONFIG.roomHost,
]
/** 色值字面值：改读 eraColors / palette。写在 CSS 或 Tailwind 任意值类名里的（编译期静态串）列在白名单里。 */
const COLOR_LITERALS = [...Object.values(SITE_CONFIG.eraColors), SITE_CONFIG.palette.base, SITE_CONFIG.palette.today]

/** 内容包文件：整份随主播替换，里面的站名属于文案本身。 */
const CONTENT_PACK = new Set([
  'src/lib/narrative.ts',
  'src/lib/site-copy.ts',
  'src/lib/gap-notes.ts',
  'src/lib/gallery-feature-video.ts',
  'src/lib/gallery-feature-video-credits.ts',
  'src/lib/story-years.ts',
  'src/lib/curated-update-history.ts',
  'src/lib/site-updates.ts',
])

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((item) => {
    const full = path.join(dir, item.name)
    if (item.isDirectory()) return walk(full)
    return /\.(ts|tsx|js|jsx|mjs|css|json)$/.test(item.name) ? [full] : []
  })
}

/** 去掉注释（行注释与块注释的行）：说明文字里提到色值或站名不算写死。 */
function stripComments(text: string): string {
  return text
    .split('\n')
    .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
    .map((line) => line.replace(/\s\/\/ .*$/, '').replace(/\/\*.*?\*\//g, ''))
    .join('\n')
}

/** 允许保留色值字面值的文件：编译期必须是静态字符串的地方（CSS、Tailwind 任意值类名）。 */
const COLOR_ALLOWED_FILES = new Set(['src/app/globals.css'])

const offenders: string[] = []
const colorOffenders: string[] = []
for (const file of walk(path.join(root, 'src'))) {
  const rel = path.relative(root, file).split(path.sep).join('/')
  if (rel.startsWith('src/config/')) continue
  const text = fs.readFileSync(file, 'utf8')
  if (!CONTENT_PACK.has(rel)) {
    // 注释里的说明不算；`door-156277` 这类稳定 id 是已发布的链接与后台覆盖层的引用，不能随配置改
    const code = stripComments(text).replaceAll(`door-${SITE_CONFIG.douyuRoomId}`, '')
    for (const literal of FORBIDDEN) {
      if (code.includes(literal)) offenders.push(`${rel}: ${literal}`)
    }
  }
  if (COLOR_ALLOWED_FILES.has(rel)) continue
  for (const line of stripComments(text).split('\n')) {
    for (const color of COLOR_LITERALS) {
      if (!line.toLowerCase().includes(color.toLowerCase())) continue
      // 行内每一处命中都必须是 Tailwind 任意值类名；其余写法要改读配置
      const rest = line.replace(new RegExp(`\\[${color}\\]`, 'gi'), '')
      if (rest.toLowerCase().includes(color.toLowerCase())) colorOffenders.push(`${rel}: ${color}`)
    }
  }
}
assert.deepEqual(offenders, [], `这些文件写死了站名/域名/主播名/房间号/平台域名，应改读 src/config/site：\n${offenders.join('\n')}`)
assert.deepEqual(colorOffenders, [], `这些文件写死了配置里的色值，应改读 eraColors / palette（CSS 与 Tailwind 任意值类名除外）：\n${colorOffenders.join('\n')}`)

const manifest = JSON.parse(fs.readFileSync(path.join(root, 'public/manifest.json'), 'utf8'))
assert.equal(manifest.name, SITE_CONFIG.siteName)
assert.equal(manifest.short_name, SITE_CONFIG.siteName)
assert.equal(manifest.description, SITE_CONFIG.manifestDescription)
assert.equal(manifest.theme_color, SITE_CONFIG.themeColor)
assert.equal(manifest.background_color, SITE_CONFIG.themeColor)

const sw = fs.readFileSync(path.join(root, 'public/sw.js'), 'utf8')
assert.ok(sw.includes(`|| '${SITE_CONFIG.siteName}'`), 'sw.js 的通知兜底标题应等于站名')
assert.ok(sw.includes(`const ROOM_HOST = '${SITE_CONFIG.roomHost}'`), 'sw.js 的直播间域名白名单应等于配置的 roomHost')

assert.ok(SITE_CONFIG.fallbackOrigin.startsWith('https://') && !SITE_CONFIG.fallbackOrigin.endsWith('/'))
assert.ok(SITE_CONFIG.fallbackOrigin.endsWith(SITE_CONFIG.siteHost))
assert.equal(SITE_CONFIG.avatars.length, 3)
assert.deepEqual(SITE_CONFIG.eras.map((era) => era.id), ['video', 'douyu', 'douyin'])

/**
 * 后台生成数据快照时，用它自己的 tsx 直接 import 下面这几个公开模块（见后台仓 scripts/import-dataset.ts）。
 * 那边的 @/ 指向后台自己的 src，所以从这些入口能走到的文件只许用相对路径 import，
 * 否则后台 CI 报 Cannot find module '@/…'，任何后台发版都卡住。
 */
const ADMIN_LOADED_MODULES = [
  'src/lib/data.ts',
  'src/lib/gallery.ts',
  'src/lib/gallery-photos-manifest.ts',
  'src/lib/narrative.ts',
  'src/lib/highlight-extras.ts',
  'src/lib/site-copy.ts',
  'src/lib/share-cards.ts',
]
const IMPORT_SPEC = /(?:import|export)[^'"]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g
function resolveRelative(from: string, spec: string): string | null {
  const base = path.normalize(path.join(path.dirname(from), spec))
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts')]) {
    if (fs.existsSync(path.join(root, candidate)) && fs.statSync(path.join(root, candidate)).isFile()) return candidate
  }
  return null
}
const aliasImports: string[] = []
const visited = new Set<string>()
const pending = ADMIN_LOADED_MODULES.filter((file) => fs.existsSync(path.join(root, file)))
while (pending.length > 0) {
  const file = pending.pop() as string
  if (visited.has(file) || !/\.tsx?$/.test(file)) continue
  visited.add(file)
  const source = fs.readFileSync(path.join(root, file), 'utf8')
  for (const match of source.matchAll(IMPORT_SPEC)) {
    const spec = match[1] ?? match[2]
    if (spec.startsWith('@/')) aliasImports.push(`${file} → ${spec}`)
    else if (spec.startsWith('.')) {
      const next = resolveRelative(file, spec)
      if (next) pending.push(next.split(path.sep).join('/'))
    }
  }
}
assert.deepEqual(aliasImports, [], `后台会直接加载的模块里不能用 @/ 别名：\n${aliasImports.join('\n')}`)
assert.ok(visited.has('src/lib/narrative.ts') && visited.has('src/config/site.ts'), '应当走到 narrative 与站点配置')

// 防止响应式字号（sm:text-base）重新把正文染成背景色。
const theme = resolveConfig(tailwindConfig).theme
assert.ok(theme.fontSize.base, 'text-base 必须仍然是标准字号')
assert.equal(theme.textColor.base, undefined, 'text-base 不得同时生成深色文字')
const token = (name: string) => `rgb(var(--c-${name}) / <alpha-value>)`
assert.equal(theme.textColor['on-light'], token('base'), '亮色按钮的深字必须跟随站点色板')
assert.equal(theme.backgroundColor.base, token('base'), 'bg-base 必须跟随站点色板')
assert.equal(theme.textColor.ink, token('ink'), '正文颜色必须跟随站点色板')
// 样式表里的变量与 site.ts 的 hex 是同一份颜色：主题色、PWA、分享图用 hex，页面用变量，两边不能各走各的。
const cssColors = fs.readFileSync('src/app/globals.css', 'utf8')
for (const [name, hex] of [...Object.entries(SITE_CONFIG.palette), ...Object.entries(SITE_CONFIG.eraColors)]) {
  const triple = cssColors.match(new RegExp(`--c-${name}: (\\d+) (\\d+) (\\d+);`))
  if (!triple) continue
  const fromCss = `#${triple.slice(1).map((value) => Number(value).toString(16).padStart(2, '0')).join('')}`
  assert.equal(fromCss, hex.toLowerCase(), `globals.css 的 --c-${name} 与 site.ts 对不上`)
}

console.log('site config ok')
