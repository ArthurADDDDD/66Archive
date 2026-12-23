import { sourceVersionNames } from '@/lib/source-groups'
import { ShareMomentButton } from './ShareMomentButton'

type VersionSource = {
  url: string
  kind: string
  status: string
  parts?: number
  partDetails?: unknown[]
  accountName?: string
  label?: string
  entryTitle: string
}

/** 同一个录播号的几个版本：来源卡片里的一排切换按钮。条目页与录播室展开面板共用。 */
export function SourceVersions({
  sources,
  indexes,
  selectedIndex,
  onSelect,
  pageTitle,
  entryId,
  anchors,
  anchorIds = false,
}: {
  sources: VersionSource[]
  indexes: number[]
  selectedIndex: number
  onSelect: (index: number) => void
  pageTitle: string
  entryId: string
  anchors: string[]
  /** 只有条目页把锚点写成 id；录播室里同时展开几条时不该抢锚点 */
  anchorIds?: boolean
}) {
  const names = sourceVersionNames(indexes.map((index) => sources[index]), pageTitle)
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {indexes.map((index, position) => {
        const source = sources[index]
        const selected = index === selectedIndex
        const parts = source.parts ?? source.partDetails?.length
        return (
          <span key={source.url} id={anchorIds ? anchors[index] : undefined} className="group/row flex min-w-0 max-w-full scroll-mt-24 items-center rounded-lg target:bg-live/10">
            <button
              type="button"
              aria-pressed={selected}
              onClick={() => onSelect(index)}
              className={`ui-press min-h-11 min-w-0 rounded-lg border px-3 py-1.5 text-left text-meta transition-colors sm:min-h-9 ${
                selected ? 'border-live/55 bg-live/10 text-ink' : 'border-line bg-base/35 text-muted hover:border-muted hover:text-ink'
              }`}
            >
              {names[position]}
              {parts ? <span className="ml-1.5 font-mono text-[10px] text-live tnum">{parts}P</span> : null}
              {source.status === 'dead' && <span className="ml-1.5 text-faint">已失效</span>}
            </button>
            <ShareMomentButton entryId={entryId} anchor={anchors[index]} kind="source" />
          </span>
        )
      })}
    </div>
  )
}
