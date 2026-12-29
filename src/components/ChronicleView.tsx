'use client'

import { decodeHashTarget } from '@/lib/hash-target'
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { useRouter } from 'next/navigation'
import type { StorySection } from '@/lib/story-years'
import { SiteNav } from './SiteNav'
import { BackToTop } from './ScrollAffordances'
import { SearchField } from './SearchField'
import { StoryTimeline } from './StoryTimeline'
import { ChronicleRail } from './ChronicleRail'
import { ChronicleEraCompact } from './ChronicleEraTabs'
import { ChronicleMobileNav } from './ChronicleMobileNav'
import { flashLandedTarget } from '@/lib/landing-flash'
import { SiteFooter } from './primitives'
import { CHRONICLE_ERAS, DEFAULT_CHRONICLE_ERA, eraOfYear, isChronicleEra, type ChronicleEraId } from '@/lib/chronicle-eras'
import { eraTone } from '@/config/site'

/**
 * 编年史：故事模式。年份脊柱时间线，条目仍由 STORY_ACTS 策展。
 * 完整逐条档案在 /archive/（录播室）——两者是各自独立的页面，靠链接互通，
 * 不再是同一页面里的客户端模式切换（历史行为见 git 历史）。
 */
const ARCHIVE_PARAMS = ['y', 'm', 'q', 'p', 't', 'g', 'alive'] as const

/** 点进别的页面前记在这条历史记录上的位置：哪张卡、当时离视口顶多远。按返回时落回去。 */
type ReturnMark = { id: string; top: number }
const readReturnMark = (): ReturnMark | null => (window.history.state as { chronicle?: ReturnMark } | null)?.chronicle ?? null
const saveReturnMark = (chronicle: ReturnMark | null) => window.history.replaceState({ ...window.history.state, chronicle }, '')
/** 让那张卡回到记下的高度；卡片不在页面上就是 false。 */
function returnTo(mark: ReturnMark): boolean {
  const node = document.getElementById(mark.id)
  if (node) window.scrollBy({ top: node.getBoundingClientRect().top - mark.top, behavior: 'instant' as ScrollBehavior })
  return node !== null
}

function rememberPosition(event: MouseEvent<HTMLElement>) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const link = (event.target as Element).closest('a[href^="/"]')
  const card = link?.closest('[id^="story-beat-"]')
  if (link && card && link.getAttribute('target') !== '_blank') saveReturnMark({ id: card.id, top: card.getBoundingClientRect().top })
}

/** `#story-year-2019` / `#story-beat-xxx` 落在哪个时代；认不出就是 null。 */
function eraOfHash(hash: string, sections: StorySection[]): ChronicleEraId | null {
  const hashYear = /^story-year-(\d{4})$/.exec(hash)?.[1]
  if (hashYear) return eraOfYear(Number(hashYear))
  if (!hash.startsWith('story-beat-')) return null
  const section = sections.find((item) => [...item.featured, ...item.secondary].some((beat) => `story-beat-${beat.id}` === hash))
  return section ? eraOfYear(section.year) : null
}

