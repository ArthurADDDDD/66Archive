'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { fetchGalleryAdditions } from '@/lib/gallery-additions'
import { galleryPhotoLabel } from '@/lib/gallery-photos'
import { StatsSection } from './StatsSection'
import { useCopyBlock } from './LiveContentProvider'
import { SiteText } from './SiteText'

/**
 * 「水友们最爱看」——站内内容被点开次数的全期排行。
 *
 * 三件事值得先说清楚：
 *
 * 1. **数据在运行期拉，不烤进静态页。** 站点是静态导出的，排行每天都在变，
 *    所以和其他实时内容一样：首屏什么都不画，拿到数据再补上。接口不可用就
 *    退回一行说明，绝不让数据页因为一个次要板块而空一块。
 * 2. **接口读不到才整节不渲染；读到了但还没数据，照常出现。** 内容服务不可用时
 *    页面上不该留一个「一个问题」的空标题——那看起来像坏了。但「通了只是还没
 *    累计到点击」和「功能压根没上线」在页面上必须看得出区别，否则每次都要上服务器
 *    才知道是哪种。这也是这一节把小节外壳一起画在客户端的原因。
 * 3. **接口只回 ID 和次数。** 标题由构建期生成的静态索引解析
 *    （scripts/popular-index-build.ts）。索引没加载出来时退回显示 ID，
 *    链接照样能点——宁可标题难看，也不要一条都不显示。
 * 4. **这里的链接也上报 content.open。** 早先刻意不报，怕排行自己喂自己：排进
 *    前十 → 更多人从这里点 → 排得更前。但那样一来榜单就漏掉了一整类真实点击，
 *    「从榜单点进去的人有多少」也永远看不见。现在改成照常上报——正反馈的风险
 *    仍然存在，靠 TOP_N 只有十条、且这一节位于数据页较靠后的位置来限制，真出现
 *    某条被榜单本身推上去的迹象时再考虑分开记一个来源维度。
 */

const CONTENT_ORIGIN = (process.env.NEXT_PUBLIC_CONTENT_ORIGIN ?? '').replace(/\/$/, '')
const REQUEST_TIMEOUT_MS = 4000
const GALLERY_LABEL_WAIT_MS = 1500
export const TOP_N = 10
/**
 * 向接口多要一些：没有来源的记录要从榜单里滤掉（标题索引里带 `x`），
 * 只取十条的话滤完可能不满十条。20 是后台 POPULAR_LIMIT_MAX。
 */
const FETCH_N = 20

type PopularKind = 'entry' | 'game' | 'series' | 'gallery'
type PopularItem = { targetKey: string; kind: PopularKind; id: string; count: number }
type PopularResponse = {
  countedSince?: string
  totalOpens?: number
  items?: PopularItem[]
}
type LabelIndex = Record<string, { t?: string; d?: string; x?: 1 } | undefined>

const KIND_LABEL: Record<PopularKind, string> = { entry: '记录', game: '游戏', series: '节目', gallery: '画廊' }

/**
 * 榜单一行点进去的地址。画廊照片直达那一张：`/gallery/?photo=<id>` 与条目页
 * 「这一天的照片」同一个入口，画廊页挂载后打开灯箱（纪念版里没有就切到全量版再开）。
 * 早先只给 `/gallery/`，点进去落在画廊首页，还得自己再找一遍那张照片。
 */
export function hrefFor(item: Pick<PopularItem, 'kind' | 'id'>): string {
  if (item.kind === 'entry') return `/e/${item.id}/`
  if (item.kind === 'game') return `/games/${item.id}/`
  if (item.kind === 'series') return `/series/${item.id}/`
  return `/gallery/?photo=${encodeURIComponent(item.id)}`
}

async function fetchJson<T>(url: string): Promise<T | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const response = await fetch(url, { signal: controller.signal, credentials: 'omit' })
    if (!response.ok) return null
    return (await response.json()) as T
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

function isPopularItem(value: unknown): value is PopularItem {
  const item = value as PopularItem | undefined
  return Boolean(
    item &&
    typeof item.targetKey === 'string' &&
    typeof item.id === 'string' &&
    typeof item.count === 'number' &&
    item.count > 0 &&
    (item.kind === 'entry' || item.kind === 'game' || item.kind === 'series' || item.kind === 'gallery'),
  )
}

/**
 * 接口数据 → 可展示的排行：滤掉不合规的项，再按次数从高到低排（同次数保持接口顺序）。
 *
 * 后台本该已经排好，这里仍在客户端再排一次：2026-12 发现后台曾按次数的**文字**排序
 * （61 次排在 7 次之后），前台照单全收，榜单就一直是错的。客户端补一道数值排序，
 * 后台再出这类问题时至少拿到的这批是对的。（挤出前 N 的项前台补不回来，那只能在后台修。）
 */
