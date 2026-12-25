/**
 * 最后一幕那颗会变老的太阳：66 秒一轮，到点炸掉，这一幕从头再来（前面两幕不动）。
 * 出处是她 2022 年 4 月玩的《星际拓荒》，那里面一轮是 22 分钟；这里换成三个 22 秒。
 * 这里只算时间和每一格的颜色，不碰页面，测试也用它。
 */
export const ROUND = 66
/** 剩这么多秒的时候，大家停下手里的事，一起抬头看 */
export const LAST = 10
/** 戳几下太阳就到最后十秒 */
const POKES = 3
const POKE = Math.ceil((ROUND - LAST) / POKES)

/** 戳一下少掉一截；已经是最后十秒了就不再催 */
export const poked = (left: number) => (left <= LAST ? left : Math.max(LAST, left - POKE))

export type SunAge = 'young' | 'old' | 'red' | 'last'
export const ageOf = (left: number): SunAge => (left <= LAST ? 'last' : left <= 22 ? 'red' : left <= 44 ? 'old' : 'young')

/** 炸的那几拍（毫秒）：塌成一点、冲击波推过来、全黑、睁眼。光只亮一次、慢慢铺开，不闪 */
export const BLAST = { shrink: 900, burst: 3000, dark: 1300, wake: 1500 } as const
export type Blast = keyof typeof BLAST
export const BLAST_ORDER: readonly Blast[] = ['shrink', 'burst', 'dark', 'wake']

type Tone = readonly [r: number, g: number, b: number]
const mix = (a: Tone, b: Tone, k: number): Tone => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
/** 从里到外：最亮的一块、身子、边上、黑子、日冕 */
const YOUNG: readonly Tone[] = [[255, 248, 208], [255, 216, 92], [255, 168, 50], [240, 138, 36], [255, 190, 84]]
const RED: readonly Tone[] = [[255, 200, 140], [242, 122, 66], [204, 70, 48], [150, 42, 44], [232, 92, 60]]
const PALE: readonly Tone[] = [[246, 251, 255], [214, 232, 252], [169, 198, 238], [140, 172, 222], [169, 198, 238]]

/** 4×4 的网点：像素画里没有半透明，靠疏密 */
const DOTS = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const dot = (x: number, y: number) => (DOTS[(y & 3) * 4 + (x & 3)] + 0.5) / 16
/** 每个数一个固定的「随机数」 */
const chance = (n: number) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v) }
const TAU = Math.PI * 2

/** 太阳那张画布多少格见方：留够日冕和火舌的地方 */
export const SUN_BOX = 88
/** 还剩 `left` 秒时的半径（格）：越来越胀，最后十秒胀得更快 */
export const sunRadius = (left: number) => 13 + 5 * (1 - left / ROUND) + 5 * Math.max(0, 1 - left / LAST)

/**
 * 画一帧。`t` 是秒，`left` 还剩几秒，`fall` 是塌缩到哪了（0 还没塌，1 只剩一个点）。
 * `still`：系统设了减少动画，不脉动不抖。
 */
export function paintSun(data: Uint8ClampedArray, { t, left, fall = 0, still = false }: { t: number; left: number; fall?: number; still?: boolean }) {
  data.fill(0)
  const old = Math.round((1 - left / ROUND) * 12) / 12
  /** 0～1：最后十秒越来越不稳 */
  const panic = Math.max(0, 1 - left / LAST)
  const clock = still ? 0 : t
  const tones = YOUNG.map((one, i) => mix(mix(one, RED[i], old), PALE[i], Math.min(1, fall * 1.3)))
  const beat = still ? 0 : Math.sin(clock * (1.6 + panic * 5)) * (0.5 + panic * 0.7)
  const R = Math.max(1.5, (sunRadius(left) + beat) * (1 - fall) ** 1.6)
  const shake = still ? 0 : panic * 1.6 * (1 - fall)
  const step = Math.floor(clock * 14)
  const cx = SUN_BOX / 2 + Math.round((chance(step) - 0.5) * 2 * shake)
  const cy = SUN_BOX / 2 + Math.round((chance(step + 500) - 0.5) * 2 * shake)
  const put = (x: number, y: number, tone: Tone, alpha = 255) => {
    if (x < 0 || y < 0 || x >= SUN_BOX || y >= SUN_BOX) return
    const at = (y * SUN_BOX + x) * 4
    data[at] = tone[0]; data[at + 1] = tone[1]; data[at + 2] = tone[2]; data[at + 3] = alpha
  }
  const reach = R * (0.5 + old * 0.2 + panic * 0.25)
  for (let y = 0; y < SUN_BOX; y++) for (let x = 0; x < SUN_BOX; x++) {
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy]
    const d = Math.sqrt(dx * dx + dy * dy)
    if (d < R) {
      // 表面在慢慢翻滚；光从左上来
      const boil = Math.sin(dx * 0.42 + clock * 0.9 + Math.sin(dy * 0.33 - clock * 0.5) * 1.8) + Math.sin(dy * 0.5 - clock * 0.7 + Math.sin(dx * 0.27 + clock * 0.4) * 2)
      const shade = (d / R) ** 2 * 0.95 + (dx + dy) / R * 0.12 + boil * (0.1 + old * 0.06) + (dot(x, y) - 0.5) * 0.16
      put(x, y, tones[shade < 0.24 ? 0 : shade < 0.74 ? 1 : shade < 1.12 ? 2 : 3])
      continue
    }
    if (fall > 0.75) continue
    // 日冕：一圈长短不齐的光，慢慢转，越往外网点越稀
    const angle = Math.atan2(dy, dx)
    const far = reach * (1 + 0.38 * Math.sin(angle * 7 + clock * 0.6) + 0.3 * Math.sin(angle * 12 - clock * 0.9))
    const q = (d - R) / Math.max(1, far)
    if (q < 0.22) put(x, y, tones[4], 235)
    else if (q < 1 && (1 - q) * 0.85 > dot(x, y)) put(x, y, tones[4], q < 0.55 ? 190 : 120)
  }
  if (still || fall > 0) return
  // 火舌：从边上拱起来又落回去，越老越多
  const tongues = 2 + Math.round(old * 3 + panic * 3)
  for (let i = 0; i < tongues; i++) {
    const life = clock / (3.4 - panic * 1.6) + i * 0.37
    const [seed, k] = [Math.floor(life) * 7 + i * 31, life % 1]
    const angle = chance(seed) * TAU
    const [high, wide] = [Math.sin(k * Math.PI) * (4 + chance(seed + 1) * 5 + panic * 3), 0.16 + chance(seed + 2) * 0.14]
    for (let s = 0; s <= 26; s++) {
      const u = s / 13 - 1
      const [a, r] = [angle + u * wide, R - 0.5 + high * (1 - u * u)]
      const [px, py] = [Math.floor(cx + Math.cos(a) * r), Math.floor(cy + Math.sin(a) * r)]
      put(px, py, tones[1]); put(px + 1, py, tones[2])
    }
  }
  // 快炸的时候往外崩火星
  for (let i = 0; i < Math.round(panic * 16); i++) {
    const life = clock * 1.3 + i * 0.173
    const [a, k] = [chance(Math.floor(life) * 13 + i) * TAU, life % 1]
    put(Math.floor(cx + Math.cos(a) * (R + k * 20)), Math.floor(cy + Math.sin(a) * (R + k * 20)), tones[k < 0.5 ? 0 : 1])
  }
}

