import { archiveManifest, archiveShard } from '@/lib/archive-data-url'
import { shardFileName } from '@/lib/archive-shards'

export const dynamic = 'force-static'
export const dynamicParams = false

/**
 * 录播室载荷的按年分片（设计见 `lib/archive-shards.ts`）。
 *
 * 参数值直接带 `.json` 后缀（`2016.json`），静态导出后就是 `out/archive-data/2016.json`
 * 这个真实文件，由线上现成的静态 location 服务，不需要任何新的 nginx 规则。
 */
export function generateStaticParams() {
  return archiveManifest().shards.map((shard) => ({ year: shardFileName(shard.year) }))
}

export async function GET(_request: Request, { params }: { params: Promise<{ year: string }> }) {
  const { year } = await params
  const shard = archiveShard(Number(year.replace(/\.json$/, '')))
  if (!shard) return new Response('Not found', { status: 404 })
  return Response.json(shard)
}
