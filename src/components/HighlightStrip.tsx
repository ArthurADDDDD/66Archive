'use client'

import { tone } from '@/lib/tone'
import { useState } from 'react'
import Link from 'next/link'
import { EXTRA_HIGHLIGHTS } from '@/lib/highlight-extras'
import { actColor, MEME_CATEGORIES, type HomepageData, type MemeCategory, type ResolvedBeat } from '@/lib/narrative'
import { applyLiveHighlights } from '@/lib/live-content'
import { contentOpenProps } from '@/lib/analytics-target'
import { LiveSectionHeading } from './LiveSection'
import { Reveal } from './Reveal'
import { useLiveContent, useSiteTexts } from './LiveContentProvider'
import { MemeMontage } from './MemeMontage'
import { MemeSubmissionButton, MemeSubmissionPanel } from './MemeSubmissionEntry'
import { SiteText } from './SiteText'
import { eraTone } from '@/config/site'

/**
 * 把补充梗插回对应的叙事位置；如果以后某个锚点被撤掉，兜底追加，避免整条高光消失。
 * 补充条目的字段本身统一来自 highlight-extras.ts；后台快照导入也读同一份源。
 */
function withExtraHighlights(baseline: ResolvedBeat[]): ResolvedBeat[] {
  // 「抡大锤」是 2017-11-14 的 Getting Over It 游戏梗；点击应直接进入这场直播详情，
  // 不再先跳游戏聚合页。「大摆锤」则是 2022 的独立日常梗，由 EXTRA_HIGHLIGHTS 单独恢复。
  const normalizedBaseline = baseline.map((beat) =>
    beat.id === 'meme-hammer'
      ? { ...beat, href: '/e/2017-11-14-live-01/', external: false }
      : beat,
  )
  const insertAfter = new Map<string, ResolvedBeat[]>([
    ['xinling-pishuang', [EXTRA_HIGHLIGHTS[0]]],
    ['number-723', [EXTRA_HIGHLIGHTS[1]]],
    ['dalishi', [EXTRA_HIGHLIGHTS[2]]],
    ['meme-66dance', [EXTRA_HIGHLIGHTS[3]]],
  ])
  const inserted = new Set<string>()
  const merged = normalizedBaseline.flatMap((beat) => {
    const extras = insertAfter.get(beat.id) ?? []
    extras.forEach((extra) => inserted.add(extra.id))
    return [beat, ...extras]
  })
  return [...merged, ...EXTRA_HIGHLIGHTS.filter((extra) => !inserted.has(extra.id))]
}

/**
 * 首页「直播间梗」：仍复用原 Highlight 的卡片、展开与播放入口，
 * 只在外层增加固定四分类。没有 category 的旧 Highlight 保留在数据里，
 * 但不被重新塞进任何一个分类。
 */
