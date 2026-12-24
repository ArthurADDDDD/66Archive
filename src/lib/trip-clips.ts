/**
 * 时光隧道里那块屏幕上放的画面：从她的录像里截几秒，缩成 128×72、三十来个平色，拼成一张长条图。
 * 站上不放视频文件，这里只有图片；想看原片去 `from`。键是大事件里的同一个 id。
 */
export type TripClip = {
  frames: number
  from: string
  /** 第几帧到第几帧打字幕；字在 SITE_COPY.texts（home-trip-say-*），按顺序对上 */
  say?: readonly (readonly [number, number])[]
}

export const CLIP_W = 128
export const CLIP_H = 72
/** 长条图一行排几帧 */
export const CLIP_COLS = 8
export const CLIP_FPS = 8

export const TRIP_CLIPS: Record<string, TripClip> = {
  'ocarina-remake-launch': { frames: 44, from: 'https://www.bilibili.com/video/BV17yxX65EvM' },
  'postpartum': { frames: 44, from: 'https://www.bilibili.com/video/BV1toay6REAB', say: [[1, 24], [25, 44]] },
  'split-fiction-2025': { frames: 44, from: 'https://www.bilibili.com/video/BV1toay6REAB', say: [[20, 44]] },
  'black-myth-era': { frames: 38, from: 'https://www.bilibili.com/video/BV1toay6REAB', say: [[2, 38]] },
  'anniversary-2023-eight-years': { frames: 44, from: 'https://www.bilibili.com/video/BV1toay6REAB', say: [[1, 15], [16, 34]] },
  'wedding-2022': { frames: 47, from: 'https://www.bilibili.com/video/BV1toay6REAB', say: [[14, 47]] },
  'birthday-2022-pikachu': { frames: 47, from: 'https://www.bilibili.com/video/BV1Lt4y1c7yn' },
  'anniversary-2022-warm-wind': { frames: 48, from: 'https://www.bilibili.com/video/BV1tu411m7im' },
  'number-723': { frames: 55, from: 'https://www.bilibili.com/video/BV1cj411d7pX', say: [[1, 16], [18, 33], [34, 43], [44, 55]] },
  'kuanian-2020': { frames: 44, from: 'https://www.bilibili.com/video/BV1ty4y127jD' },
  'jump-king': { frames: 47, from: 'https://www.bilibili.com/video/BV1d4411R75b' },
  'spring-dance-2019': { frames: 48, from: 'https://www.bilibili.com/video/BV1o4411M7Sw' },
  'anniversary-2018-gala': { frames: 37, from: 'https://www.bilibili.com/video/BV1toay6REAB', say: [[1, 11], [12, 37]] },
  'getting-over-it': { frames: 45, from: 'https://www.bilibili.com/video/BV1Tx411L7Vr' },
  'birthday-2017-dazhou-song': { frames: 50, from: 'https://www.bilibili.com/video/BV1toay6REAB', say: [[1, 14], [15, 29], [30, 50]] },
  'morimi-2017': { frames: 48, from: 'https://www.bilibili.com/video/BV12x41167mo' },
  'geometry-dash-2017': { frames: 45, from: 'https://www.bilibili.com/video/BV1Mx411C7rd' },
  'binge-game': { frames: 48, from: 'https://www.bilibili.com/video/BV1toay6REAB', say: [[12, 22], [26, 48]] },
}

export const clipSrc = (id: string) => `/images/home/trip/${id}.webp`