const NIGHT: Tone = [11, 14, 31]
const GLOW: readonly Tone[] = [[206, 224, 248], [150, 180, 226], [98, 122, 184], [58, 68, 126], NIGHT]
const EMBERS = Array.from({ length: 70 }, (_, i) => ({ a: chance(i + 900) * TAU, fast: 0.35 + chance(i + 70) * 0.75, big: chance(i + 300) > 0.7 }))

/** 浪头推到多远了：`full` 是从太阳到最远那个角的距离，`k` 从 0 到 1 */
const PUSH = 1.7
export const frontAt = (full: number, k: number) => full * 1.45 * (1 - (1 - k) ** PUSH)
/** 反过来：推到 `far` 那么远是什么时候 */
export const reachesAt = (full: number, far: number) => 1 - (1 - Math.min(1, Math.max(0, far) / (full * 1.45))) ** (1 / PUSH)

/**
 * 冲击波：`k` 从 0 到 1。一圈浪从太阳推到整个画面，后面跟着第二圈，碎片一起飞；浪过去的地方暗下来，最后全黑。
 * 每一格只亮一次，最亮也不到纯白。
 */
export function paintNova(data: Uint8ClampedArray, w: number, h: number, sx: number, sy: number, k: number) {
  data.fill(0)
  const full = Math.hypot(Math.max(sx, w - sx), Math.max(sy, h - sy))
  const front = frontAt(full, k)
  const band = full * 0.3
  const second = front - band * 1.25
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [dx, dy] = [x + 0.5 - sx, y + 0.5 - sy]
    const angle = Math.atan2(dy, dx)
    const d = Math.sqrt(dx * dx + dy * dy) + Math.sin(angle * 9) * 2 + Math.sin(angle * 17 + 2) * 1.2
    if (d > front) {
      // 浪头前面先飘一层稀稀的网点
      if (d < front + 7 && 1 - (d - front) / 7 > dot(x, y) * 1.6) { const at = (y * w + x) * 4; data[at] = 150; data[at + 1] = 180; data[at + 2] = 226; data[at + 3] = 200 }
      continue
    }
    const depth = (front - d) / band
    const again = Math.abs(d - second) < 2.2 && second > 0 ? 1.4 : 0
    const tone = GLOW[Math.min(GLOW.length - 1, Math.max(0, Math.floor(depth * 3.6 - again + dot(x, y))))]
    const at = (y * w + x) * 4
    data[at] = tone[0]; data[at + 1] = tone[1]; data[at + 2] = tone[2]; data[at + 3] = 255
  }
  if (k > 0.92) return
  for (const { a, fast, big } of EMBERS) for (let tail = 0; tail < 4; tail++) {
    const r = front * fast - tail * 2
    if (r < 2) continue
    const [px, py] = [Math.floor(sx + Math.cos(a) * r), Math.floor(sy + Math.sin(a) * r)]
    for (const [ox, oy] of big && tail === 0 ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0]]) {
      if (px + ox < 0 || py + oy < 0 || px + ox >= w || py + oy >= h) continue
      const at = ((py + oy) * w + px + ox) * 4
      const tone: Tone = tail === 0 ? [255, 208, 138] : tail === 1 ? [238, 128, 74] : [140, 66, 70]
      data[at] = tone[0]; data[at + 1] = tone[1]; data[at + 2] = tone[2]; data[at + 3] = 255
    }
  }
}