export function rankPopularItems(items: unknown[]): PopularItem[] {
  return items.filter(isPopularItem).sort((a, b) => b.count - a.count)
}

/**
 * 补上构建期索引里没有的画廊标题。
 *
 * 画廊是唯一会在两次部署之间长出新内容的一类：新收的照片由内容服务在运行时并进
 * 画廊页（见 gallery-additions），而标题索引是构建期的产物——一张昨天刚收进来的
 * 照片今天就能被点上榜，索引里却查无此人，排行只好显示它的 ID。
 *
 * 条目 / 游戏 / 节目没有这个问题：它们的数据在公开仓里，多一条就意味着一次重新
 * 构建，索引跟着一起重生成。
 *
 * 只在真的缺的时候才拉：榜单里没有画廊、或者都认得，就不该为此多发一个请求。
 * 拉取失败照旧什么都不做——退回显示 ID 也比整节消失好。
 */
async function fillRuntimeGalleryLabels(
  ranked: PopularItem[],
  indexed: LabelIndex,
  cancelled: () => boolean,
  setLabels: (update: (current: LabelIndex) => LabelIndex) => void,
) {
  const missing = ranked.some((item) => item.kind === 'gallery' && !indexed[item.targetKey]?.t)
  if (!missing) return
  const additions = await fetchGalleryAdditions()
  if (cancelled() || additions.length === 0) return
  setLabels((current) => {
    const merged = { ...current }
    for (const photo of additions) {
      const key = `gallery:${photo.id}`
      if (merged[key]?.t) continue
      merged[key] = { t: galleryPhotoLabel(photo), ...(photo.date ? { d: photo.date } : {}) }
    }
    return merged
  })
}

/**
 * 加载占位：TOP_N 行骨架，每行的结构与就绪态一行一一对应（标题行 + mt-1.5 的条形行），
 * 文字位置用不可见的不换行空格撑出同样的行高，这样两种状态的高度由同一套字号决定，
 * 不靠写死的像素。不含任何可读文字，对辅助技术整体隐藏。
 */
export function PopularSkeleton() {
  return (
    <div aria-hidden="true" aria-busy="true" data-popular-skeleton="">
      <ol className="space-y-3">
        {Array.from({ length: TOP_N }, (_, index) => (
          <li key={index} data-popular-skeleton-row="">
            <div className="flex items-baseline gap-3">
              <span className="w-6 shrink-0 text-meta">&nbsp;</span>
              <span className="min-w-0 flex-1 text-body">
                <span className="inline-block h-[1em] w-2/3 max-w-[24rem] rounded bg-raised align-middle motion-safe:animate-pulse" />
              </span>
              <span className="shrink-0 text-control font-semibold">&nbsp;</span>
            </div>
            <div className="mt-1.5 flex items-center gap-3 pl-9">
              <span className="w-[6.5rem] shrink-0 text-meta">&nbsp;</span>
              <span className="h-[6px] min-w-0 flex-1 overflow-hidden rounded-control bg-raised" />
            </div>
          </li>
        ))}
      </ol>
      {/* 就绪态末尾那行「统计自……」的位置 */}
      <p className="mt-6 text-meta">&nbsp;</p>
    </div>
  )
}

