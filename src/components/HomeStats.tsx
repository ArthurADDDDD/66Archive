import Link from 'next/link'
import type { HomepageData } from '@/lib/narrative'
import { Reveal } from './Reveal'
import { HomeEraDistribution } from './HomeEraDistribution'
import { LiveSectionHeading } from './LiveSection'
import { SiteText } from './SiteText'

/**
 * 首页尾声：「三段日子」，三个存档位，选一个就从那一段开始看。
 *
 * 这里不出现任何条数。上一版用分布条比较「哪一段留下的最多」，仍然是在给她的产出排高低；
 * 一段日子值不值得翻开，不取决于它有多少条。
 *
 * 小标与标题是后台「站点文案 · 首页区块」的 `home-stats`；幕名与年份跟着后台「三幕」走。
 */
export function HomeStats({ data }: { data: HomepageData }) {
  const actRows = data.acts
  const firstYear = 2010
  const latestYear = data.now.year
  const yearsSet = new Set(data.years)
  const gapYears: string[] = []
  for (let y = Number(firstYear); y <= Number(latestYear); y++) {
    const s = String(y)
    // 停播那两年本身是叙事的一部分，不算缺口
    if (s === '2023' || s === '2024') continue
    if (!yearsSet.has(s)) gapYears.push(s)
  }

  return (
    <section id="home-stats" className="slab-top scroll-mt-4 bg-surface/50 py-14 sm:py-[clamp(4.5rem,8vw,8rem)]">
      <div className="home-content-container px-page">
        <Reveal>
          <LiveSectionHeading sectionId="home-stats" />

          <div className="mt-8 w-full">
            <HomeEraDistribution
              rows={actRows.map((a) => ({ id: a.act.id, color: a.act.color, years: a.act.years, label: a.act.label }))}
            />
            {gapYears.length > 0 && (
              <p className="measure-body mt-6 text-control text-faint">
                <SiteText id="home-stats-gap" vars={{ years: gapYears.join('、') }} />
              </p>
            )}
          </div>

          <div className="mt-8">
            <Link
              href="/archive/"
              prefetch={false}
              className="px-btn"
            >
              <SiteText id="home-stats-archive" />
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
