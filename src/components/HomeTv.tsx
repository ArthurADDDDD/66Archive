'use client'

import { useEffect, useRef, useState } from 'react'
import { yieldBgm } from '@/lib/bgm'
import { GALLERY_FEATURE_VIDEO as V } from '@/lib/gallery-feature-video'
import { proxyImage } from '@/lib/platforms'
import { useSiteTexts } from './LiveContentProvider'
import { PixelArt } from './PixelArt'

const bvid = V.url.split('/').at(-1)
/**
 * 哔哩哔哩的外链播放器。不登录只有 360P，当小电视看正好；要看清楚的人去原站。
 * 手机上默认那个播放器要再点一下才放，换它的 H5 版，打开电视就能看。
 */
const onPhone = () => /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)
function playerUrl(from: number) {
  const page = onPhone() ? 'www.bilibili.com/blackboard/html5mobileplayer.html' : 'player.bilibili.com/player.html'
  return `https://${page}?isOutside=true&bvid=${bvid}&p=1&autoplay=1&danmaku=0${from ? `&t=${from}` : ''}`
}

/** 屏幕上的封面：直接取图床的小图（这一张比走代理快，代理偶尔还会裂图），取不到再走代理，都不行就黑着屏 */
const COVERS = [`${V.cover}@960w_540h_1c.webp`, proxyImage(V.cover, 960)]

const KNOB = {
  w: 12,
  h: 12,
  rects: [[4, 0, 4, 12, '#241d33'], [2, 1, 8, 10, '#241d33'], [1, 2, 10, 8, '#241d33'], [0, 4, 12, 4, '#241d33'], [4, 1, 4, 10, '#b9c3da'], [2, 2, 8, 8, '#b9c3da'], [1, 4, 10, 4, '#b9c3da'], [3, 3, 6, 6, '#6f7799'], [5, 1, 2, 5, '#241d33']],
} as const
const ANTENNA = {
  w: 40,
  h: 16,
  rects: [
    ...Array.from({ length: 13 }, (_, i) => [6 + i, i + 1, 2, 1, '#b9c3da'] as const),
    ...Array.from({ length: 13 }, (_, i) => [32 - i, i + 1, 2, 1, '#b9c3da'] as const),
    [4, 0, 3, 3, '#ff8a3c'], [33, 0, 3, 3, '#ff8a3c'], [14, 13, 12, 3, '#5a3620'], [16, 12, 8, 1, '#7a4a2a'],
  ] as const,
}

/**
 * 首页第二屏：一台老电视，里面放《这么多个日夜》。
 * 点了「打开电视」才去取播放器，没点的人不会碰到第三方页面；旋钮旁边几个频道直接跳到片子的几个阶段。
 * 素材的逐条出处仍在画廊底部（GalleryFeatureVideo）。
 */