export function HighlightStrip({
  beats: baseline,
  emphasisVars,
  memeMontages,
}: {
  beats: ResolvedBeat[]
  emphasisVars: Record<string, string>
  memeMontages: HomepageData['memeMontages']
}) {
  const { narrative } = useLiveContent()
  const beats = applyLiveHighlights(withExtraHighlights(baseline), narrative?.highlights, emphasisVars, narrative?.deletedIds ?? [])
  const [activeCategory, setActiveCategory] = useState<MemeCategory>(MEME_CATEGORIES[0].id)
  const [submissionOpen, setSubmissionOpen] = useState(false)
  const t = useSiteTexts()
  const active = MEME_CATEGORIES.find((category) => category.id === activeCategory) ?? MEME_CATEGORIES[0]
  const activeBeats = beats.filter((beat) => beat.category === active.id)
  if (!MEME_CATEGORIES.some((category) => beats.some((beat) => beat.category === category.id))) return null
  return (
    <section id="home-highlights" className="slab-top scroll-mt-4 py-14 sm:py-[clamp(4.5rem,8vw,8rem)]">
      <div className="home-content-container px-page">
        <Reveal>
          <LiveSectionHeading sectionId="home-highlights" eyebrowColor={eraTone.live} />
        </Reveal>

        <div className="mt-8">
          {/* 分类是同一面墙上的四个标签：文字 + 窗，当前那个亮着；手机上一行放得下，不换行。 */}
          <div className="bleed-page no-scrollbar overflow-x-auto border-b border-line">
            <div className="bleed-inset flex w-max gap-1 sm:-ml-3" role="tablist" aria-label="直播间梗分类">
              {MEME_CATEGORIES.map((category) => {
                const selected = category.id === active.id
                return (
                  <button
                    key={category.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveCategory(category.id)}
                    className={`tab-door ui-press h-12 whitespace-nowrap px-3 text-control transition-colors sm:px-4 ${selected ? 'text-ink' : 'text-muted hover:text-ink'}`}
                  >
                    {category.label}
                  </button>
                )
              })}
            </div>
          </div>
          <p className="measure-body mt-5 text-control leading-relaxed text-muted" role="tabpanel" aria-label={active.label}>{active.description}</p>

          {active.id === 'xinling-pishuang' && (
            <MemeMontage
              title={t('home-highlights-pishuang-title')}
              description={t('home-highlights-pishuang-desc')}
              href="/series/xinling-pishuang/"
              linkLabel={t('home-highlights-pishuang-link')}
              samples={memeMontages.xinlingPishuang}
            />
          )}
          {active.id === 'game-meme' && (
            <MemeMontage
              title={t('home-highlights-minecraft-title')}
              description={t('home-highlights-minecraft-desc')}
              href="/games/minecraft/"
              linkLabel={t('home-highlights-minecraft-link')}
              samples={memeMontages.minecraft}
            />
          )}
        </div>

        <div className="mt-5">
          {activeBeats.map((beat, i) => (
            <Reveal key={beat.id} delay={i < 4 ? i * 40 : 0}>
              <Row beat={beat} />
            </Reveal>
          ))}
        </div>

        {/*
          投稿入口原本是分类 tab 行里的一颗「补充 +」胶囊——和「日常梗」「游戏梗」
          同样的形状、同样的位置，读起来就是第五个分类，想投梗的人认不出它是入口。

          梗这一块靠一个人记不全，投稿口不该是藏起来的按钮。所以从 tab 行撤下来，
          改成梗墙看完之后的一句正面邀请：先看完，再被问一句「你记得的呢」。
        */}
        <div className="px-panel mt-10 p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <div className="min-w-0">
              <p className="text-h3 text-ink"><SiteText id="home-highlights-invite-title" /></p>
              <p className="measure-body mt-1.5 text-control leading-relaxed text-muted">
                <SiteText id="home-highlights-invite-body" />
              </p>
            </div>
            <MemeSubmissionButton open={submissionOpen} onToggle={() => setSubmissionOpen((value) => !value)} />
          </div>
          {submissionOpen && <MemeSubmissionPanel />}
        </div>
      </div>
    </section>
  )
}

/**
 * 高光行：折叠时标题作为展开入口；展开后图片和标题直接指向原平台播放 URL，
 * 不再进入“查看完整详情”页。
 *
 * 折叠状态用本地 state 管，而不是直接把 `open` 绑给 `beat.expanded`——
 * live 内容在首屏后异步到达（useLiveContent 更新）会重渲染整条，
 * 直接绑定会把用户刚展开/折叠的行打回原样。
 *
 * `null` 哨兵表示「用户还没手动动过」：跟随 `beat.expanded`（live 到达前基线
 * 为折叠，到达后按后台「默认展开」配置自动展开）；用户点过一次后以用户为准，
 * 不再被 live 重渲染覆盖。
 */
