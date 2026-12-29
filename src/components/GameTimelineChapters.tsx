import Link from 'next/link'
import { SiteText } from './SiteText'
import { chapterDuration, jumpLabel, type GameChapter } from '@/lib/game-chapters'
import { chapterAnchors, clockSeconds } from '@/lib/share-moment'
import { ShareMomentButton } from './ShareMomentButton'

/**
 * 录像页的游戏章节。读者只需要知道每段是什么、多长、从哪看；
 * 审阅日期、基准录像、覆盖程度与核实状态属于内部校对口径，不在这里展示（docs/game-time.md §4）。
 * `reviewed` / `coverage` 仍由调用方传入，留给以后需要时使用。
 */
export function GameTimelineChapters({chapters, names, seriesNames = {}, entryId}: {
  entryId:string; chapters:GameChapter[]; names:Record<string,string>; seriesNames?:Record<string,string>; reviewed:string; coverage:string
}) {
  const anchors = chapterAnchors(chapters.map(c=>({page:c.page,startSec:clockSeconds(c.at)})))
  // 录像分了好几 P 时按钮上写明是哪一 P，不然每颗都像从头开始
  const manyParts = chapters.some(c=>c.page > 1)
  return <section className="site-container px-page py-10 sm:py-14" aria-labelledby="game-chapters-title" data-testid="recording-game-chapters">
    <h2 id="game-chapters-title" className="scroll-mt-24 text-h3 font-semibold text-ink"><SiteText id="entry-game-chapters-title" /></h2>
    <p className="mt-2 max-w-3xl text-meta leading-relaxed text-muted"><SiteText id="entry-game-chapters-note" vars={{ platform: chapters[0]?.jump?.platform === 'bilibili' ? 'B站' : 'AcFun' }} /></p>
    <ol className="mt-5 divide-y divide-line rounded-xl border border-line px-4 sm:px-6">
      {chapters.map((c,i)=><li key={c.index} id={anchors[i]} className="group/row flex scroll-mt-24 flex-col gap-3 py-4 target:bg-live/10 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="font-medium text-ink">{c.gameId ? <Link prefetch={false} href={`/games/${c.gameId}/`} className="underline decoration-line underline-offset-4 hover:text-live">{names[c.gameId] ?? c.gameId}</Link> : c.kind === 'break' && c.series ? <Link prefetch={false} href={`/series/${c.series}/`} className="underline decoration-line underline-offset-4 hover:text-live">{seriesNames[c.series] ?? c.series}</Link> : c.kind === 'break' ? (c.note ?? <SiteText id="entry-detail-game-kind-rest" />) : c.note && c.note !== '未归类片段' ? <>{c.note} · <SiteText id="entry-detail-game-kind-unclassified" /></> : <SiteText id="entry-detail-game-kind-unclassified" />}</p>
          <p className="mt-1 font-mono text-meta text-muted">P{c.page} {c.at} → P{c.endPage} {c.endAt}</p>
          <p className="mt-1 text-meta text-faint">约 {chapterDuration(c.durationSec)}{c.kind === 'game'
            ? null
            : <> · {c.kind === 'unknown'
              ? <SiteText id="entry-detail-game-unknown-hint" />
              : <SiteText id="entry-detail-game-break-note" />}</>}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
        <ShareMomentButton entryId={entryId} anchor={anchors[i]} kind="segment" />
        {c.jump && <a href={c.jump.url} target="_blank" rel="noopener noreferrer" className="ui-press inline-flex min-h-11 shrink-0 items-center justify-center rounded-control border border-live/40 px-4 py-2 text-control text-live hover:bg-live/10" data-chapter-index={c.index}>
          {jumpLabel(c.jump, c.jump.precision !== 'part' && manyParts ? `P${c.page} ${c.at}` : c.at, manyParts)} ↗
        </a>}
        </div>
      </li>)}
    </ol>
    {chapters.some(c=>c.jump?.platform==='acfun') && <p className="mt-3 text-meta text-faint"><SiteText id="entry-game-chapters-acfun-hint" /></p>}
  </section>
}
