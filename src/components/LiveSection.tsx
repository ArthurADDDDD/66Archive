'use client'

import { PixelIcon } from './PixelIcon'
import type { PixelIconName } from '@/lib/pixel-art'
import Link from 'next/link'
import { Eyebrow, RoomHeader } from './primitives'
import { useCopyBlock, useLiveEditActive, useSectionEnabled, useSiteCopy } from './LiveContentProvider'
import { plainEyebrow } from '@/lib/site-copy'

/**
 * 首页区块的头部（小标 / 标题 / 引子）与房间入口卡。
 *
 * 这些文案由后台「站点文案」控制，板块的显示与否由后台「板块管理」控制。
 * 都是客户端组件：静态站的 HTML 里是构建期基线，覆盖在浏览器里打上去，
 * 后台不可用时页面原样保持基线，不会空。
 */

/** 板块开关：后台把某个板块停用后，整块从首页消失。 */
export function LiveSectionGate({ sectionId, children }: { sectionId: string; children: React.ReactNode }) {
  return useSectionEnabled(sectionId) ? <>{children}</> : null
}

export function LiveSectionHeading({
  sectionId,
  eyebrowColor,
  titleClassName = 'text-h2 text-ink',
}: {
  sectionId: string
  eyebrowColor?: string
  titleClassName?: string
}) {
  const block = useCopyBlock('homeSections', sectionId)
  const eyebrow = plainEyebrow(block.eyebrow)
  // 没有标题的板块（四个房间）：小标就是它的名字，按标题写。
  if (!block.title) return eyebrow ? <h2 className={titleClassName}>{eyebrow}</h2> : null
  return (
    <div className="grid gap-x-[clamp(2rem,5vw,6rem)] gap-y-3 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-end">
      <div className="min-w-0">
        {eyebrow && <Eyebrow color={eyebrowColor} className="mb-2">{eyebrow}</Eyebrow>}
        <h2 className={titleClassName}>{block.title}</h2>
      </div>
      {block.lede && <p className="max-w-[42rem] text-body text-muted lg:justify-self-end lg:pb-1.5">{block.lede}</p>}
    </div>
  )
}

/**
 * 子页页头：门牌（栏目名）+ 这一页自己的标题与引子。
 * 门牌取导航里的显示名，后台改导航名两处一起变；页头文案里的小标和门牌说的是同一件事，不再显示。
 */
export function LiveRoomHeader({
  pageId,
  navId = pageId,
  aside,
  children,
  className,
}: {
  pageId: string
  /** 导航里的 id；与文案区块 id 不同名时才要给。 */
  navId?: string
  aside?: React.ReactNode
  children?: React.ReactNode
  className?: string
}) {
  const block = useCopyBlock('pages', pageId)
  const copy = useSiteCopy()
  const sign = copy.nav.find((item) => item.id === navId)?.label ?? block.title
  const paragraphs = block.lede.split('\n').map((line) => line.trim()).filter((line) => line.length > 0)
  return (
    <RoomHeader
      sign={sign}
      title={block.title && block.title !== sign ? block.title : undefined}
      lede={paragraphs.length > 0 ? paragraphs.map((paragraph, index) => <p key={index} className={index > 0 ? 'mt-3' : ''}>{paragraph}</p>) : undefined}
      aside={aside}
      className={className}
    >
      {children}
    </RoomHeader>
  )
}

/**
 * 编者语。
 *
 * 一段第一人称的长文字，和周围「一条条事实」的版式要能一眼分开，所以做成一张
 * 编辑说明卡片：末尾可放一行署名与统计。
 *
 * 宽度上刻意不套 `measure-body`：那条阅读宽度到 70rem 就封顶，在宽屏上变成一个
 * 定死的像素值，右边界比同屏其它卡片短一截——看起来像没对齐，而不是像排版。
 * 这里让卡片本身顶到页面安全边距（与上下的卡片同一条边界），改用分栏控制行长：
 * 超宽屏分两栏，每栏才是真正的阅读宽度，段落不跨栏断开。
 */
