'use client'

import dynamic from 'next/dynamic'
import type { WalkStop } from '@/lib/home-walk'
import type { TripStop } from '@/lib/tunnel'
import { MOON, WALK_ART, type WalkArt } from '@/lib/walk-art'
import { useSiteCopy, useSiteText } from './LiveContentProvider'
import { PixelArt } from './PixelArt'
import { PresenceIndicator } from './PresenceIndicator'
import { RotatingAvatar } from './RotatingAvatar'
import { Sturdy } from './Sturdy'

/**
 * 就地订阅表单照常服务端渲染（首屏 HTML 里就有，不跳），但 JS 单独成块：
 * 首页的 page chunk 也被编年史 / 录播室当作 SiteText 等组件的来源加载，
 * 表单写进 page chunk 等于让那两页白背一份。
 */
const LiveAlertInlineForm = dynamic(() => import('./LiveAlertInlineForm').then((mod) => mod.LiveAlertInlineForm))

/**
 * 那条路也单独成块，照样服务端渲染。原因同上，只是它更大：录播室、大事件本来各要白白多下八十多 KB。
 */
const HomeWalk = dynamic(() => import('./HomeWalk').then((mod) => mod.HomeWalk))
/** 手机上的手册在右上角，见 .home-book */
const EggBookButton = dynamic(() => import('./WalkTools').then((mod) => mod.EggBookButton))

/** 路上那只信箱，不带旁边的砒霜瓶 */
const MAILBOX: WalkArt = { w: 24, h: 30, rects: WALK_ART.mailbox.rects.slice(0, 14) }

/** 几颗星的位置（百分比）。写死，服务端和浏览器画的是同一片天。 */
const STARS = [[4, 14], [36, 8], [44, 30], [52, 12], [58, 40], [63, 20], [71, 9], [79, 33], [86, 14], [94, 26], [31, 38], [97, 6]] as const

/**
 * 首屏是一幅标题画面：天上是她的名字，地上是一条从 2010 走到现在的路，路下面是对话框。
 *
 * 「第一屏只有人，没有数字」的老规矩还在：路上遇到的是具体的几件事，不报场次、天数和总数。
 */
export function HomeHero({ historyYears, stops, trip }: { historyYears: number; stops: WalkStop[]; trip: TripStop[] }) {
  const copy = useSiteCopy()
  const alertLead = useSiteText('home-live-alert-lead')
  const heroBody = copy.hero.body.map((line) =>
    line.replace('{archiveYears}', historyYears.toString()).replace(/^十六年/, `${historyYears}年`),
  )

  const intro = (
    <>
      {copy.hero.eyebrow && <p className="text-control text-muted">{copy.hero.eyebrow}</p>}
      <p className="text-body text-ink max-sm:text-[1rem] max-sm:leading-[1.65] sm:[text-wrap:wrap]">
        {heroBody.map((line, index) => (
          <span key={index}>
            {line}
            {index < copy.hero.body.length - 1 && <br className="hidden sm:block" />}
          </span>
        ))}
      </p>
    </>
  )

  return (
    <section id="home-top" className="home-stage w-full scroll-mt-4">
      <div aria-hidden className="home-stars">
        {STARS.map(([left, top]) => <i key={`${left}-${top}`} style={{ left: `${left}%`, top: `${top}%` }} />)}
      </div>

      {/* 手机上第一屏只有名字、路和对话框，订阅在它下面、滑一下才到（见 .home-play）；宽屏订阅在天空右侧。 */}
      <div className="home-content-container max-lg:contents lg:relative lg:flex lg:flex-1 lg:items-end lg:justify-between lg:gap-10 lg:px-page lg:pb-2">
        <h1 className="home-logo px-page pt-3 sm:pt-10 lg:px-0 lg:pt-0">{copy.hero.title}<span aria-hidden className="home-logo__66"><i>6</i><i>6</i></span></h1>
        {/* 月亮挂在右上角，右边和订阅框对齐，不动 */}
        <div aria-hidden className="home-moon"><PixelArt art={MOON} /></div>
        <div className="home-book"><EggBookButton /></div>
        {/* 「找录像」12-03、「开始 ↓」12-06 先后按站长意见去掉：首屏只留标题、简介和就地订阅。 */}
        <div className="relative order-last w-full bg-[rgb(var(--facade-ground))] px-page pb-10 pt-14 lg:order-none lg:max-w-[26rem] lg:bg-transparent lg:px-0 lg:pb-3 lg:pt-0">
          <PixelArt art={MAILBOX} className="home-mailbox lg:hidden" />
          {/* 开播提醒就地填写：不弹窗、不定时出现。浏览器通知只在弹窗里（页脚与直播面板可以打开）。 */}
          <LiveAlertInlineForm target="live-alert-home" lead={alertLead} collapsible className="max-w-[28rem]" />
          <PresenceIndicator pageKey="home" mode="global" className="home-here mt-3" />
        </div>
      </div>

      {/* 小游戏在哪个内核上跑不起来，就只留这段介绍，下面的页面照常 */}
      <Sturdy fallback={<div className="home-content-container px-page pb-10 pt-6">{intro}</div>}>
        <HomeWalk stops={stops} trip={trip} endLabel={copy.hero.status} portrait={<RotatingAvatar />} intro={intro} />
      </Sturdy>
    </section>
  )
}
