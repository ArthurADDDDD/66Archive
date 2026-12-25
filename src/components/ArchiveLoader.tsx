'use client'

import { startTransition, useEffect, useMemo, useState } from 'react'
import { Timeline, type TimelineYearIndex } from './Timeline'
import { GameGenresProvider } from './GameGenresContext'
import { SiteNav } from './SiteNav'
import { SiteText } from './SiteText'
import { SiteFooter } from './primitives'
import { ARCHIVE_ERA_CLASS, ARCHIVE_YEAR_CLASS, ArchiveEraLabel, ArchiveHead, ArchiveYearCard } from './ArchiveParts'
import type { ArchiveBootHolder } from '@/lib/archive-loader'
import { createArchiveShardStore } from '@/lib/archive-shard-store'
import type { ArchiveManifest } from '@/lib/archive-shards'
import { initialArchiveView } from '@/lib/archive-query'
import type { ArchiveNav } from '@/lib/archive-nav'

export function ArchiveLoader({ nav, manifest }: { nav: ArchiveNav; manifest: ArchiveManifest }) {
  // A new dataset gets a fresh loading/error state, never the previous version's Timeline.
  return <ArchiveVersion key={manifest.wholeUrl} nav={nav} manifest={manifest} />
}

/**
 * 首屏只取默认那一年（地址带 ?y= 就取那一年；带 ?q= 则直接要整份），
 * 画完之后在浏览器空闲时把其余年份一年一年补齐。分片的取法、回退与不变量见 `lib/archive-shard-store.ts`。
 */
function ArchiveVersion({ nav, manifest }: { nav: ArchiveNav; manifest: ArchiveManifest }) {
  const [store] = useState(() =>
    createArchiveShardStore({ manifest, holder: typeof window === 'undefined' ? undefined : window as ArchiveBootHolder }),
  )
  const [snapshot, setSnapshot] = useState(store.getSnapshot)
  const years = useMemo(() => nav.allYears.map((item) => item.year), [nav])

  useEffect(() => {
    // 2,700+ 条数据的计算放进低优先级更新，先让已打开的页面与导航保持可交互。
    const off = store.subscribe(() => startTransition(() => setSnapshot(store.getSnapshot())))
    void store.start(initialArchiveView(window.location.search, years))
    return () => { off() }
  }, [store, years])

  // 首屏画完之后，等浏览器空闲再补齐其余年份（从离当前年份最近的开始）。
  const ready = snapshot.status === 'ready'
  useEffect(() => {
    if (!ready) return
    const nearYear = initialArchiveView(window.location.search, years).year
    const run = () => { store.ensureAll({ concurrency: 2, nearYear }).catch(() => {}) }
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(run, { timeout: 1500 })
      return () => window.cancelIdleCallback(id)
    }
    const id = window.setTimeout(run, 300)
    return () => window.clearTimeout(id)
  }, [ready, store, years])

  const need = useMemo(() => ({
    year: (year: number) => { store.requestYear(year).catch(() => {}) },
    all: () => { store.ensureAll({ concurrency: 6 }).catch(() => {}) },
    retry: (year: number) => { store.retryMissing(year).catch(() => {}) },
  }), [store])

  const yearIndex = useMemo<TimelineYearIndex[]>(() => {
    return nav.allYears
  }, [nav])
  const loadState = useMemo(
    () => ({ loadedYears: snapshot.loadedYears, complete: snapshot.complete, failed: snapshot.backgroundFailed }),
    [snapshot.loadedYears, snapshot.complete, snapshot.backgroundFailed],
  )

  function retry() {
    void store.retry(initialArchiveView(window.location.search, years))
  }

  if (ready) {
    return (
      <GameGenresProvider value={snapshot.gameGenres}>
        <Timeline
          entries={snapshot.entries}
          isDemo={snapshot.isDemo}
          hiddenUnreviewed={snapshot.hiddenUnreviewed}
          gameAliases={snapshot.gameAliases}
          yearIndex={yearIndex}
          loadState={loadState}
          need={need}
        />
        {/*
          页脚只跟正文一起出现，不放进上面的加载外壳：外壳比接管后的正文矮一截（没有月度年表），
          高屏上页脚会先露在首屏里，载荷一到又被整块推下去——那就是一次首屏可见区域的跳动。
          等正文画出来再追加到最下面，它出现时不推动任何已在屏上的东西。
          音乐浮窗按 `footer[data-site-footer]` 每帧重新找页脚避让，晚到也接得住。
        */}
        <SiteFooter />
      </GameGenresProvider>
    )
  }

  return <ArchiveLoadingShell nav={nav} failed={snapshot.status === 'failed'} onRetry={retry} />
}

