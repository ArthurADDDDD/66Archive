import Link from 'next/link'
import { oldSiteUrl } from '@/config/site'
import { SiteText } from './SiteText'
import { FooterMaker } from './FooterMaker'
import { LiveAlertFooterLink } from './LiveAlertFooterLink'

/**
 * 全站共享 Primitive。六个页面共用同一套字排与间距，
 * 页面人格只发生在这些原语之上的组合方式里。
 * 刻意不抽象成 <Card/>——每个房间的观看方式不同。
 *
 * 两条排版硬规则：
 * 1. 没有等宽字体：font-mono 现在就是正文字体 + 等宽数字，只用在日期、计数上。
 * 2. 字号走 tailwind 的六档字阶（hero/h1/h2/h3/body/meta），不再写 text-[Npx] sm:text-[Mpx]。
 */

export function Container({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`site-container px-page ${className}`}>{children}</div>
}

/** 小标：只在它说了标题没说的事时才用；中英重复的那种先过 plainEyebrow。 */
export function Eyebrow({
  children,
  color,
  dot,
  className = '',
}: {
  children: React.ReactNode
  color?: string
  dot?: boolean
  className?: string
}) {
  return (
    <p className={`flex items-center gap-2 text-meta ${className}`} style={color ? { color } : undefined}>
      {dot && <span aria-hidden className="h-3 w-[0.4375rem] shrink-0 rounded-lamp" style={{ background: color ?? 'rgb(var(--c-muted))' }} />}
      {children}
    </p>
  )
}

/**
 * meta 行：日期 / 时长 / 计数一类的次要信息。
 * mono 只在内容是纯数字或拉丁字母时才开（`mono` 属性），含中文时走正文字体。
 */
export function Meta({
  children,
  mono = false,
  className = '',
}: {
  children: React.ReactNode
  mono?: boolean
  className?: string
}) {
  return <p className={`text-meta tnum ${mono ? 'font-mono' : ''} text-faint ${className}`}>{children}</p>
}

/**
 * 房间的门牌：每一页进门先看到这间叫什么（招牌大字），再是那句标题，引子在右边。
 * 栏目名是 h1——读者在标签页、大纲和屏幕阅读器里要找的就是它。
 */
export function RoomHeader({
  sign,
  title,
  lede,
  children,
  aside,
  className = '',
}: {
  sign: React.ReactNode
  title?: React.ReactNode
  lede?: React.ReactNode
  /** 引子下面的补充（统计一句话、入口链接）。 */
  children?: React.ReactNode
  /** 占掉右栏的东西；给了它，引子就回到左栏。 */
  aside?: React.ReactNode
  className?: string
}) {
  const notes = (
    <>
      {lede && <div className="text-body text-muted">{lede}</div>}
      {children}
    </>
  )
  const hasNotes = Boolean(lede) || Boolean(children)
  return (
    <div className={`grid gap-x-[clamp(2rem,5vw,6rem)] gap-y-7 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-end ${className}`}>
      <div className="min-w-0">
        <h1 className="room-sign text-ink">{sign}</h1>
        {title && <p className="mt-4 text-h3 text-ink/90 sm:mt-5">{title}</p>}
        {aside && hasNotes && <div className="measure-body mt-4 space-y-4">{notes}</div>}
      </div>
      {aside ?? (hasNotes && <div className="min-w-0 max-w-[42rem] space-y-4 lg:justify-self-end lg:pb-1">{notes}</div>)}
    </div>
  )
}

/** 章节标题：标题在左，引子在宽屏上落到右边同一条线。 */
export function SectionHeading({
  eyebrow,
  eyebrowColor,
  title,
  body,
  className = '',
}: {
  eyebrow?: string
  eyebrowColor?: string
  title: React.ReactNode
  body?: React.ReactNode
  className?: string
}) {
  return (
    <div className={className}>
      {eyebrow && <Eyebrow color={eyebrowColor}>{eyebrow}</Eyebrow>}
      <h2 className="mt-2 text-h2 text-ink">{title}</h2>
      {body && <div className="measure-body mt-3 text-body text-muted">{body}</div>}
    </div>
  )
}