function Row({ beat }: { beat: ResolvedBeat }) {
  const [open, setOpen] = useState<boolean | null>(null)
  const isOpen = open ?? beat.expanded ?? false
  const toggle = () => setOpen(!isOpen)
  // 有封面时 emphasis 是图片旁的二级标题；无封面时行首标题已足够，不再重复一层文字。
  const showEmphasis = Boolean(beat.cover && beat.emphasis)

  return (
    <div className="border-b border-line/70">
      {/* 整行一个开合按钮：标题、小图、加号都点得到，不必去够右边那个小方块。播放入口只在展开的内容里。 */}
      <button
        type="button"
        onClick={toggle}
        aria-expanded={isOpen}
        aria-controls={`highlight-panel-${beat.id}`}
        className="group flex w-full items-center gap-4 py-3.5 text-left transition-colors sm:gap-6 sm:py-4"
      >
        <span className="hidden w-[6.5rem] shrink-0 text-control text-muted tnum sm:block">{beat.date}</span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline gap-x-3 text-meta" style={{ color: tone(actColor(beat.act)) }}>
            <span className="text-muted tnum sm:hidden">{beat.date}</span>
            {beat.kicker}
          </span>
          <span className="mt-0.5 block text-h3 text-ink">{beat.title}</span>
        </span>
        {beat.cover && !isOpen && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={beat.cover}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="aspect-video w-[5.5rem] shrink-0 object-cover opacity-80 transition-opacity group-hover:opacity-100 sm:w-[8rem]"
          />
        )}
        <span aria-hidden className="relative h-4 w-4 shrink-0 text-muted group-hover:text-ink">
          <span className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-current" />
          <span className={`absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-current transition-transform duration-200 ${isOpen ? 'scale-y-0' : ''}`} />
        </span>
      </button>

      {isOpen && (
        <div id={`highlight-panel-${beat.id}`} className="grid gap-5 pb-6 pl-0 sm:grid-cols-[6.5rem_minmax(0,1fr)] sm:gap-6 sm:pb-8">
          <span aria-hidden className="hidden sm:block" />
          <div className={`measure-hero grid gap-5 ${beat.cover ? 'sm:grid-cols-[minmax(220px,360px)_minmax(0,1fr)]' : ''}`}>
            {beat.cover && (
              beat.href ? (
                <Link
                  href={beat.href}
                  prefetch={false}
                  target={beat.external ? '_blank' : undefined}
                  rel={beat.external ? 'noreferrer' : undefined}
                  aria-label={`播放：${beat.title}`}
                  {...contentOpenProps(beat.href)}
                  className="group/highlight-cover block aspect-video overflow-hidden rounded-md"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={beat.cover}
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-center "
                  />
                </Link>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={beat.cover}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="aspect-video w-full rounded-md object-cover object-center"
                />
              )
            )}
            <div className="min-w-0 self-center">
              {beat.href ? (
                <Link
                  href={beat.href}
                  prefetch={false}
                  target={beat.external ? '_blank' : undefined}
                  rel={beat.external ? 'noreferrer' : undefined}
                  aria-label={`播放：${beat.title}`}
                  {...contentOpenProps(beat.href)}
                  className="ui-press -m-2 block rounded-lg p-2 text-left transition-colors hover:text-live"
                >
                  {showEmphasis && (
                    <p className="font-sign text-h2" style={{ color: tone(actColor(beat.act)) }}>
                      {beat.emphasis}
                    </p>
                  )}
                  {beat.body && <p className={`${showEmphasis ? 'mt-3' : ''} measure-body text-body text-muted`}>{beat.body}</p>}
                </Link>
              ) : (
                <>
                  {showEmphasis && (
                    <p className="font-sign text-h2" style={{ color: tone(actColor(beat.act)) }}>
                      {beat.emphasis}
                    </p>
                  )}
                  {beat.body && <p className={`${showEmphasis ? 'mt-3' : ''} measure-body text-body text-muted`}>{beat.body}</p>}
                </>
              )}
              {beat.href && (
                <Link
                  href={beat.href}
                  prefetch={false}
                  target={beat.external ? '_blank' : undefined}
                  rel={beat.external ? 'noreferrer' : undefined}
                  {...contentOpenProps(beat.href)}
                  className="px-btn mt-6 w-fit"
                >
                  <SiteText id="home-highlights-play" />
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
