'use client'

import { tint } from '@/lib/tone'
import { useId, useMemo, useState } from 'react'
import { filterGameList } from '@/lib/game-list-filter'
import type { GameAliasMap } from '@/lib/archive-search'
import { PLATFORM_META } from '@/lib/platforms'
import { gameColor } from '@/lib/ui'
import type { Platform } from '@/lib/schema'
import { eraTone } from '@/config/site'

export type Filters = {
  q: string
  platforms: string[]
  types: string[]
  games: string[]
  onlyAlive: boolean
}

export const EMPTY_FILTERS: Filters = { q: '', platforms: [], types: [], games: [], onlyAlive: false }

type Props = {
  filters: Filters
  set: (f: Partial<Filters>) => void
  platformCounts: [string, number][]
  gameCounts: { id: string; name: string; count: number }[]
  /** 游戏 id → 搜索用别名；列表查找也认别名（「PUBG」找到《绝地求生》）。 */
  gameAliases?: GameAliasMap
  total: number
  matched: number
}

function toggle(list: string[], v: string) {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v]
}

export function FilterRail({ filters, set, platformCounts, gameCounts, gameAliases, total, matched }: Props) {
  const gamePeak = Math.max(1, ...gameCounts.map((game) => game.count))
  // 列表查找词只活在这块面板里：不进 filters、不写 URL，关掉面板就清空。
  const [gameKeyword, setGameKeyword] = useState('')
  const gameListId = useId()
  const shownGames = useMemo(() => filterGameList(gameCounts, gameKeyword, gameAliases), [gameCounts, gameKeyword, gameAliases])
  // 已选的游戏单独列在查找框上面：查找词一变，被选中的那几行可能从列表里滤掉，
  // 但选择本身还在——这里始终看得见、点得掉。
  const selectedGames = useMemo(
    () => filters.games.map((id) => gameCounts.find((game) => game.id === id) ?? { id, name: id, count: 0 }),
    [filters.games, gameCounts],
  )
  const keywordActive = gameKeyword.trim() !== ''
  const dirty =
    filters.q || filters.platforms.length || filters.types.length || filters.games.length || filters.onlyAlive

  return (
    <div className="space-y-6">
      <Section label="类型">
        <div className="flex gap-1.5">
          {[
            { id: 'video', name: '视频', color: eraTone.video },
            { id: 'live', name: '直播', color: eraTone.live },
          ].map((t) => {
            const on = filters.types.includes(t.id)
            return (
              <button
                key={t.id}
                data-analytics-event="filter.use"
                data-analytics-target="type"
                onClick={() => set({ types: toggle(filters.types, t.id) })}
                aria-pressed={on}
                className="ui-press flex flex-1 items-center justify-center gap-1.5 rounded border py-2.5 text-meta sm:py-1.5"
                style={{
                  borderColor: on ? t.color : 'rgb(var(--c-line))',
                  color: on ? t.color : 'rgb(var(--c-muted))',
                  background: on ? tint(t.color, 8) : 'transparent',
                }}
              >
                <span className="inline-block h-2 w-2 rounded-sm" style={{ background: t.color }} />
                {t.name}
              </button>
            )
          })}
        </div>
      </Section>

      <Section label="平台">
        <div className="flex flex-wrap gap-1.5">
          {platformCounts.map(([p, n]) => {
            const meta = PLATFORM_META[p as Platform]
            const on = filters.platforms.includes(p)
            return (
              <button
                key={p}
                data-analytics-event="filter.use"
                data-analytics-target="platform"
                onClick={() => set({ platforms: toggle(filters.platforms, p) })}
                aria-pressed={on}
                className="ui-press rounded border px-2 py-2 text-meta tnum sm:py-1"
                style={{
                  borderColor: on ? meta?.color : 'rgb(var(--c-line))',
                  color: on ? meta?.color : 'rgb(var(--c-muted))',
                  background: on ? tint(meta?.color, 8) : 'transparent',
                }}
              >
                {meta?.name ?? p} <span className="opacity-50">{n}</span>
              </button>
            )
          })}
        </div>
      </Section>

      <Section label={`游戏 · ${gameCounts.length}`}>
        {selectedGames.length > 0 && (
          <div className="mb-3">
            <p className="mb-1.5 text-meta text-faint">已选 {selectedGames.length} 款 · 点一下取消</p>
            <ul className="flex flex-wrap gap-1.5">
              {selectedGames.map((g) => (
                <li key={g.id}>
                  <button
                    type="button"
                    data-analytics-event="filter.use"
                    data-analytics-target="game"
                    onClick={() => set({ games: filters.games.filter((id) => id !== g.id) })}
                    aria-label={`取消选择 ${g.name}`}
                    className="ui-press flex min-h-9 items-center gap-1.5 rounded border border-line bg-raised px-2 py-1 text-meta text-ink hover:border-muted"
                  >
                    <span aria-hidden className="inline-block h-2 w-2 shrink-0 rounded-sm" style={{ background: gameColor(g.id) }} />
                    <span className="max-w-[12rem] truncate">{g.name}</span>
                    <span aria-hidden className="text-faint">×</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="relative mb-2">
          <input
            type="search"
            value={gameKeyword}
            onChange={(event) => setGameKeyword(event.target.value)}
            placeholder="在列表里找游戏"
            aria-label="在游戏列表中查找"
            aria-controls={gameListId}
            autoComplete="off"
            enterKeyHint="search"
            className="w-full rounded border border-line bg-base/40 px-2.5 py-2 text-meta text-ink placeholder:text-faint focus:border-live focus:outline-none sm:py-1.5"
          />
        </div>
        {/* 读屏用户听得到查找结果有多少条；视觉上只在查找时才显示这行。 */}
        <p aria-live="polite" className={keywordActive ? 'mb-1.5 text-meta text-faint tnum' : 'sr-only'}>
          {keywordActive ? `找到 ${shownGames.length} 款` : ''}
        </p>

        {shownGames.length === 0 ? (
          <div className="rounded border border-dashed border-line px-3 py-4 text-center text-meta text-muted">
            <p>列表里没有名称包含「{gameKeyword.trim()}」的游戏。</p>
            <button type="button" onClick={() => setGameKeyword('')} className="ui-press mt-2 text-live underline underline-offset-4">
              清空查找
            </button>
          </div>
        ) : (
        /* 这份列表动辄几百行，只靠灰字排下去读不出轻重：
            每行垫一条按场次归一化的底纹，量级本身成为可以扫视的形状。 */
        <ul id={gameListId} className="max-h-64 space-y-px overflow-y-auto pr-1">
          {shownGames.map((g) => {
            const on = filters.games.includes(g.id)
            const share = Math.round((g.count / gamePeak) * 100)
            return (
              <li key={g.id}>
                <button
                  data-analytics-event="filter.use"
                  data-analytics-target="game"
                  onClick={() => set({ games: toggle(filters.games, g.id) })}
                  aria-pressed={on}
                  className={`ui-press relative flex w-full items-center gap-2 overflow-hidden rounded px-1.5 py-2 text-left text-meta sm:py-1 ${
                    on ? 'bg-raised text-ink' : 'text-muted hover:bg-surface hover:text-ink'
                  }`}
                >
                  <span
                    aria-hidden
                    className="absolute inset-y-0 left-0"
                    style={{ width: `${share}%`, background: gameColor(g.id), opacity: on ? 0.22 : 0.12 }}
                  />
                  <span className="relative inline-block h-2 w-2 shrink-0 rounded-sm" style={{ background: gameColor(g.id) }} />
                  <span className="relative min-w-0 flex-1 truncate">{g.name}</span>
                  <span className="relative font-mono text-meta tabular-nums text-ink">{g.count}</span>
                </button>
              </li>
            )
          })}
        </ul>
        )}
      </Section>

      <Section label="来源">
        <label className="ui-press flex cursor-pointer items-center gap-2 rounded px-1 py-2 text-meta text-muted hover:bg-raised/60 hover:text-ink sm:py-1">
          <input
            type="checkbox"
            data-analytics-event="filter.use"
            data-analytics-target="confidence"
            checked={filters.onlyAlive}
            onChange={(e) => set({ onlyAlive: e.target.checked })}
            className="h-3.5 w-3.5 accent-live"
          />
          只看还能打开的
        </label>
      </Section>

      <div className="border-t border-line pt-4 text-meta text-faint tnum">
        <div>
          <span className="font-mono text-[0.9375rem] font-semibold text-ink">{matched.toLocaleString()}</span> / {total.toLocaleString()} 条
        </div>
        {dirty && (
          <button onClick={() => set({ ...EMPTY_FILTERS, q: filters.q })} className="ui-press mt-2 rounded-sm text-live underline underline-offset-4">
            清除筛选
          </button>
        )}
      </div>
    </div>
  )
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <h4 className="mb-2 text-meta text-faint">{label}</h4>
      {children}
    </div>
  )
}
