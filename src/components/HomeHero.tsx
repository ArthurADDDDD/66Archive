'use client'

import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { PresenceIndicator } from './PresenceIndicator'
import { RotatingAvatar } from './RotatingAvatar'
import { useSiteCopy, useSiteText } from './LiveContentProvider'
import dynamic from 'next/dynamic'
import { eraColors } from '@/config/site'
import { MosaicSplash } from './mosaic/MosaicSplash'

/**
 * 就地订阅表单照常服务端渲染（首屏 HTML 里就有，不跳），但 JS 单独成块：
 * 首页的 page chunk 也被编年史 / 录播室当作 SiteText 等组件的来源加载，
 * 表单写进 page chunk 等于让那两页白背一份。
 */
const LiveAlertInlineForm = dynamic(() => import('./LiveAlertInlineForm').then((mod) => mod.LiveAlertInlineForm))

export function HomeHero({ nowYear, historyYears }: { nowYear: string; historyYears: number }) {
  const copy = useSiteCopy()
  const alertLead = useSiteText('home-live-alert-lead')
  const heroBody = copy.hero.body.map((line) =>
    line.replace('{archiveYears}', historyYears.toString()).replace(/^十六年/, `${historyYears}年`),
  )
  const rootRef = useRef<HTMLElement>(null)
  const spotlightRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<number | null>(null)
  const [pressed, setPressed] = useState(false)

  useEffect(() => () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
  }, [])

  function updatePointer(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === 'touch' || !window.matchMedia('(pointer: fine)').matches) return
    const root = rootRef.current
    if (!root) return
    const rect = root.getBoundingClientRect()
    const x = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1))
    const y = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1))
    // 光斑中心对准鼠标：记的是相对聚光层中心的偏移（聚光层横向铺满视口、上下各延伸 24svh）。
    const spot = spotlightRef.current?.getBoundingClientRect()
    const sx = spot ? event.clientX - (spot.left + spot.width / 2) : 0
    const sy = spot ? event.clientY - (spot.top + spot.height / 2) : 0

    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
    frameRef.current = requestAnimationFrame(() => {
      root.style.setProperty('--hero-x', x.toFixed(3))
      root.style.setProperty('--hero-y', y.toFixed(3))
      root.style.setProperty('--hero-sx', `${sx.toFixed(1)}px`)
      root.style.setProperty('--hero-sy', `${sy.toFixed(1)}px`)
    })
  }

  function resetPointer() {
    const root = rootRef.current
    if (!root) return
    root.style.setProperty('--hero-x', '0')
    root.style.setProperty('--hero-y', '0')
    root.style.setProperty('--hero-sx', '0px')
    root.style.setProperty('--hero-sy', '0px')
    setPressed(false)
  }

  return (
    <section
      id="home-top"
      ref={rootRef}
      className="home-hero relative home-content-container flex min-h-[80svh] w-full scroll-mt-4 flex-col justify-center px-page pb-10 pt-12 sm:pb-16 sm:pt-16 lg:min-h-0 lg:flex-1 lg:pb-24 lg:pt-20"
      onPointerMove={updatePointer}
      onPointerLeave={resetPointer}
    >
      <div ref={spotlightRef} className="home-hero__spotlight pointer-events-none absolute -bottom-[24svh] -top-[24svh] left-1/2 hidden w-screen -translate-x-1/2 sm:block" />

      {/* 手机保持小尺寸 blur 柔光；sm 起改用径向渐变画同样的柔光（见下方 style）。
          100px 级的 filter: blur() 在桌面 Chrome 上每一帧都要重算（光晕随鼠标视差移动、
          首屏还有转圈的轨道），实测首屏每帧多花约 70ms，整屏明显发卡；渐变只栅格化一次。
          这也顺带解决了 iPad Safari 把大尺寸 blur 合成层裁成矩形色块的问题。 */}
      <div className="home-hero__glow home-hero__glow--right pointer-events-none absolute -right-24 -top-40 h-[280px] w-[280px] rounded-full bg-live/10 blur-[60px]" />
      <div className="home-hero__glow home-hero__glow--left pointer-events-none absolute -left-44 top-24 h-[240px] w-[240px] rounded-full bg-today/10 blur-[60px]" />

      <div className="relative grid w-full gap-10 lg:max-w-4xl lg:grid-cols-[1.15fr_.85fr] lg:items-center lg:gap-8 xl:max-w-none xl:gap-12">
        <div className="ui-reveal">
          <div className="home-hero__copy">
          <div className="home-hero__status inline-flex items-center gap-2 rounded-full border border-live/30 bg-live/5 px-3 py-1.5 text-meta uppercase tracking-[0.16em] text-live tnum">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-live" />
            2010 — {nowYear}{copy.hero.status ? ` · ${copy.hero.status}` : ''}
          </div>
          {copy.hero.eyebrow && <p className="mt-7 text-meta uppercase tracking-[0.22em] text-faint">{copy.hero.eyebrow}</p>}
          <h1 className="mt-3 text-hero font-bold tracking-[-0.01em] text-ink">{copy.hero.title}</h1>
          <p className="measure-body mt-6 text-body text-muted">
            {heroBody.map((line, index) => (
              <span key={index}>
                {line}
                {index < copy.hero.body.length - 1 && <br className="hidden sm:block" />}
              </span>
            ))}
          </p>
            {/* 「找录像」12-03、「开始 ↓」12-06 先后按站长意见去掉：首屏只留标题、简介和就地订阅。 */}
            {/* 开播提醒就地填写：不弹窗、不定时出现。浏览器通知只在弹窗里（页脚与直播面板可以打开）。 */}
            <LiveAlertInlineForm target="live-alert-home" lead={alertLead} collapsible className="mt-7 max-w-[28rem] sm:mt-9" />
            <PresenceIndicator pageKey="home" mode="global" className="mt-4" />
          </div>
        </div>

        <div className="ui-reveal ui-delay-1 relative">
          <div
            className="home-hero__orbit relative mx-auto aspect-square w-full max-w-[300px] select-none sm:max-w-[440px]"
            data-pressed={pressed ? 'true' : 'false'}
            onPointerDown={(event) => {
              if (event.pointerType !== 'touch') setPressed(true)
            }}
            onPointerUp={() => setPressed(false)}
            onPointerCancel={() => setPressed(false)}
          >
            <div className="home-hero__ring home-hero__ring--outer absolute inset-[8%] animate-[spin_35s_linear_infinite] rounded-full border border-dashed border-line" />
            <div className="home-hero__ring home-hero__ring--inner absolute inset-[22%] animate-[spin_24s_linear_infinite_reverse] rounded-full border border-live/20" />
            <div className="home-hero__core absolute inset-[34%] rounded-full bg-gradient-to-br from-live/25 via-raised to-today/20 shadow-[0_0_90px_rgba(91,200,232,0.16)]" />
            <div className="absolute inset-0 flex items-center justify-center text-center">
              <div className="home-hero__avatar relative h-[38%] w-[38%] overflow-hidden rounded-full border-4 border-base/80 shadow-[0_0_35px_rgba(91,200,232,0.24)] ring-1 ring-live/40">
                <RotatingAvatar />
              </div>
            </div>
            {[
              ['12%', '48%', eraColors.video],
              ['78%', '18%', eraColors.live],
              ['83%', '72%', eraColors.douyin],
              ['25%', '82%', '#A78BFA'],
            ].map(([left, top, color], index) => (
              <span
                key={index}
                className="home-hero__node absolute h-3 w-3 rounded-full shadow-[0_0_20px_currentColor]"
                style={{ left, top, color, background: color }}
              />
            ))}
          </div>
          {/* 开屏：每个会话第一次进首页播一次。设了「下次自动跳过」的人，头像下方会多一个「重看开屏」。
              绝对定位，按钮出现时不挤动首屏。 */}
          <div className="pointer-events-none absolute inset-x-0 -bottom-2 flex justify-center">
            <MosaicSplash className="pointer-events-auto" />
          </div>
        </div>
      </div>

      <style jsx>{`
        /* 色标按「520px 圆 + blur(100px)」「460px 圆 + blur(110px)」的高斯衰减曲线算出，
           盒子向外扩到模糊范围（中心不动），外观与原先的 blur 光晕一致。 */
        @media (min-width: 640px) {
          .home-hero__glow--right {
            width: 1040px;
            height: 1040px;
            margin: -260px -260px 0 0;
            filter: none;
            background: radial-gradient(
              closest-side,
              rgba(91, 200, 232, 0.097) 0%,
              rgba(91, 200, 232, 0.093) 15%,
              rgba(91, 200, 232, 0.078) 30%,
              rgba(91, 200, 232, 0.062) 40%,
              rgba(91, 200, 232, 0.042) 50%,
              rgba(91, 200, 232, 0.024) 60%,
              rgba(91, 200, 232, 0.011) 70%,
              rgba(91, 200, 232, 0.004) 80%,
              rgba(91, 200, 232, 0.001) 90%,
              rgba(91, 200, 232, 0) 100%
            );
          }

          .home-hero__glow--left {
            width: 1032px;
            height: 1032px;
            margin: -286px 0 0 -286px;
            filter: none;
            background: radial-gradient(
              closest-side,
              rgba(229, 86, 138, 0.089) 0%,
              rgba(229, 86, 138, 0.083) 15%,
              rgba(229, 86, 138, 0.065) 30%,
              rgba(229, 86, 138, 0.048) 40%,
              rgba(229, 86, 138, 0.031) 50%,
              rgba(229, 86, 138, 0.018) 60%,
              rgba(229, 86, 138, 0.008) 70%,
              rgba(229, 86, 138, 0.003) 80%,
              rgba(229, 86, 138, 0.001) 90%,
              rgba(229, 86, 138, 0) 100%
            );
          }
        }
      `}</style>
    </section>
  )
}
