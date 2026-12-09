/**
 * 站点配置守护：身份信息只许住在 src/config/，不许在代码里再写死一份。
 *
 *   npm run test:site-config
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { SITE_CONFIG } from '../src/config/site'

const root = path.resolve(__dirname, '..')
const FORBIDDEN = ['女流档案馆', 'https://nvliu.wiki']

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

const offenders: string[] = []
for (const file of walk(path.join(root, 'src'))) {
  const rel = path.relative(root, file).split(path.sep).join('/')
  if (rel.startsWith('src/config/') || CONTENT_PACK.has(rel)) continue
  const text = fs.readFileSync(file, 'utf8')
  for (const literal of FORBIDDEN) {
    if (text.includes(literal)) offenders.push(`${rel}: ${literal}`)
  }
}
assert.deepEqual(offenders, [], `这些文件写死了站名/域名，应改读 src/config/site：\n${offenders.join('\n')}`)

const manifest = JSON.parse(fs.readFileSync(path.join(root, 'public/manifest.json'), 'utf8'))
assert.equal(manifest.name, SITE_CONFIG.siteName)
assert.equal(manifest.short_name, SITE_CONFIG.siteName)
assert.equal(manifest.description, SITE_CONFIG.manifestDescription)
assert.equal(manifest.theme_color, SITE_CONFIG.themeColor)
assert.equal(manifest.background_color, SITE_CONFIG.themeColor)

const sw = fs.readFileSync(path.join(root, 'public/sw.js'), 'utf8')
assert.ok(sw.includes(`|| '${SITE_CONFIG.siteName}'`), 'sw.js 的通知兜底标题应等于站名')

assert.ok(SITE_CONFIG.fallbackOrigin.startsWith('https://') && !SITE_CONFIG.fallbackOrigin.endsWith('/'))
assert.ok(SITE_CONFIG.fallbackOrigin.endsWith(SITE_CONFIG.siteHost))
assert.equal(SITE_CONFIG.avatars.length, 3)
assert.deepEqual(SITE_CONFIG.eras.map((era) => era.id), ['video', 'douyu', 'douyin'])

console.log('site config ok')