function ArchiveLoadingShell({ nav, failed, onRetry }: { nav: ArchiveNav; failed: boolean; onRetry: () => void }) {
  // HTML 里烤的是最新那个时期；带 ?y= 打开别的年份时，载荷没到之前就先换成那个时期，免得到了再跳一次。
  const [era, setEra] = useState<ArchiveNav['eras'][number] | null>(null)
  useEffect(() => {
    const { year } = initialArchiveView(window.location.search, nav.allYears.map((item) => item.year))
    const found = nav.eras.find((item) => year >= item.from && year <= item.to)
    // 地址只在浏览器里有，挂载后同步一次。
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (found && found.label !== nav.activeEraLabel) setEra(found)
  }, [nav])
  const shownYears = era
    ? nav.allYears.filter((item) => item.year >= era.from && item.year <= era.to).sort((a, b) => a.year - b.year)
    : nav.years
  return (
    <>
      <header className="ui-slide-down border-b border-line bg-base">
        <div className="site-header-container flex flex-wrap items-center gap-2 px-page py-3 sm:flex-nowrap sm:gap-3">
          <SiteNav active="archive" />
          {!failed && (
            <div aria-hidden className="contents">
              <div className="w-auto sm:ml-auto sm:w-full sm:max-w-[360px]">
                <div className="h-11 w-11 rounded-md border border-line bg-surface motion-safe:animate-pulse sm:h-9 sm:w-full" />
              </div>
              <div className="h-11 w-16 shrink-0 rounded-md border border-line bg-surface motion-safe:animate-pulse sm:h-9" />
            </div>
          )}
        </div>
      </header>
      <main className="ui-page-in site-container-wide px-page pb-16" aria-busy={!failed}>
        {failed ? (
          <div className="pt-10">
            <section className="px-window mt-8 px-5 py-10 sm:px-8">
              <div role="alert">
                <p className="text-lg font-semibold text-ink"><SiteText id="archive-load-failed-title" /></p>
                <p className="mt-2 measure-body text-body text-muted"><SiteText id="archive-load-failed-body" /></p>
                <button type="button" onClick={onRetry} className="px-btn mt-5">
                  <SiteText id="archive-load-retry" />
                </button>
              </div>
            </section>
          </div>
        ) : (
          <>
            <ArchiveHead />

            {/*
              时间定位：真的导航，不是占位。

              这一块只依赖各年各时期的标题，与那份 2.7MB 的档案载荷无关，
              但此前它要等载荷到齐才画得出来——在此之前用户看到的是一屏脉冲灰条。
              现在构建期就把它烤进 HTML：首屏立刻可读、可点、可分享。
              这些年份是真链接（`/archive/?y=YYYY`），载荷没到也能直接跳；
              载荷到达后 Timeline 接管同一块区域，长相一致，不会跳。
            */}
            <section aria-label="时间定位">
              <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
                {nav.eras.map((era) => (
                  <a
                    key={era.id}
                    href={`/archive/?y=${era.id === 'douyin' ? nav.latestYear : era.to}`}
                    className={`${ARCHIVE_ERA_CLASS} border-line bg-surface text-muted hover:bg-raised hover:text-ink`}
                  >
                    <ArchiveEraLabel label={era.label} detail={era.detail} />
                  </a>
                ))}
              </div>

              <div className="mt-7">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-meta text-faint"><SiteText id="archive-year-clues" /></h2>
                  <span className="text-meta text-faint"><SiteText id="archive-year-pick" vars={{ era: era?.label ?? nav.activeEraLabel }} /></span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
                  {shownYears.map((year) => (
                    <a key={year.year} href={`/archive/?y=${year.year}`} className={ARCHIVE_YEAR_CLASS}>
                      <ArchiveYearCard year={year.year} titles={year.titles} />
                    </a>
                  ))}
                </div>
              </div>
            </section>
          </>
        )}
      </main>
    </>
  )
}
