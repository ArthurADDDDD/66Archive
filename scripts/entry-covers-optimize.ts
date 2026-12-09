/**
 * 为条目页的本地封面生成 AVIF / WebP 派生文件。
 *
 * 与 `scripts/gallery-images-optimize.ts` 同一套做法（同样的档位、同样的编码参数、
 * 同样按 mtime 跳过），只是换一批源图和一套命名。两处刻意没有合并成一个脚本：
 * 目录、命名规则和消费方都不同，凑在一起只会让两边都得读一遍才敢改。
 *
 * 为什么需要：`/e/*` 的封面是全站条目页的 LCP 元素，而 `lib/platforms.ts` 的
 * `proxyImage` 对 `/` 开头的地址直接原样返回、`proxyImageSrcSet` 返回 null——
 * 远程封面早就按显示宽度取图了，这 89 张本地封面却一直发原图。实测源图 88 张
 * 960px、1 张 1280px，中位 54,991 B，而它显示在 328 px（桌面侧栏）/ 92vw（手机）的框里。
 *
 * 实测 89 张合计：
 *
 *   原图 jpg   4,894,242 B
 *   w720 webp  2,161,522 B   avif 1,638,568 B
 *   w360 webp    894,262 B   avif   745,165 B
 *
 * 也就是 DPR 2 的手机每页省约 30.7 KB（webp）/ 36.6 KB（avif），DPR 1 桌面省约 45 KB。
 *
 * 派生文件和画廊那批一样**提交进仓库**：`<picture>` 的 `<source>` 一旦 404 是不会
 * 回落到 `<img>` 的，所以文件必须由仓库保证存在，不能指望构建时才现生成。
 * 脚本可以安全重复执行。
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const ROOT = process.cwd()
const COVERS_DIR = path.join(ROOT, 'public/images/covers')
/**
 * 大事件里用作封面的早期水友作品（`public/gallery/anniv_*`，jpg 与 png 都有）。
 * 原图最大 1.6 MB，显示时只有 112–224 px 宽；命名规则与条目封面相同，
 * 消费方同是 `lib/entry-covers.ts` 的 `entryCoverSources`。
 */
const ANNIV_DIR = path.join(ROOT, 'public/gallery')
export const WIDTHS = [360, 720] as const

type Format = {
  extension: 'avif' | 'webp'
  encode: (image: sharp.Sharp) => sharp.Sharp
}

export const FORMATS: Format[] = [
  { extension: 'avif', encode: (image) => image.avif({ quality: 50, effort: 4 }) },
  { extension: 'webp', encode: (image) => image.webp({ quality: 74, effort: 4 }) },
]

/** 目录不存在（新站还没有素材）按空处理。 */
async function listDir(dir: string): Promise<string[]> {
  try {
    return await fs.readdir(dir)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  }
}

async function upToDate(source: string, destination: string) {
  try {
    const [src, dest] = await Promise.all([fs.stat(source), fs.stat(destination)])
    return dest.mtimeMs >= src.mtimeMs
  } catch {
    return false
  }
}

async function main() {
  const covers = (await listDir(COVERS_DIR)).filter((name) => name.endsWith('.jpg')).sort()
  const anniv = (await listDir(ANNIV_DIR)).filter((name) => /^anniv_.+\.(jpg|png)$/i.test(name)).sort()
  const files = [
    ...covers.map((name) => ({ dir: COVERS_DIR, name })),
    ...anniv.map((name) => ({ dir: ANNIV_DIR, name })),
  ]
  let built = 0
  let reused = 0

  for (const { dir, name: filename } of files) {
    const source = path.join(dir, filename)
    const stem = filename.replace(/\.(jpg|png)$/i, '')

    for (const width of WIDTHS) {
      for (const format of FORMATS) {
        const destination = path.join(dir, `${stem}.w${width}.${format.extension}`)
        if (await upToDate(source, destination)) {
          reused++
          continue
        }

        const image = sharp(source).rotate().resize({ width, withoutEnlargement: true })
        await format.encode(image).toFile(destination)
        built++
      }
    }
  }

  const generated = [
    ...(await listDir(COVERS_DIR)).map((name) => path.join(COVERS_DIR, name)),
    ...(await listDir(ANNIV_DIR)).map((name) => path.join(ANNIV_DIR, name)),
  ].filter((file) => /\.w(360|720)\.(avif|webp)$/.test(file))
  const bytes = (await Promise.all(generated.map(async (file) => (await fs.stat(file)).size))).reduce((sum, size) => sum + size, 0)

  console.log(`条目封面 ${covers.length} 张、大事件水友作品 ${anniv.length} 张；新生成 ${built} 个，复用 ${reused} 个`)
  console.log(`现代格式派生文件：${generated.length} 个，共 ${(bytes / 1024 / 1024).toFixed(2)} MiB`)
}

/**
 * 只为一张封面生成四个派生文件（不按 mtime 判断，直接写）。
 * 给 `scripts/collection-followups.ts` 用：CI 刚检出的仓库里所有文件 mtime 相同，
 * 跑整套 main() 可能把已有派生文件重编码一遍，改动就越出了那一步允许的范围。
 */
export async function buildCoverVariants(source: string): Promise<string[]> {
  const stem = source.replace(/\.(jpg|png)$/i, '')
  const written: string[] = []
  for (const width of WIDTHS) {
    for (const format of FORMATS) {
      const destination = `${stem}.w${width}.${format.extension}`
      await format.encode(sharp(source).rotate().resize({ width, withoutEnlargement: true })).toFile(destination)
      written.push(destination)
    }
  }
  return written
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
}