export function PopularContent({
  questionId,
  fallback,
  accent,
  legend,
  labelIndexUrl,
}: {
  questionId: string
  /** 后台把标题清空时用它——空标题看起来像渲染坏了，不像「有人清空了一个字段」。 */
  fallback: string
  accent: string
  legend: React.ReactNode
  /**
   * 标题索引的地址，由服务端带版本号传下来（见 `lib/popular-index-url.ts`）。
   * **不要在这里写死路径**：那样发布之后边缘可能还发着上一版索引，新条目会显示成裸 ID。
   */
  labelIndexUrl: string
}) {
  const question = useCopyBlock('pages', questionId).title || fallback
  const [state, setState] = useState<'loading' | 'ready' | 'unavailable'>('loading')
  const [items, setItems] = useState<PopularItem[]>([])
  const [countedSince, setCountedSince] = useState<string | null>(null)
  const [totalOpens, setTotalOpens] = useState<number | null>(null)
  const [labels, setLabels] = useState<LabelIndex>({})

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const data = await fetchJson<PopularResponse>(`${CONTENT_ORIGIN}/api/content/popular?limit=${FETCH_N}`)
      if (cancelled) return
      if (!data || !Array.isArray(data.items)) {
        setState('unavailable')
        return
      }
      const candidates = rankPopularItems(data.items)
      setCountedSince(typeof data.countedSince === 'string' ? data.countedSince : null)
      setTotalOpens(typeof data.totalOpens === 'number' ? data.totalOpens : null)
      if (candidates.length === 0) {
        setState('ready')
        return
      }
      // 标题没到齐之前一直是占位：先画出来的话，读者会看到一排内部编号闪一下再变成标题。
      // 标题索引只在真的有排行时才去取：没有榜单就没必要下载整本目录。
      const index = await fetchJson<{ items?: LabelIndex }>(labelIndexUrl)
      if (cancelled) return
      const indexed = index?.items ?? {}
      if (index?.items) setLabels(indexed)
      const ranked = candidates.filter((item) => !indexed[item.targetKey]?.x).slice(0, TOP_N)
      setItems(ranked)
      // 新照片的标题最多等这么久：那次请求自己没有时限，不能让整张榜单陪它一直占位。
      await Promise.race([
        fillRuntimeGalleryLabels(ranked, indexed, () => cancelled, setLabels),
        new Promise((resolve) => setTimeout(resolve, GALLERY_LABEL_WAIT_MS)),
      ])
      if (!cancelled) setState('ready')
    })()
    return () => {
      cancelled = true
    }
    // 地址在一次构建里是常量，列出来只是让依赖检查闭合，不会真的重跑。
  }, [labelIndexUrl])

  // 接口根本读不到才整节不渲染：内容服务不可用不能让数据页空一块，
  // 也不该在页面上立一个「一个问题」的空标题。
  if (state === 'unavailable') return null

  // 加载中画与就绪态同高的占位。这一节在数据页最前，若加载中不占位，数据回来
  // 时下面所有小节会被整体挤下去（布局偏移）。占位不写任何文字。
  if (state === 'loading') {
    return (
      <StatsSection question={question} accent={accent} legend={legend}>
        <PopularSkeleton />
      </StatsSection>
    )
  }

  // 接口通、只是还没累计到点击——这一节照常出现，只是把话说明白。
  // 空榜单和「功能没上线」看起来一模一样，分不清的话每次都要去查一遍服务器。
  if (items.length === 0) {
    return (
      <StatsSection question={question} accent={accent} legend={legend}>
        <p className="measure-body text-body text-muted">
          <SiteText id="stats-popular-empty" />
        </p>
        {countedSince && (
          <p className="mt-6 text-meta text-faint tnum">统计自 {countedSince.slice(0, 10)}</p>
        )}
      </StatsSection>
    )
  }

  const max = Math.max(...items.map((item) => item.count))

  return (
    <StatsSection question={question} accent={accent} legend={legend}>
      <ol className="space-y-3">
        {items.map((item, index) => {
          const label = labels[item.targetKey]
          const title = label?.t || item.id
          return (
            <li key={item.targetKey}>
              <Link
                href={hrefFor(item)}
                prefetch={false}
                data-analytics-event="content.open"
                data-analytics-target={item.targetKey}
                className="group block"
              >
                <div className="flex items-baseline gap-3">
                  <span className="w-6 shrink-0 text-right font-mono text-meta text-faint tnum">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="line-clamp-2 min-w-0 flex-1 break-words text-body text-muted group-hover:text-ink">{title}</span>
                  <span className="shrink-0 whitespace-nowrap font-mono text-meta text-faint tnum">
                    <span className="text-control font-semibold text-ink">{item.count.toLocaleString()}</span> 次
                  </span>
                </div>
                <div className="mt-1.5 flex items-center gap-3 pl-9">
                  {/*
                    固定宽度，不是 shrink-0。
                    
                    这一列的内容长短不一（「记录 · 2026-04-28」对「游戏」），而条形图紧跟在它
                    后面。让它按内容撑开的话，每一行的条就从不同的 x 开始——十行下来是十个
                    起点，人眼第一时间读到的不是「谁更长」，而是「这些条没对齐」。
                    条形图的全部意义在于横向比较，起点不齐就等于把这个意义抹掉了。

                    宽度按最长的那种（记录 + 完整日期）取，超出的截断并保留 title。
                  */}
                  <span
                    className="w-[6.5rem] shrink-0 truncate text-meta text-faint tnum"
                    title={`${KIND_LABEL[item.kind]}${label?.d ? ` · ${label.d}` : ''}`}
                  >
                    {KIND_LABEL[item.kind]}
                    {label?.d ? ` · ${label.d}` : ''}
                  </span>
                  <span className="h-[6px] min-w-0 flex-1 overflow-hidden rounded-control bg-raised">
                    <span
                      className="block h-full rounded-lamp transition-[width,filter] group-hover:brightness-150"
                      style={{ width: `${(item.count / max) * 100}%`, background: accent }}
                    />
                  </span>
                </div>
              </Link>
            </li>
          )
        })}
      </ol>
      <p className="mt-6 text-meta text-faint tnum">
        {countedSince ? `统计自 ${countedSince.slice(0, 10)}` : '统计自建站'}
        {totalOpens !== null ? ` · 站内累计点开 ${totalOpens.toLocaleString()} 次` : ''}
      </p>
    </StatsSection>
  )
}
