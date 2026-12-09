/**
 * Generate site identity icons from the same portrait as the browser favicon.
 * Do NOT overwrite public/icons/icon-192.png: that is the bell used by Web Push.
 *
 * The PNGs are deterministic build artifacts (ignored by git) and are generated
 * before Next dev/build, so Android/iOS never fall back to the notification bell.
 */
import sharp from 'sharp'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

// 站点配置（src/config/site.ts）是 .ts，纯 Node 脚本不能 import，所以按行读取。
const siteSource = await readFile(new URL('../../src/config/site.ts', import.meta.url), 'utf8')
function siteConst(name) {
  const match = siteSource.match(new RegExp(`^export const ${name} = '([^'\\n]*)'$`, 'm'))
  if (!match) throw new Error(`src/config/site.ts 里找不到单行字符串常量 ${name}`)
  return match[1]
}
// 站点图标取头像轮换的第一张
const avatarSrc = siteSource.match(/^\s*\{ src: '([^']+)'/m)?.[1]
if (!avatarSrc) throw new Error('src/config/site.ts 的 avatars 里找不到第一项的 src')
const portrait = fileURLToPath(new URL(`../../public${avatarSrc}`, import.meta.url))
const output = fileURLToPath(new URL('../../public/icons/', import.meta.url))
const publicRoot = fileURLToPath(new URL('../../public/', import.meta.url))
const crop = { fit: 'cover', position: sharp.strategy.attention }

await mkdir(output, { recursive: true })

for (const size of [192, 512]) {
  await sharp(portrait)
    .rotate()
    .resize(size, size, crop)
    .png()
    .toFile(`${output}/site-${size}.png`)
}

// Apple rounds its home-screen icons. Keep the full portrait in a square PNG.
await sharp(portrait)
  .rotate()
  .resize(180, 180, crop)
  .png()
  .toFile(`${output}/site-apple-touch-icon.png`)

// iOS 与不少客户端（含收藏夹、聊天软件抓预览）不读 <link>，直接探测站点根目录的固定路径，
// 此前这几个地址一直 404。内容与上面那份完全相同。
for (const name of ['apple-touch-icon.png', 'apple-touch-icon-precomposed.png']) {
  await sharp(portrait).rotate().resize(180, 180, crop).png().toFile(`${publicRoot}/${name}`)
}

// /favicon.ico：ICO 容器里直接嵌 PNG（Vista 起所有浏览器都认），16 与 32 两档。
const icoSizes = [16, 32]
const icoImages = await Promise.all(icoSizes.map((size) => sharp(portrait).rotate().resize(size, size, crop).png().toBuffer()))
const icoHeader = Buffer.alloc(6 + 16 * icoImages.length)
icoHeader.writeUInt16LE(0, 0)
icoHeader.writeUInt16LE(1, 2)
icoHeader.writeUInt16LE(icoImages.length, 4)
let icoOffset = icoHeader.length
icoImages.forEach((image, index) => {
  const entry = 6 + 16 * index
  icoHeader.writeUInt8(icoSizes[index], entry)
  icoHeader.writeUInt8(icoSizes[index], entry + 1)
  icoHeader.writeUInt16LE(1, entry + 4)
  icoHeader.writeUInt16LE(32, entry + 6)
  icoHeader.writeUInt32LE(image.length, entry + 8)
  icoHeader.writeUInt32LE(icoOffset, entry + 12)
  icoOffset += image.length
})
await writeFile(`${publicRoot}/favicon.ico`, Buffer.concat([icoHeader, ...icoImages]))

// The Android maskable icon needs its important artwork inside the central
// 80% safe area. A circular crop keeps the portrait away from system masks.
const innerSize = 360
const inner = await sharp(portrait)
  .rotate()
  .resize(innerSize, innerSize, crop)
  .png()
  .toBuffer()
const mask = Buffer.from(`<svg width="${innerSize}" height="${innerSize}" xmlns="http://www.w3.org/2000/svg"><circle cx="${innerSize / 2}" cy="${innerSize / 2}" r="${innerSize / 2}" fill="#fff"/></svg>`)
const circularPortrait = await sharp(inner)
  .composite([{ input: mask, blend: 'dest-in' }])
  .png()
  .toBuffer()
await sharp({ create: { width: 512, height: 512, channels: 4, background: siteConst('themeColor') } })
  .composite([{ input: circularPortrait, left: 76, top: 76 }])
  .png()
  .toFile(`${output}/site-maskable-512.png`)

// ---------------------------------------------------------------------------
// manifest.json 与 sw.js 里的站名/主题色来自 src/config/site.ts。纯 Node 脚本不能 import .ts，
// 所以按行读取其中三个单行字符串常量。内容没变就不写盘，避免无谓的文件时间戳变动。
// ---------------------------------------------------------------------------
const site = {
  siteName: siteConst('siteName'),
  manifestDescription: siteConst('manifestDescription'),
  themeColor: siteConst('themeColor'),
  roomHost: siteConst('roomHost'),
}

async function rewrite(file, transform) {
  const before = await readFile(file, 'utf8')
  const after = transform(before)
  if (after !== before) await writeFile(file, after)
}
await rewrite(`${publicRoot}/manifest.json`, (text) => {
  const manifest = JSON.parse(text)
  manifest.name = site.siteName
  manifest.short_name = site.siteName
  manifest.description = site.manifestDescription
  manifest.background_color = site.themeColor
  manifest.theme_color = site.themeColor
  return `${JSON.stringify(manifest, null, 2)}\n`
})

await rewrite(`${publicRoot}/sw.js`, (text) =>
  text
    .replace(/^ \* .+ · 开播浏览器通知 service worker\./m, ` * ${site.siteName} · 开播浏览器通知 service worker.`)
    .replace(/(text\(data\.title, 60\) \|\| )'[^']*'/, `$1'${site.siteName}'`)
    .replace(/^const ROOM_HOST = '[^']*'/m, `const ROOM_HOST = '${site.roomHost}'`),
)