export function ChronicleView({
  storySections,
  latestYear,
}: {
  storySections: StorySection[]
  latestYear: number
}) {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [storySearch, setStorySearch] = useState('')
  const [era, setEra] = useState<ChronicleEraId>(DEFAULT_CHRONICLE_ERA)
  // 切时代之后要落到哪里：null = 这一段的开头（分段按钮处）；右侧轨道跨时代跳转、或带 # 的链接直接打开时是那张卡的 id。
  const pendingTarget = useRef<string | null>(null)
  // 从详情页按返回回来时要恢复的位置；优先于上面的目标。
  const pendingReturn = useRef<ReturnMark | null>(null)
  // 正文顶部的大分段按钮看不见时，页头里的紧凑分段才出现。
  const [tabsOffscreen, setTabsOffscreen] = useState(false)
  useEffect(() => {
    const node = document.getElementById('chronicle-era-tabs')
    if (!node || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => setTabsOffscreen(!entry.isIntersecting), { rootMargin: '-64px 0px 0px 0px' })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  // 旧书签/外链可能还带着档案模式的查询参数（?y=/?q=…）——原样接到 /archive/，不让它们 404 在故事页里。
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true)
    const p = new URLSearchParams(window.location.search)
    if (ARCHIVE_PARAMS.some((k) => p.has(k))) {
      router.replace(`/archive/${p.toString() ? `?${p.toString()}` : ''}`)
      return
    }
    // 分段：?era= 优先；旧的 #story-year-2019 / #story-beat-xxx 链接按它所在的年份切到对应时代。
    const fromQuery = p.get('era')
    const hash = decodeHashTarget(window.location.hash)
    const initial = isChronicleEra(fromQuery) ? fromQuery : eraOfHash(hash, storySections)
    const mark = readReturnMark()
    if (initial && initial !== DEFAULT_CHRONICLE_ERA) {
      pendingReturn.current = mark
      // 目标交给下面切时代的那个 effect 去落、去写地址；自己滚的话会被它当成「回到这一段开头」盖掉。
      pendingTarget.current = hash || null
      setEra(initial)
    } else if (mark) {
      // 默认时代不用切，下面那个 effect 不会跑，在这里落。
      window.setTimeout(() => returnTo(mark), 0)
      window.setTimeout(() => {
        returnTo(mark)
        saveReturnMark(null)
      }, 400)
    }
  }, [router, storySections])

  // 开着这一页时地址换到另一个时代（手改 #、点了站内链接、按返回）：目标不在当前这一段里，浏览器自己跳不过去。
  // 返回时 ?era= 和 # 一起变，有的浏览器只发 popstate，所以两个都听。
  useEffect(() => {
    const follow = (next: ChronicleEraId | null) => {
      if (!next || next === era) return
      pendingTarget.current = decodeHashTarget(window.location.hash) || null
      setEra(next)
    }
    const fromHash = () => eraOfHash(decodeHashTarget(window.location.hash), storySections)
    const onHash = () => follow(fromHash())
    const onPop = () => {
      if (!window.location.pathname.startsWith('/chronicle')) return
      const query = new URLSearchParams(window.location.search).get('era')
      follow(fromHash() ?? (isChronicleEra(query) ? query : null))
    }
    window.addEventListener('hashchange', onHash)
    window.addEventListener('popstate', onPop)
    return () => {
      window.removeEventListener('hashchange', onHash)
      window.removeEventListener('popstate', onPop)
    }
  }, [era, storySections])

  const changeEra = (next: ChronicleEraId, targetId: string | null = null) => {
    pendingTarget.current = targetId
    setEra(next)
  }
  // 新时代的内容渲染出来以后再滚、再写地址：
  // - 目标卡在切换前还不在页面上；刚渲染时封面还在加载、高度会变，所以落一次、稍后再校准一次。
  // - 地址要在 Next 路由同步完 hash（轨道跳转会先写一次 #id）之后再写，否则 ?era= 会被覆盖掉。
  // 用 setTimeout 而不是 rAF：标签页在后台时 rAF 不跑，切回来会停在错的位置。
  useEffect(() => {
    if (!mounted) return
    const targetId = pendingTarget.current
    pendingTarget.current = null
    const mark = pendingReturn.current
    pendingReturn.current = null
    const land = () => {
      if (mark && returnTo(mark)) return null
      const target = (targetId && document.getElementById(targetId)) || document.getElementById('chronicle-era-tabs')
      target?.scrollIntoView({ block: 'start', behavior: 'instant' as ScrollBehavior })
      return target
    }
    const writeUrl = () => {
      const url = new URL(window.location.href)
      if (era === DEFAULT_CHRONICLE_ERA) url.searchParams.delete('era')
      else url.searchParams.set('era', era)
      url.hash = mark ? '' : targetId ?? ''
      if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url)
    }
    const first = window.setTimeout(() => {
      const target = land()
      if (targetId && target?.id === targetId) flashLandedTarget(targetId, CHRONICLE_ERAS.find((item) => item.id === era)?.color ?? eraTone.live)
      writeUrl()
    }, 0)
    // 轨道跳转时 Next 会在稍后用它记下的地址（没有 ?era=）再同步一次，所以这里再写一遍。
    const settle = window.setTimeout(() => {
      land()
      writeUrl()
      if (mark) saveReturnMark(null)
    }, 400)
    return () => {
      window.clearTimeout(first)
      window.clearTimeout(settle)
    }
    // 只在时代变化时跑；mounted 只用来跳过首屏
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [era])

  return (
    <>
      <header className="ui-slide-down sticky top-0 z-30 bg-base">
        <div className="site-header-container flex items-center gap-3 px-page py-4 lg:py-5">
          <SiteNav active="chronicle" />
          <SearchField
            value={storySearch}
            onChange={setStorySearch}
            // 打完按回车再去录播室：边打边跳的话，拼音刚敲下第一个字母就被带走了。
            onSubmit={(value) => {
              const query = value.trim()
              if (query) router.push(`/archive/?q=${encodeURIComponent(query)}`)
            }}
            placeholder="搜标题、游戏、日期…"
            mobilePlaceholder="搜标题、游戏、日期，按回车"
            ariaLabel="搜索全部记录"
            iconClassName="ml-auto sm:hidden"
            inputClassName="hidden"
          />
          {/* 和游戏 / 节目 / 数据各页一致：这条入口固定贴在页头最右端，去录播室看完整档案。 */}
          {/* 1360 以下放不下这一条链接（导航里本来就有「录播室」），不然页头比屏幕宽。 */}
          <ChronicleEraCompact era={era} onChange={(next) => changeEra(next)} visible={tabsOffscreen} />
          <a
            href="/archive/"
            className="ui-press ml-auto hidden shrink-0 rounded-sm text-meta text-live tnum min-[1360px]:block"
          >
            去录播室搜一场 →
          </a>
        </div>
      </header>
      {/* mounted 后再亮出滚动显现，避免 SSR 闪现 */}
      <div className={mounted ? '' : 'no-reveal'} onClickCapture={rememberPosition}>
        <StoryTimeline
          sections={storySections}
          latestYear={latestYear}
          onOpenArchive={(year) => {
            const section = document.getElementById(`story-year-${year}`)
            if (section) saveReturnMark({ id: section.id, top: section.getBoundingClientRect().top })
            router.push(`/archive/?y=${year}`)
          }}
          era={era}
          onEraChange={(next) => changeEra(next)}
        />
      </div>
      <ChronicleRail sections={storySections} onJumpToEra={(next, targetId) => changeEra(next, targetId)} />
      <ChronicleMobileNav era={era} onEraChange={(next) => changeEra(next)} />
      <SiteFooter />
      <BackToTop />
    </>
  )
}
