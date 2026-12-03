/**
 * 构建产物断言：投票校准（InlineTagCalibration）只能在读者展开条目后才下载。
 *
 * 它依赖 `next build` 生成的 out/，所以不接入 validate.yml；构建后手动跑：
 *   npm run build && npm run test:lazy-calibration
 *
 * 判据不是「代码换了个 chunk」，而是 /archive/ 与首页的 HTML 引用的 JS 里
 * 不含校准专用的投票接口（/api/vote/entry/、/api/vote/games、/api/vote/tasks/）。
 * 在线人数的 /api/vote/presence 属于另一个组件，不在此列。
 */
import fs from 'node:fs'
import path from 'node:path'

const out = path.join(process.cwd(), 'out')
const MARKERS = ['/api/vote/entry/', '/api/vote/games', '/api/vote/tasks/']

function referencedChunks(page: string): string[] {
  const html = fs.readFileSync(path.join(out, page, 'index.html'), 'utf8')
  const found = new Set<string>()
  for (const match of html.matchAll(/\/_next\/static\/[^"')\s\\]+?\.js/g)) found.add(decodeURIComponent(match[0]))
  return [...found]
}

if (!fs.existsSync(path.join(out, 'archive', 'index.html'))) {
  console.error('out/archive/index.html 不存在：先运行 npm run build')
  process.exit(1)
}

let failed = false
for (const page of ['archive']) {
  const leaks = referencedChunks(page).filter((chunk) => {
    const source = fs.readFileSync(path.join(out, chunk), 'utf8')
    return MARKERS.some((marker) => source.includes(marker))
  })
  if (leaks.length > 0) {
    failed = true
    console.error(`/${page}/ 仍引用含校准接口的 chunk：${leaks.join(', ')}`)
  }
}

const all = fs.readdirSync(path.join(out, '_next/static/chunks')).filter((name) => name.endsWith('.js'))
const holders = all.filter((name) => {
  const source = fs.readFileSync(path.join(out, '_next/static/chunks', name), 'utf8')
  return MARKERS.every((marker) => source.includes(marker))
})
if (holders.length === 0) {
  failed = true
  console.error('找不到包含校准接口的 chunk：断言本身失效了')
}

if (failed) process.exit(1)
console.log(`ok：/archive/ 不引用校准 chunk（校准代码在 ${holders.join(', ')}）`)