/** 引语：真实内容的一句话，承担情绪 */
export function StoryQuote({ children, color }: { children: React.ReactNode; color?: string }) {
  return (
    <blockquote className="border-l-[3px] pl-5" style={{ borderColor: color ?? 'var(--era-unknown)' }}>
      <p className="text-h3 leading-relaxed text-ink">{children}</p>
    </blockquote>
  )
}

/** 档案行：日期 + 标题 + 右侧元信息，用于可列表化的内容。
 * 移动端：第一行是「日期 · 时长 · 来源」的 meta 行，第二行是标题——
 * 标题永远从 x=0 开始，不会因为前面有没有小标签而左右浮动，整列读下来是齐的。
 * 桌面端（sm+）order 全部归零，回到原来的单行截断排布，逐像素不变。 */
export function ArchiveRow({
  href,
  date,
  title,
  meta,
  right,
  accent,
}: {
  href: string
  date: string
  title: React.ReactNode
  meta?: React.ReactNode
  right?: React.ReactNode
  accent?: string
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      className="group flex min-h-[44px] flex-wrap items-baseline gap-x-3 gap-y-1 py-3 transition-colors hover:bg-surface/30 sm:flex-nowrap"
    >
      <span className="order-1 shrink-0 font-mono text-meta text-faint tnum sm:order-none sm:w-[104px]">{date}</span>
      <span className="order-3 w-full min-w-0 text-body text-muted group-hover:text-ink sm:order-none sm:w-auto sm:flex-1 sm:truncate">
        {title}
      </span>
      {meta && <span className="order-2 shrink-0 text-meta text-faint tnum sm:order-none">{meta}</span>}
      {right ?? (
        <span
          aria-hidden
          className="order-2 ml-auto h-3 w-[0.4375rem] shrink-0 self-center rounded-lamp bg-line transition-colors group-hover:bg-[color:var(--row-accent)] sm:order-none sm:ml-0"
          style={{ '--row-accent': accent ?? 'rgb(var(--facade-video))' } as React.CSSProperties}
        />
      )}
    </Link>
  )
}

/** 全站页脚：地面线以下。手机上几个链接各占 44px 高，左右两列，拇指点得准。 */
export function SiteFooter() {
  const link = 'ui-press flex min-h-11 items-center rounded-sm text-control text-muted transition-colors hover:text-ink'
  return (
    <footer data-site-footer className="slab-top bg-surface/40">
      <div className="site-container grid gap-x-16 gap-y-6 px-page pb-24 pt-8 sm:pb-12 lg:grid-cols-[minmax(0,1fr)_auto] lg:pt-10">
        <div className="max-w-[46rem] space-y-1 text-meta text-faint">
          <p><SiteText id="site-footer-disclaimer" /></p>
          <p><SiteText id="site-footer-takedown" /></p>
          <p><FooterMaker /></p>
        </div>
        <div className="grid grid-cols-2 gap-x-8 self-start sm:flex sm:flex-wrap sm:gap-x-7 lg:-mt-2.5">
          <LiveAlertFooterLink />
          <Link prefetch={false} href="/updates/" className={link}><SiteText id="site-footer-updates" /></Link>
          <Link prefetch={false} href="/privacy/" className={link}>隐私说明</Link>
          <Link prefetch={false} href="/contact/" className={link}><SiteText id="site-footer-contact" /></Link>
          <a href={oldSiteUrl} className={link}><SiteText id="site-footer-old" /></a>
        </div>
      </div>
    </footer>
  )
}

/** 来源行内元信息（来源计数） */
export function SourceCount({ count }: { count: number }) {
  return count > 0 ? (
    <span className="text-meta text-faint tnum">{count} 个来源</span>
  ) : (
    <span className="text-meta text-faint">来源待补</span>
  )
}