export function LivePageNote({
  pageId,
  eyebrowColor,
  signature,
  footer,
  className = '',
}: {
  pageId: string
  eyebrowColor?: string
  /** 署名，留空则不显示。 */
  signature?: string
  /** 署名同一行右侧的补充（例如收录条数），可留空。 */
  footer?: React.ReactNode
  className?: string
}) {
  const block = useCopyBlock('pages', pageId)
  const editing = useLiveEditActive()
  // 后台把这一整块设为隐藏：整张卡片（含署名 / 收录条数那一行）都不渲染。
  // 现场编辑里照样渲染，由会话脚本按 data-i6-hidden 压暗标注，维护者才点得到它、取消隐藏。
  if (block.hidden && !editing) return null
  const paragraphs = block.lede.split('\n').map((line) => line.trim()).filter((line) => line.length > 0)
  const eyebrow = plainEyebrow(block.eyebrow)
  const paragraphColumns = paragraphs.length > 3
    ? [paragraphs.slice(0, Math.ceil(paragraphs.length / 2)), paragraphs.slice(Math.ceil(paragraphs.length / 2))]
    : [paragraphs]
  return (
    <figure data-i6-hidden={block.hidden ? '' : undefined} className={`relative overflow-hidden rounded-md border-t-[3px] border-video bg-surface px-5 py-8 sm:px-10 sm:py-10 xl:px-14 xl:py-12 ${className}`}>
      <div className="relative">
        {eyebrow && <Eyebrow color={eyebrowColor} className="mb-2">{eyebrow}</Eyebrow>}
        {block.title && <h2 className="measure-hero text-h2 text-ink">{block.title}</h2>}

        <blockquote className="mt-7 grid gap-5 text-ink/90 xl:grid-cols-2 xl:gap-x-12">
          {paragraphColumns.map((column, columnIndex) => (
            <div key={columnIndex} className="space-y-5">
              {column.map((paragraph) => (
                <p key={paragraph.slice(0, 24)} className="text-body leading-[1.9]">
                  {paragraph}
                </p>
              ))}
            </div>
          ))}
        </blockquote>

        {(signature || footer) && (
          <figcaption className="mt-9 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-t border-line pt-5">
            {signature && <span className="text-control font-medium text-ink">—— {signature}</span>}
            {footer && <span className="text-meta text-muted tnum">{footer}</span>}
          </figcaption>
        )}
      </div>
    </figure>
  )
}

/**
 * 联系页的公开仓库卡片。文字取自子页区块 `contact-repo`，整块可在后台隐藏。
 *
 * 隐藏时整张卡片不渲染，`href` 也就不会出现在页面里；现场编辑里照样渲染并压暗标注，
 * 维护者才点得到它、取消隐藏（同 LivePageNote）。
 */
export function LiveRepoCard({ pageId, href, cta }: { pageId: string; href: string; cta: React.ReactNode }) {
  const block = useCopyBlock('pages', pageId)
  const editing = useLiveEditActive()
  if (block.hidden && !editing) return null
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      data-i6-hidden={block.hidden ? '' : undefined}
      className="ui-card ui-press group rounded-md bg-surface p-6 sm:col-span-2"
    >
      {block.eyebrow && <span className="text-meta text-live">{block.eyebrow}</span>}
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          {block.title && <h2 className="text-h3 font-medium">{block.title}</h2>}
          {block.lede && <p className="mt-2 text-body text-muted">{block.lede}</p>}
        </div>
        <span className="text-control text-live underline decoration-live/40 underline-offset-4 group-hover:decoration-live">{cta}</span>
      </div>
    </a>
  )
}

const ROOM_HREF: Record<string, string> = {
  chronicle: '/chronicle/',
  series: '/series/',
  stats: '/stats/',
  gallery: '/gallery/',
  games: '/games/',
}

/** 房间与图标的对应是版式，和去哪一页一样写死在这里。 */
const ROOM_ICON: Record<string, PixelIconName> = {
  chronicle: 'chronicle',
  series: 'series',
  stats: 'stats',
  gallery: 'gallery',
  games: 'games',
}

/**
 * 四个房间：一排能选的格子，指到哪格选框就跟到哪格。
 * 文案跟着后台走；去哪个页面和用哪个图标是版式，不开放。
 */
export function LiveRooms() {
  const copy = useSiteCopy()
  return (
    <div className="mt-8 grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-x-8">
      {copy.rooms.map((room) => {
        const href = ROOM_HREF[room.id]
        if (!href) return null
        return (
          <Link
            prefetch={false}
            key={room.id}
            href={href}
            {...(room.id === 'gallery' ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className="px-panel px-pick ui-press group flex gap-5 p-5 lg:flex-col lg:gap-7 lg:p-7"
          >
            <PixelIcon name={ROOM_ICON[room.id] ?? 'archive'} className="h-[60px] w-[60px] text-ink lg:h-[96px] lg:w-[96px]" />
            <span className="min-w-0">
              <span className="block font-sign text-[1.875rem] leading-[1.15] text-ink">{room.title}</span>
              <span className="mt-2 block text-control leading-relaxed text-muted">{room.body}</span>
            </span>
          </Link>
        )
      })}
    </div>
  )
}