export function HomeTv() {
  const t = useSiteTexts()
  /** 开着的是第几个频道；关着是空的 */
  const [channel, setChannel] = useState<number | null>(null)
  const [snow, setSnow] = useState(false)
  const [coverTry, setCoverTry] = useState(0)
  const cover = COVERS[coverTry]
  const coverRef = useRef<HTMLImageElement>(null)
  const settle = useRef(0)
  /** 换台后左下角那块频道牌 */
  const [plate, setPlate] = useState(false)
  const fade = useRef(0)
  const on = channel !== null

  // 电视开着的时候，站里的背景音乐让一让
  useEffect(() => {
    if (!on) return
    yieldBgm(true)
    return () => yieldBgm(false)
  }, [on])
  useEffect(() => () => { window.clearTimeout(settle.current); window.clearTimeout(fade.current) }, [])
  // 页面还没接管时就已经裂掉的图，不会再触发 onError
  useEffect(() => {
    const img = coverRef.current
    if (img?.complete && img.naturalWidth === 0 && img.currentSrc) setCoverTry((n) => n + 1)
  }, [])

  const tune = (next: number | null) => {
    if (next === channel) return
    window.clearTimeout(settle.current)
    setChannel(next)
    setSnow(next !== null)
    window.clearTimeout(fade.current)
    setPlate(next !== null)
    // 播放器迟迟没有回音，雪花也不能一直挡着
    if (next !== null) settle.current = window.setTimeout(() => setSnow(false), 6000)
  }
  const loaded = () => {
    window.clearTimeout(settle.current)
    settle.current = window.setTimeout(() => setSnow(false), 500)
    // 手机上的播放器跳到中间时，会在左下角挂八秒「已为你定位至……」，频道牌正好待到它走
    window.clearTimeout(fade.current)
    fade.current = window.setTimeout(() => setPlate(false), channel && onPhone() ? 10500 : 3500)
  }

  return (
    <section id="home-tv" aria-labelledby="home-tv-title" className="slab-top tv-room scroll-mt-4">
      <div className="home-content-container px-page pt-14 sm:pt-16">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          <div className="min-w-0">
            <h2 id="home-tv-title" className="font-sign text-[2.25rem] leading-none text-ink sm:text-[3rem]">{t('home-tv-title')}</h2>
            <p className="mt-4 text-balance text-body text-muted">{t('home-tv-line')}</p>
          </div>
          <a href={V.url} target="_blank" rel="noopener noreferrer" data-analytics-event="source.open" data-analytics-target="bilibili" className="px-btn max-sm:hidden">{t('home-tv-hd')}</a>
        </div>

        <div className="tv">
          <span aria-hidden className="tv__antenna"><PixelArt art={ANTENNA} /></span>
          <span aria-hidden className="tv__plush"><PixelArt name="slimePlush" /></span>
          <div className="tv__box">
            <div className="tv__front">
              <div className="tv__glass">
                {on ? (
                  <iframe key={channel} src={playerUrl(V.chapters[channel].from)} title={V.title} allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowFullScreen onLoad={loaded} />
                ) : (
                  <button type="button" className="tv__off" onClick={() => tune(0)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {cover && <img ref={coverRef} src={cover} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setCoverTry((n) => n + 1)} />}
                    <span className="px-btn">▶<span className="max-sm:sr-only">{t('home-tv-on')}</span></span>
                  </button>
                )}
                {snow && <Snow />}
                {on && plate && <p key={`plate-${channel}`} aria-hidden className="tv__plate"><b>{channel + 1}</b>{V.chapters[channel].name}</p>}
              </div>
            </div>
            <div className="tv__panel">
              <span aria-hidden className="tv__knob" style={{ transform: `rotate(${(channel ?? 0) * 90}deg)` }}><PixelArt art={KNOB} /></span>
              <div className="tv__channels">
                {V.chapters.map((chapter, i) => (
                  <button key={chapter.name} type="button" aria-pressed={i === channel} onClick={() => tune(i)}>
                    <b>{i + 1}</b><span>{chapter.name}</span>
                  </button>
                ))}
              </div>
              <button type="button" className="tv__power" disabled={!on} onClick={() => tune(null)}>{t('home-tv-off')}</button>
              <span aria-hidden className="tv__grille" />
            </div>
          </div>
          <div aria-hidden className="tv__stand" />
        </div>
      </div>
      <div className="tv-floor">
        <div className="home-content-container px-page flex flex-wrap items-center gap-x-6 gap-y-4 py-6">
          <a href={V.url} target="_blank" rel="noopener noreferrer" data-analytics-event="source.open" data-analytics-target="bilibili" className="px-btn w-full sm:hidden">{t('home-tv-hd')}</a>
          <p className="text-meta text-ink/85">{V.uploader} · {V.date} · {V.duration}</p>
          <a href="/gallery/#gallery-feature-video-title" target="_blank" className="tap-area relative text-meta text-ink/85 underline decoration-ink/40 underline-offset-4 hover:text-ink">{t('home-tv-credits')}</a>
        </div>
      </div>
    </section>
  )
}

const GREYS = ['#17131f', '#3b3550', '#6f7799', '#b9c3da', '#fff6e6'] as const
/** 没信号的雪花 */
function Snow() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    const paint = () => {
      for (let y = 0; y < 36; y++) for (let x = 0; x < 64; x++) { ctx.fillStyle = GREYS[Math.floor(Math.random() * GREYS.length)]; ctx.fillRect(x, y, 1, 1) }
    }
    paint()
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(paint, 70)
    return () => window.clearInterval(timer)
  }, [])
  return <canvas ref={ref} aria-hidden width={64} height={36} className="tv__snow" />
}
