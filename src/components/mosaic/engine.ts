/**
 * 照片马赛克引擎（原生 WebGL2），画廊的拼图模块（GalleryMosaic）与 /mosaic/ 页共用。
 *
 * 一次 drawArraysInstanced 画出全部方块（每块 12 个顶点：先落影、后照片），实例顺序就是贴的顺序，
 * 所以后贴的自然压在先贴的上面。放大镜所在的一小片格子在主批次里隐藏，按离鼠标由远到近另画一批，
 * 中心那张永远在最上层。入场动画、鼓起、落影全在着色器里算，JS 每帧只改几个 uniform。
 *
 * 引擎不碰 React：DOM 节点由组件传入，卡片内容由引擎直接写，组件只负责挂载与 destroy()。
 * 时间是一只虚拟时钟：倍速只改之后走多快，已经播过的部分不跳；暂停（标签页隐藏、滚出视口）时钟停住。
 *
 * 系统开了减弱动态：不播入场，直接显示成品（交互照常）。
 *
 * 没有 WebGL2（比如 Chrome 关了硬件加速——新版 Chrome 不再给 WebGL 软件兜底）就退回 Canvas 2D：
 * 同一套时间表、入场曲线、放大镜公式，用 drawImage 逐块画。已经贴好的块只画一次进底图缓存，
 * 每帧只重画还在入场的那些和放大镜底下那一片，软件合成也跑得动。地址栏 render=2d 可强制走这条路。
 *
 * /mosaic/ 页地址栏参数（都可选，画廊模块不读）：
 *   dur=14   贴满用的秒数          ease=0.6  节奏曲线指数 p（越小开头越慢）
 *   mix=0.5  日期与序号各占几成    mag=3     放大镜倍数
 *   sigma=2.2 放大镜半径（格）     push=1.6  周围方块被推开的程度
 *   rot=0    每张最终随机倾斜的最大角度
 *   layout=desktop|mobile 强制版式   still=1 直接看成品   fps=1 显示帧率并挂调试钩子
 */

import { atlasOrder, fetchMosaicAtlas, type MosaicData, type MosaicItem, type MosaicKind, type MosaicLayout } from './data'

export type MosaicPhase = 'loading' | 'playing' | 'done' | 'failed'

export interface MosaicDom {
  stage: HTMLElement
  canvas: HTMLCanvasElement
  card: HTMLElement
  cardBox: HTMLElement
  cardPh: HTMLElement
  cardImg: HTMLImageElement
  cardDate: HTMLElement
  cardTitle: HTMLElement
  cardKind: HTMLElement
  /** 卡片朝向照片那条边上的小尖角 */
  cardCaret: HTMLElement
  fps: HTMLElement | null
}

export interface MosaicOptions {
  dom: MosaicDom
  data: MosaicData
  /** 资源目录，带结尾斜杠，如 /mosaic/ */
  base: string
  /** 调参（只有 /mosaic/ 页传地址栏参数；画廊模块传空的） */
  query: URLSearchParams
  /**
   * 预览卡上沿最高能到视口的哪里（px）。不给：卡片夹在舞台上下沿以内；
   * 给了：卡片可以伸出舞台，只是不高过这条线（画廊模块给导航下沿，舞台不必为卡片留白）。
   */
  cardTop?: number
  /** 阴影底色（0–1 浮点 RGB），由站点色板转换而来 */
  shadowRgb: [number, number, number]
  kindLabel: (kind: MosaicKind) => string
  navigate: (href: string) => void
  onPhase: (phase: MosaicPhase) => void
  /** 每帧报告进度（0..1，按已贴出的最后一块的日期在整段时间里的位置），播完正好是 1 */
  onProgress?: (fraction: number) => void
  /** 鼠标停在马赛克上、或手机上手指按住 / 预览卡开着：true；离开 / 收起：false */
  onEngage?: (active: boolean) => void
  /** 缩放变了（含尺寸变化后上限变了）：当前倍数与这块舞台能放到的最大倍数 */
  onView?: (view: MosaicView) => void
  /** 首页最后一幕用：什么时候贴哪张由外面定，画面里别的东西跟着同一只表画。画廊、/mosaic/ 不传，一切照旧 */
  scene?: MosaicScene
}

export interface MosaicScene {
  /** 版式里第 col 列、第 row 行那张什么时候出现（秒）。必须和格子的先后一致：后面的不早于前面的 */
  at: (col: number, row: number) => number
  /** 全部演完的时刻（秒） */
  end: number
  /** 每画一帧、每次尺寸变了都叫一次：`x`、`y` 是字形左上角在舞台里的位置，`cell` 是一格多宽（都是 CSS 像素） */
  frame: (t: number, view: { x: number; y: number; cell: number }) => void
  /** 拼好以后隔 `every` 秒按同样的先后换一批，第 page 批里第 k 格放 `tile(k, page)`。读者正看着哪张时先不换 */
  turn?: { every: number; tile: (k: number, page: number) => number }
}

export interface MosaicView {
  zoom: number
  maxZoom: number
}

/** 手机上单指的用途：放大镜（默认）或挪画面（放大后才有得挪） */
export type MosaicTool = 'lens' | 'hand'

export interface MosaicHandle {
  destroy: () => void
  skip: () => void
  replay: () => void
  setSpeed: (speed: number) => void
  setParam: (key: TunableKey, value: number) => void
  /** 以舞台中心为准放大 / 缩小 factor 倍（夹在 1 到上限之间） */
  zoomBy: (factor: number) => void
  /** 回到整个字形刚好放进舞台 */
  resetView: () => void
  setTool: (tool: MosaicTool) => void
  /** 只看这几年（别的年份压暗、点不到）；空数组看全部 */
  setYears: (years: number[]) => void
}

export type TunableKey = 'dur' | 'ease' | 'mix' | 'mag' | 'rot'

export const DEFAULT_PARAMS = {
  dur: 14,
  ease: 0.6,
  mix: 0.5,
  delay: 0.5,
  rot: 0,
  sigma: 2.2,
  mag: 3,
  push: 1.6,
  shadow: 0.45,
}
export type MosaicParams = typeof DEFAULT_PARAMS

/**
 * 手机版的节奏：贴满约 4 秒（站长 12-16：「大概 7 秒钟就有点多了」）。
 * 地址栏显式给了 dur / delay 时以地址栏为准。
 */
export const MOBILE_PARAMS = { dur: 3.5, delay: 0.3 }

/** 用不用手机版式：与 createMosaic 里的判断同一条（地址栏 layout= 可强制） */
export function mosaicUsesMobileLayout(qs: URLSearchParams): boolean {
  const forced = qs.get('layout')
  if (forced) return forced === 'mobile'
  const touch = !matchMedia('(hover: hover) and (pointer: fine)').matches
  return innerWidth < 768 || (touch && Math.min(innerWidth, innerHeight) < 820)
}

export function readParams(qs: URLSearchParams): MosaicParams {
  const out = { ...DEFAULT_PARAMS }
  ;(Object.keys(out) as (keyof MosaicParams)[]).forEach((k) => {
    const v = parseFloat(qs.get(k) ?? '')
    if (Number.isFinite(v)) out[k] = v
  })
  return out
}

/** 方块外观：格间缝占格宽的 8%，圆角占格宽的 12% */
const TILE_GAP = 0.08
const TILE_RADIUS = 0.12
/** 相邻两格出现时刻的最大间隔（占整段时长的比例 = 8/N），免得时间线上有大段空档 */
const MAX_STEP_CELLS = 8
/** 预览卡图片框的宽高比范围：太扁、太高的图都按这个范围出框，图片本身 object-cover 不变形 */
const CARD_RATIO_MIN = 0.75
const CARD_RATIO_MAX = 1.9
/**
 * 预览卡离视口上下边缘至少留的距离（px）。左右不用它：卡片夹在舞台的左右沿以内，
 * 而舞台放在 site-container-wide px-page 里，左右沿就是全站的安全线（导航左右两端所在的那条线）。
 */
const CARD_EDGE = 12
/** 手机上卡片的宽度上限；同时不超过两条安全线之间的宽度 */
const CARD_TOUCH_MAX_W = 360
/** 小尖角的中线离卡片左右边至少这么远：圆角半径 12 + 尖角半对角线约 8.5 */
const CARET_INSET = 21
/** 鼠标在格子间移动时卡片跟过去的过渡时长（ms） */
const CARD_FOLLOW_MS = 120
/**
 * 放大镜的下限（CSS 像素）。手机上每格只有 4～6px，按格数算的半径和倍数鼓起来也看不清：
 * 高斯半径至少 LENS_MIN_SIGMA_PX，中心那张放大后至少 LENS_MIN_TILE_PX 见方；
 * 半径因此变大时，周围被推开的程度按同样的比例加大（最多两倍），免得一圈照片全叠在中心那张底下。
 * 桌面每格 8px 以上，这几个下限都不起作用。
 */
const LENS_MIN_SIGMA_PX = 14
const LENS_MIN_TILE_PX = 30
/**
 * 放大的上限：每格放到约这么大（CSS 像素）为止。图集里每块 64px，再大就只是糊着放大；
 * 真想看清楚的读者有预览卡（按需加载的大图）。
 */
const ZOOM_MAX_TILE_PX = 56
/** 年份筛选按位存：第 i 位 = 这一年 + i（着色器里同一个数） */
const YEAR_BASE = 2010
/** 预览卡的大图（走图片代理）这么久还没到，就先换上本站的备份图 */
const BACKUP_AFTER_MS = 2500

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 aA;   // col, row, tile, 年份
layout(location=1) in vec4 aB;   // t0, animDur, rot, seed
uniform vec2 uView;
uniform vec2 uOrigin;
uniform float uCell;
uniform float uTime;
uniform vec3 uMouse;   // x, y, 鼓起强度 0..1
uniform vec3 uLens;    // sigma(格), 放大倍数, 推开程度
uniform vec4 uNear;    // 主批次要跳过的格子范围
uniform float uPerRow;
uniform float uPerAtlas;
uniform float uDpr;
uniform float uGap;
uniform float uRadius;
uniform int uLoaded;    // 已经传上来的图集：第 i 位 = 第 i 张。没到的那张上的方块先不画（到了再出现）
uniform int uYearMask;  // 只看这几年：第 i 位 = 2010 + i 年；0 = 全部。别的年份压暗
out vec2 vLocal;
flat out vec2 vHalf;
flat out float vAlpha;
flat out float vShadow;
flat out float vBlur;
flat out float vSA;
flat out float vR;
flat out float vLayer;
flat out vec2 vCR;
const float YEAR_DIM = 0.13;
const int YEAR_BASE = 2010;
const vec2 CORNERS[6] = vec2[6](vec2(-1.,-1.), vec2(1.,-1.), vec2(-1.,1.), vec2(-1.,1.), vec2(1.,-1.), vec2(1.,1.));
void main() {
  bool shadow = gl_VertexID < 6;
  vec2 corner = CORNERS[gl_VertexID % 6];
  vec2 cellPos = aA.xy;
  float age = (uTime - aB.x) / aB.y;
  bool skip = uNear.x >= 0. && cellPos.x >= uNear.x && cellPos.x <= uNear.z && cellPos.y >= uNear.y && cellPos.y <= uNear.w;
  if (age <= 0. || skip) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float k = clamp(age, 0., 1.);
  float e = 1. - pow(1. - k, 3.);
  float kb = k - 1.;
  float back = 1. + 2.2 * kb * kb * kb + 1.2 * kb * kb;
  float scale = mix(1.18, 1., back);
  float alpha = smoothstep(0., 0.3, k);
  float rot = aB.z + (1. - e) * (aB.w - 0.5) * 0.2;
  float lift = 1. - e;

  vec2 center = uOrigin + (cellPos + 0.5) * uCell;
  vec2 dv = (center - uMouse.xy) / uCell;
  float d = length(dv);
  float R = uLens.x * 3.;
  float g = uMouse.z * exp(-d * d / (2. * uLens.x * uLens.x)) * (1. - smoothstep(R * 0.72, R, d));
  center = uMouse.xy + (center - uMouse.xy) * (1. + uLens.z * g);
  scale *= 1. + uLens.y * g;
  lift += g * 1.3;
  rot *= 1. - g * 0.7;

  float hh = uCell * 0.5 * (1. - uGap) * scale;
  float rr = uCell * uRadius * scale;
  float blur = uCell * (0.03 + 0.16 * lift) + 0.5;
  vec2 off = vec2(0., 0.5) * uCell * (0.02 + 0.2 * lift);
  float ext = shadow ? hh + blur * 2. + length(off) : hh + 1.5 / uDpr;
  vec2 local = corner * ext;
  float cs = cos(rot), sn = sin(rot);
  vec2 p = center + vec2(cs * local.x - sn * local.y, sn * local.x + cs * local.y) + (shadow ? off : vec2(0.));
  gl_Position = vec4(p.x / uView.x * 2. - 1., 1. - p.y / uView.y * 2., 0., 1.);

  vLocal = local;
  vHalf = vec2(hh);
  int yi = int(aA.w + .5) - YEAR_BASE;
  bool yearOn = uYearMask == 0 || (yi >= 0 && yi < 31 && ((uYearMask >> yi) & 1) == 1);
  vAlpha = alpha * (yearOn ? 1. : YEAR_DIM);
  vShadow = shadow ? 1. : 0.;
  vBlur = blur;
  vSA = clamp(0.12 + 0.88 * lift, 0., 1.);
  vR = rr;
  float t = aA.z;
  float layer = floor(t / uPerAtlas);
  float slot = t - layer * uPerAtlas;
  vLayer = layer;
  vCR = vec2(mod(slot, uPerRow), floor(slot / uPerRow));
  if (((uLoaded >> int(layer)) & 1) == 0) vAlpha = 0.;
}`

const FS = `#version 300 es
precision highp float;
precision highp sampler2DArray;
uniform sampler2DArray uTex;
uniform float uPerRow;
uniform float uInset;
uniform float uDpr;
uniform float uShadowA;
uniform vec3 uShadowCol;
in vec2 vLocal;
flat in vec2 vHalf;
flat in float vAlpha;
flat in float vShadow;
flat in float vBlur;
flat in float vSA;
flat in float vR;
flat in float vLayer;
flat in vec2 vCR;
out vec4 o;
float sdRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - (b - r);
  return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r;
}
void main() {
  float d = sdRound(vLocal, vHalf, vR);
  if (vShadow > 0.5) {
    float a = (1. - smoothstep(-vBlur, vBlur, d)) * uShadowA * vSA * vAlpha;
    o = vec4(uShadowCol * a, a);
    return;
  }
  float px = 1. / uDpr;
  float cov = clamp(0.5 - d / px, 0., 1.);
  if (cov <= 0.) discard;
  vec2 uv01 = clamp(vLocal / vHalf * 0.5 + 0.5, 0., 1.);
  vec2 uv = (vCR + uInset + uv01 * (1. - 2. * uInset)) / uPerRow;
  vec3 col = texture(uTex, vec3(uv, vLayer)).rgb;
  float a = cov * vAlpha;
  o = vec4(col * a, a);
}`

const UNIFORMS = [
  'uView', 'uOrigin', 'uCell', 'uTime', 'uMouse', 'uLens', 'uNear', 'uPerRow', 'uPerAtlas',
  'uDpr', 'uTex', 'uInset', 'uShadowA', 'uShadowCol', 'uGap', 'uRadius', 'uYearMask', 'uLoaded',
] as const

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 第 i 格的出现时刻（0..1）：日期和序号各占 mix，再过 p 次幂；相邻间隔截断后重新归一。 */
export function paceCurve(days: number[], p: number, mix: number): Float64Array {
  const n = days.length
  const out = new Float64Array(n)
  if (n < 2) return out
  const span = Math.max(1, days[n - 1] - days[0])
  const pp = Math.max(0.05, p)
  const raw = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const u = Math.min(1, Math.max(0, (days[i] - days[0]) / span))
    raw[i] = mix * Math.pow(u, pp) + (1 - mix) * Math.pow(i / (n - 1), pp)
  }
  const cap = MAX_STEP_CELLS / n
  let acc = 0
  for (let i = 1; i < n; i++) {
    acc += Math.min(Math.max(0, raw[i] - raw[i - 1]), cap)
    out[i] = acc
  }
  if (acc > 0) for (let i = 1; i < n; i++) out[i] /= acc
  else for (let i = 0; i < n; i++) out[i] = i / (n - 1)
  return out
}

export function createMosaic(opts: MosaicOptions): MosaicHandle {
  const { dom, data: D, base, query: qs, navigate, onPhase } = opts
  const { stage, canvas, card, cardBox, cardPh, cardImg } = dom
  const P = readParams(qs)
  const showFps = qs.get('fps') === '1'
  const cleanups: (() => void)[] = []
  let destroyed = false

  const touch = !matchMedia('(hover: hover) and (pointer: fine)').matches
  const mobile = mosaicUsesMobileLayout(qs)
  if (mobile) {
    if (!qs.has('dur')) P.dur = MOBILE_PARAMS.dur
    if (!qs.has('delay')) P.delay = MOBILE_PARAMS.delay
  }
  card.style.pointerEvents = touch ? 'auto' : 'none'
  card.dataset.touch = touch ? 'true' : 'false'
  const reduced = qs.get('still') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches

  const L: MosaicLayout = D.layouts[mobile ? 'mobile' : 'desktop']
  const { scene } = opts
  // 夜空里的名字会换照片：自己留一份，不动传进来的
  const cells = scene ? L.cells.slice() : L.cells
  const N = cells.length / 3
  const grid = new Int32Array(L.cols * L.rows).fill(-1)
  for (let k = 0; k < N; k++) grid[cells[k * 3 + 1] * L.cols + cells[k * 3]] = k
  const daySpan = Math.max(1, L.days[N - 1] - L.days[0])
  /** 夜空里的名字是一整块一整块的像素：照片紧挨着（略微压住一点，缩放过的屏幕上才不露缝），不切圆角，也不要软影子 */
  const [gap, radius] = scene ? [-0.03, 0] : [TILE_GAP, TILE_RADIUS]
  if (scene) P.shadow = 0
  let sw = 0, sh = 0, cell = 1, ox = 0, oy = 0, dpr = 1
  // 缩放与平移：cell = baseCell × zoom；ox / oy 是字形左上角在舞台里的位置，放大后由拖动改。
  // 一切命中、放大镜、卡片定位都只读 ox / oy / cell，所以缩放不用另外处理它们。
  let baseCell = 1, zoom = 1, maxZoom = 1
  let tool: MosaicTool = 'lens'
  // 年份筛选（可多选）：选中的年份按位记在 yearMask（第 i 位 = 2010 + i 年），别的年份压暗、点不到；0 = 全部
  let yearMask = 0
  const yearOf = new Float32Array(N)
  for (let i = 0; i < N; i++) yearOf[i] = Number.parseInt(D.items[cells[i * 3 + 2]].d.slice(0, 4), 10) || 0
  const yearBit = (y: number) => (y >= YEAR_BASE && y < YEAR_BASE + 31 ? 1 << (y - YEAR_BASE) : 0)
  const inYear = (k: number) => yearMask === 0 || (yearMask & yearBit(yearOf[k])) !== 0

  const on = <T extends EventTarget>(t: T, type: string, fn: (e: never) => void, o?: AddEventListenerOptions) => {
    t.addEventListener(type, fn as EventListener, o)
    cleanups.push(() => t.removeEventListener(type, fn as EventListener, o))
  }

  let engaged = false
  function setEngaged(v: boolean) {
    if (v === engaged) return
    engaged = v
    opts.onEngage?.(v)
  }

  // ---------- 布局：整个字形在舞台里 contain 居中 ----------
  let gl: WebGL2RenderingContext | null = null
  /** Canvas 2D 退路（见文件头）；和 gl 二选一 */
  let c2d: CanvasRenderingContext2D | null = null
  const live = () => gl !== null || c2d !== null

  function fit() {
    // 尺寸变了：记住舞台中心正对着字形的哪一点，换算完再对回去
    const fx = sw > 0 ? (sw / 2 - ox) / (L.cols * cell) : 0.5
    const fy = sh > 0 ? (sh / 2 - oy) / (L.rows * cell) : 0.5
    sw = stage.clientWidth
    sh = stage.clientHeight
    // 2D 全靠 CPU 画：像素密度最多 1.5，画面差别不大，每帧要搬的像素少将近一半
    dpr = Math.min(window.devicePixelRatio || 1, c2d ? 1.5 : 2)
    baseCell = Math.max(1, Math.min(sw / L.cols, sh / L.rows))
    if (scene) baseCell = Math.floor(baseCell)
    maxZoom = Math.max(2, ZOOM_MAX_TILE_PX / baseCell)
    zoom = Math.min(zoom, maxZoom)
    cell = baseCell * zoom
    ox = sw / 2 - fx * L.cols * cell
    oy = sh / 2 - fy * L.rows * cell
    clampPan()
    opts.onView?.({ zoom, maxZoom })
    if (gl || c2d) {
      canvas.width = Math.round(sw * dpr)
      canvas.height = Math.round(sh * dpr)
    }
    if (c2d) reset2d()
  }

  /** 字形比舞台小的那个方向居中；比舞台大的方向不许拖出空边（字形边缘最多到舞台边） */
  function clampPan() {
    const W = L.cols * cell, H = L.rows * cell
    ox = W <= sw ? (sw - W) / 2 : Math.min(0, Math.max(sw - W, ox))
    oy = H <= sh ? (sh - H) / 2 : Math.min(0, Math.max(sh - H, oy))
    // 落在整像素上，边才是齐的
    if (scene) { ox = Math.round(ox); oy = Math.round(oy) }
  }

  /** 缩放到 z 倍，(ax, ay)（舞台坐标）底下那一点不动 */
  function setZoom(z: number, ax: number, ay: number) {
    const nz = Math.min(maxZoom, Math.max(1, z))
    if (Math.abs(nz - zoom) < 1e-4) return
    const k = nz / zoom
    ox = ax - (ax - ox) * k
    oy = ay - (ay - oy) * k
    zoom = nz
    cell = baseCell * zoom
    clampPan()
    viewChanged()
  }

  /** 平移；返回实际挪了没有（到边了就没挪，滚轮好把滚动还给页面） */
  function panBy(dx: number, dy: number) {
    const x0 = ox, y0 = oy
    ox += dx
    oy += dy
    clampPan()
    const moved = Math.abs(ox - x0) + Math.abs(oy - y0) > 0.01
    if (moved) viewChanged()
    return moved
  }

  function viewChanged() {
    if (c2d) reset2d()
    // 卡片跟着那一格走；那一格被挪出舞台就收起
    if (shownK >= 0) {
      const cx = ox + (cells[shownK * 3] + 0.5) * cell, cy = oy + (cells[shownK * 3 + 1] + 0.5) * cell
      if (cx < 0 || cy < 0 || cx > sw || cy > sh) {
        curK = -1
        hideCard()
      } else {
        placeCard()
      }
    }
    opts.onView?.({ zoom, maxZoom })
    kick()
  }

  function hit(x: number, y: number) {
    const c = Math.floor((x - ox) / cell)
    const r = Math.floor((y - oy) / cell)
    if (c < 0 || r < 0 || c >= L.cols || r >= L.rows) return -1
    return grid[r * L.cols + c]
  }

  /** 放大镜此刻实际用的参数（随格子大小变；/mosaic/ 页调的是 P 里的基准值） */
  function lens() {
    // 放大以后每格已经变大，放大镜跟着收小、放得少一些，免得一鼓就盖住半个舞台
    const sigma = Math.max(P.sigma / Math.sqrt(zoom), LENS_MIN_SIGMA_PX / cell)
    const mag = Math.max(P.mag / zoom, LENS_MIN_TILE_PX / (cell * (1 - gap)) - 1, 0)
    const push = P.push * Math.min(2, sigma / Math.max(0.1, P.sigma))
    return { sigma, mag, push }
  }

  /** 与顶点着色器同一个公式：离放大镜中心 d 格处的鼓起强度 */
  function bulge(d: number, sigma: number) {
    const R = sigma * 3
    const t = Math.min(1, Math.max(0, (d - R * 0.72) / (R * 0.28)))
    return mouse.s * Math.exp((-d * d) / (2 * sigma * sigma)) * (1 - t * t * (3 - 2 * t))
  }

  /**
   * 按画面上实际看到的位置认格子：放大镜鼓起时周围的照片被放大、推开，手指点到的那张
   * 不一定是它原来那一格。从离中心近的往外找（近的画在上层），找不到再按原格子认。
   * 手机格子小，这样第二下点在放大后的那张上就能跳转，不必正好点回原来那 4px。
   */
  function hitLens(x: number, y: number) {
    if (mouse.s < 0.01) return hit(x, y)
    const { sigma, mag, push } = lens()
    const reach = Math.ceil(sigma * 3) + 1
    const mc = Math.floor((mouse.x - ox) / cell)
    const mr = Math.floor((mouse.y - oy) / cell)
    let best = -1
    let bestD = Infinity
    for (let r = Math.max(0, mr - reach); r <= Math.min(L.rows - 1, mr + reach); r++) {
      for (let c = Math.max(0, mc - reach); c <= Math.min(L.cols - 1, mc + reach); c++) {
        const k = grid[r * L.cols + c]
        if (k < 0) continue
        const cx = ox + (c + 0.5) * cell
        const cy = oy + (r + 0.5) * cell
        const d = Math.hypot(cx - mouse.x, cy - mouse.y) / cell
        if (d >= bestD) continue
        const g = bulge(d, sigma)
        const px = mouse.x + (cx - mouse.x) * (1 + push * g)
        const py = mouse.y + (cy - mouse.y) * (1 + push * g)
        const half = cell * 0.5 * (1 - gap) * (1 + mag * g)
        if (Math.abs(x - px) <= half && Math.abs(y - py) <= half) {
          best = k
          bestD = d
        }
      }
    }
    return best >= 0 ? best : hit(x, y)
  }

  // ---------- 时间表：第 i 张在 t0[i] 秒（虚拟时钟）开始贴 ----------
  let t0 = new Float32Array(0)
  let adur = new Float32Array(0)
  let endTime = 0
  function schedule() {
    t0 = new Float32Array(N)
    adur = new Float32Array(N)
    if (scene) {
      for (let i = 0; i < N; i++) {
        t0[i] = scene.at(cells[i * 3], cells[i * 3 + 1])
        adur[i] = 0.3
      }
      endTime = scene.end
      return
    }
    const k = paceCurve(L.days, P.ease, Math.min(1, Math.max(0, P.mix)))
    for (let i = 0; i < N; i++) {
      t0[i] = P.delay + P.dur * k[i]
      // 早期每块贴得慢一些（约 0.9s），后期干脆（约 0.45s）
      adur[i] = 0.9 - 0.45 * k[i]
    }
    endTime = P.delay + P.dur + 0.6
  }

  // ---------- WebGL ----------
  let prog: WebGLProgram | null = null
  const U: Partial<Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>> = {}
  let vaoMain: WebGLVertexArrayObject | null = null
  let vaoNear: WebGLVertexArrayObject | null = null
  let bufMain: WebGLBuffer | null = null
  let bufNear: WebGLBuffer | null = null
  let atlasTex: WebGLTexture | null = null
  let inst = new Float32Array(0)
  let nearMax = 0

  function compile(g: WebGL2RenderingContext, type: number, src: string) {
    const s = g.createShader(type)
    if (!s) throw new Error('createShader failed')
    g.shaderSource(s, src)
    g.compileShader(s)
    if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s) ?? 'shader')
    return s
  }

  function initGL() {
    const g = canvas.getContext('webgl2', {
      alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance',
    })
    if (!g) return false
    gl = g
    const pr = g.createProgram()
    if (!pr) return false
    prog = pr
    const vs = compile(g, g.VERTEX_SHADER, VS)
    const fs = compile(g, g.FRAGMENT_SHADER, FS)
    g.attachShader(pr, vs)
    g.attachShader(pr, fs)
    g.linkProgram(pr)
    // 链接完着色器对象就没用了，标记删除（随程序一起释放）
    g.deleteShader(vs)
    g.deleteShader(fs)
    if (!g.getProgramParameter(pr, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(pr) ?? 'link')
    for (const n of UNIFORMS) U[n] = g.getUniformLocation(pr, n)
    on(canvas, 'webglcontextlost', (e: Event) => {
      e.preventDefault()
      fail()
    })
    return true
  }

  function makeVao(g: WebGL2RenderingContext, buf: WebGLBuffer | null) {
    const vao = g.createVertexArray()
    g.bindVertexArray(vao)
    g.bindBuffer(g.ARRAY_BUFFER, buf)
    g.enableVertexAttribArray(0)
    g.vertexAttribPointer(0, 4, g.FLOAT, false, 32, 0)
    g.vertexAttribDivisor(0, 1)
    g.enableVertexAttribArray(1)
    g.vertexAttribPointer(1, 4, g.FLOAT, false, 32, 16)
    g.vertexAttribDivisor(1, 1)
    g.bindVertexArray(null)
    return vao
  }

  function buildInstances() {
    const g = gl
    if (!g) return
    inst = new Float32Array(N * 8)
    const rnd = mulberry32(66)
    const maxRot = (P.rot * Math.PI) / 180
    for (let i = 0; i < N; i++) {
      const o = i * 8
      inst[o] = cells[i * 3]
      inst[o + 1] = cells[i * 3 + 1]
      inst[o + 2] = cells[i * 3 + 2]
      inst[o + 3] = yearOf[i]
      inst[o + 4] = t0[i]
      inst[o + 5] = adur[i]
      inst[o + 6] = (rnd() * 2 - 1) * maxRot
      inst[o + 7] = rnd()
    }
    if (!bufMain) {
      bufMain = g.createBuffer()
      vaoMain = makeVao(g, bufMain)
    }
    g.bindBuffer(g.ARRAY_BUFFER, bufMain)
    g.bufferData(g.ARRAY_BUFFER, inst, g.STATIC_DRAW)
    ensureNear(g, lens().sigma)
  }

  /** 放大镜那一批的缓冲：半径（格）变大时（格子变小、调参）重新分配，保证装得下整片 */
  function ensureNear(g: WebGL2RenderingContext, sigma: number) {
    const R = Math.ceil(Math.max(sigma, 4) * 3) + 1
    const need = (2 * R + 3) * (2 * R + 3)
    if (bufNear && need <= nearMax) return
    if (vaoNear) g.deleteVertexArray(vaoNear)
    if (bufNear) g.deleteBuffer(bufNear)
    nearMax = need
    bufNear = g.createBuffer()
    g.bindBuffer(g.ARRAY_BUFFER, bufNear)
    g.bufferData(g.ARRAY_BUFFER, nearMax * 32, g.DYNAMIC_DRAW)
    vaoNear = makeVao(g, bufNear)
  }

  // ---------- 图集：逐张到、逐张用，最先要用的那张到了就开拼 ----------
  // 以前要等全部图集（约 2.5MB）都下完才开始，网慢时读者对着一个不动的 0 干等。现在先到先用：
  // 还没到的图集上的方块先不画，虚拟时钟走到「下一张没到的图集要用上的时刻」就停住等它，到了接着走。
  /** 已经能用的图集：第 i 位 = 第 i 张 */
  let loadedMask = 0
  /** 每张图集在虚拟时钟上最早要用上的时刻（只看只出现一次的方块；凑格子重复的那几块到了再出现，不拖住时钟） */
  let atlasNeed: number[] = []
  /** 虚拟时钟最多走到这里（见 now()） */
  let hold = Infinity
  /** 还在等图集时读者就点了「拼完」：每到一张都往前跳到能跳的最远处 */
  let skipPending = false
  const objectUrls: string[] = []
  cleanups.push(() => objectUrls.forEach((u) => URL.revokeObjectURL(u)))

  let atlasSeq: number[] = []
  let loadAtlas: ((i: number) => Promise<void>) | null = null
  function computeNeeds(count: number) {
    const { firstCell, order } = atlasOrder(L, D.perAtlas, count)
    // t0 随格子序号非递减：最早用上的格子就是最早用上的时刻
    atlasNeed = firstCell.map((i) => (i < N ? t0[i] : Infinity))
    // 夜空那一版开头只要第一批用得上的，后面的翻到了再取（见 turnPage）
    const used = new Set(Array.from({ length: N }, (_, i) => Math.floor(cells[i * 3 + 2] / D.perAtlas)))
    atlasSeq = scene ? order.filter((a) => used.has(a)) : order
    updateHold()
  }

  function updateHold() {
    let h = Infinity
    atlasNeed.forEach((t, a) => {
      if (!(loadedMask & (1 << a)) && t < h) h = t
    })
    // 减弱动态直接显示成品：不等，到一张出现一张
    hold = reduced ? Infinity : h
  }

  async function decodeAtlas(blob: Blob): Promise<ImageBitmap | HTMLImageElement> {
    try {
      return await createImageBitmap(blob, {
        imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none',
      })
    } catch {
      return await new Promise<HTMLImageElement>((ok, bad) => {
        const im = new Image()
        const url = URL.createObjectURL(blob)
        objectUrls.push(url)
        im.onload = () => ok(im)
        im.onerror = bad
        im.src = url
      })
    }
  }

  const closeImg = (b: ImageBitmap | HTMLImageElement) => { if ('close' in b) b.close() }

  /**
   * 按最早要用的先后排队取图集（一次一张，见 data.ts），每到一张就交给 use，再放开时钟。
   * 返回两个 promise：开拼要的那一张到了 / 全部到了。取的结果在这一页里共享（见 data.ts），
   * 预取过的直接接上；中途离开也不掐断，下次进来不用重下。
   */
  function streamAtlases(use: (i: number, img: ImageBitmap | HTMLImageElement) => boolean) {
    const load = (i: number) =>
      fetchMosaicAtlas(base + D.atlases[i])
        .then(decodeAtlas)
        .then((img) => {
          if (destroyed || !use(i, img)) {
            closeImg(img)
            return
          }
          loadedMask |= 1 << i
          updateHold()
          if (skipPending) {
            vBase = endTime
            rBase = performance.now()
            if (hold === Infinity) skipPending = false
          }
          kick()
        })
    loadAtlas = load
    const jobs = atlasSeq.map(load)
    return { first: jobs[0] ?? Promise.resolve(), all: Promise.all(jobs) }
  }

  function prepareAtlasTex(g: WebGL2RenderingContext, count: number) {
    const S = D.atlasSize
    atlasTex = g.createTexture()
    g.activeTexture(g.TEXTURE0)
    g.bindTexture(g.TEXTURE_2D_ARRAY, atlasTex)
    g.texStorage3D(g.TEXTURE_2D_ARRAY, Math.log2(S) + 1, g.RGBA8, S, S, count)
    g.texParameteri(g.TEXTURE_2D_ARRAY, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR)
    g.texParameteri(g.TEXTURE_2D_ARRAY, g.TEXTURE_MAG_FILTER, g.LINEAR)
    g.texParameteri(g.TEXTURE_2D_ARRAY, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE)
    g.texParameteri(g.TEXTURE_2D_ARRAY, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE)
  }

  function uploadAtlas(g: WebGL2RenderingContext, i: number, img: ImageBitmap | HTMLImageElement) {
    // 上下文丢了（fail 把 gl 置空）或引擎已重建：这张不要了
    if (gl !== g || !atlasTex) return false
    const S = D.atlasSize
    g.activeTexture(g.TEXTURE0)
    g.bindTexture(g.TEXTURE_2D_ARRAY, atlasTex)
    g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false)
    g.texSubImage3D(g.TEXTURE_2D_ARRAY, 0, 0, 0, i, S, S, 1, g.RGBA, g.UNSIGNED_BYTE, img)
    g.generateMipmap(g.TEXTURE_2D_ARRAY)
    closeImg(img)
    return true
  }

  // ---------- 放大镜 ----------
  const mouse = { x: -1e4, y: -1e4, tx: -1e4, ty: -1e4, s: 0, ts: 0 }
  let nearRect: number[] | null = null
  let nearCount = 0
  const nearData: [number, number][] = []

  function updateNear(g: WebGL2RenderingContext, sigma: number) {
    nearRect = null
    nearCount = 0
    if (mouse.s < 0.002) return
    ensureNear(g, sigma)
    const R = Math.ceil(sigma * 3) + 1
    const mc = Math.floor((mouse.x - ox) / cell)
    const mr = Math.floor((mouse.y - oy) / cell)
    const c0 = Math.max(0, mc - R), c1 = Math.min(L.cols - 1, mc + R)
    const r0 = Math.max(0, mr - R), r1 = Math.min(L.rows - 1, mr + R)
    if (c0 > c1 || r0 > r1) return
    nearRect = [c0, r0, c1, r1]
    nearData.length = 0
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const k = grid[r * L.cols + c]
        if (k < 0) continue
        const dx = ox + (c + 0.5) * cell - mouse.x
        const dy = oy + (r + 0.5) * cell - mouse.y
        nearData.push([dx * dx + dy * dy, k])
      }
    }
    nearData.sort((a, b) => b[0] - a[0])
    nearCount = Math.min(nearData.length, nearMax)
    const arr = new Float32Array(nearCount * 8)
    for (let i = 0; i < nearCount; i++) arr.set(inst.subarray(nearData[i][1] * 8, nearData[i][1] * 8 + 8), i * 8)
    g.bindBuffer(g.ARRAY_BUFFER, bufNear)
    g.bufferSubData(g.ARRAY_BUFFER, 0, arr)
  }

  // ---------- 虚拟时钟与渲染循环 ----------
  // now() = vBase + 自 rBase 起的真实秒数 × speed；暂停时停在 vBase。
  // 改倍速、暂停、恢复都先把当前虚拟时刻记进 vBase 再改，所以已经播过的部分不会跳。
  let vBase = 0, rBase = 0, speed = 1
  let raf = 0, started = false, finished = false
  const pauseReasons = new Set<string>()
  const running = () => started && pauseReasons.size === 0
  // 时钟走到还没到的图集要用上的时刻（hold）就停在那里：之后从这里接着走，不会一口气补贴一大片
  const now = () => {
    const t = running() ? vBase + ((performance.now() - rBase) / 1000) * speed : vBase
    if (t <= hold) return t
    vBase = hold
    rBase = performance.now()
    return hold
  }
  function rebase() {
    vBase = now()
    rBase = performance.now()
  }

  function draw(t: number) {
    const g = gl
    if (!g || !prog) return
    g.viewport(0, 0, canvas.width, canvas.height)
    g.clearColor(0, 0, 0, 0)
    g.clear(g.COLOR_BUFFER_BIT)
    g.enable(g.BLEND)
    g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA)
    g.useProgram(prog)
    g.uniform2f(U.uView ?? null, sw, sh)
    g.uniform2f(U.uOrigin ?? null, ox, oy)
    g.uniform1f(U.uCell ?? null, cell)
    g.uniform1f(U.uTime ?? null, t)
    g.uniform3f(U.uMouse ?? null, mouse.x, mouse.y, mouse.s)
    const ln = lens()
    g.uniform3f(U.uLens ?? null, ln.sigma, ln.mag, ln.push)
    g.uniform1f(U.uPerRow ?? null, D.perRow)
    g.uniform1f(U.uPerAtlas ?? null, D.perAtlas)
    g.uniform1f(U.uDpr ?? null, dpr)
    g.uniform1i(U.uTex ?? null, 0)
    g.uniform1f(U.uInset ?? null, 3 / D.tile)
    g.uniform1f(U.uShadowA ?? null, P.shadow)
    g.uniform3f(U.uShadowCol ?? null, opts.shadowRgb[0], opts.shadowRgb[1], opts.shadowRgb[2])
    g.uniform1f(U.uGap ?? null, gap)
    g.uniform1f(U.uRadius ?? null, radius)
    g.uniform1i(U.uYearMask ?? null, yearMask)
    g.uniform1i(U.uLoaded ?? null, loadedMask)
    updateNear(g, ln.sigma)
    if (nearRect) g.uniform4f(U.uNear ?? null, nearRect[0], nearRect[1], nearRect[2], nearRect[3])
    else g.uniform4f(U.uNear ?? null, -1, -1, -1, -1)
    g.bindVertexArray(vaoMain)
    g.drawArraysInstanced(g.TRIANGLES, 0, 12, N)
    if (nearCount) {
      g.uniform4f(U.uNear ?? null, -1, -1, -1, -1)
      g.bindVertexArray(vaoNear)
      g.drawArraysInstanced(g.TRIANGLES, 0, 12, nearCount)
    }
    g.bindVertexArray(null)
  }

  /** 已经开始贴的块数（t0 非递减，二分） */
  function appearedCount(t: number) {
    let lo = 0, hi = N
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (t0[mid] <= t) lo = mid + 1
      else hi = mid
    }
    return lo
  }
  let lastProgress = -1
  function report(t: number) {
    if (!opts.onProgress) return
    const k = t >= endTime ? N : appearedCount(t)
    const f = k >= N ? 1 : k === 0 ? 0 : (L.days[k - 1] - L.days[0]) / daySpan
    if (f !== lastProgress) {
      lastProgress = f
      opts.onProgress(f)
    }
  }

  let fpsN = 0, fpsT = 0
  function frame(ts: number) {
    raf = 0
    if (destroyed || !running()) return
    const t = now()
    // 手指拖动时跟得更紧一些，放大镜贴着指尖走
    const follow = touch ? 0.55 : 0.32
    mouse.x += (mouse.tx - mouse.x) * follow
    mouse.y += (mouse.ty - mouse.y) * follow
    mouse.s += (mouse.ts - mouse.s) * 0.14
    if (mouse.ts === 0 && mouse.s < 0.002) mouse.s = 0
    if (scene?.turn) turnPage(t, scene.turn)
    if (c2d) draw2d(t)
    else draw(t)
    scene?.frame(t, { x: ox, y: oy, cell })
    report(t)
    if (showFps && dom.fps) {
      fpsN++
      if (ts - fpsT > 500) {
        dom.fps.textContent = `${Math.round((fpsN * 1000) / (ts - fpsT))} fps · ${N}`
        fpsN = 0
        fpsT = ts
      }
    }
    if (!finished && t >= endTime) {
      finished = true
      onPhase('done')
      if (scene?.turn) kick()
    }
    const moving = Math.abs(mouse.tx - mouse.x) + Math.abs(mouse.ty - mouse.y) > 0.3 || Math.abs(mouse.ts - mouse.s) > 0.002
    // 播完且鼠标不动就停掉 rAF，等下一次事件再 kick
    // 停在 hold 上等图集时也不空转：图集到了会 kick
    if ((t < endTime && t < hold) || moving || showFps || turnAt >= 0) kick()
  }

  // ---------- 换一批（只有夜空里的名字用） ----------
  // 素材比字上的格子多得多：每格轮着放那段日子的照片，几轮下来每一张都露过面。一格一格重新「贴」，和第一次翻开时一个样。
  let page = 0
  /** 这一批从什么时候开始换（-1 = 没在换）、换到第几格了、下一批什么时候 */
  let turnAt = -1, turnedTo = 0, nextTurn = -1
  let looking = false
  let turnTimer: ReturnType<typeof setTimeout> | undefined
  const asked = new Set<number>()
  cleanups.push(() => clearTimeout(turnTimer))
  const wait = (t: number) => {
    clearTimeout(turnTimer)
    turnTimer = setTimeout(kick, Math.max(0, ((nextTurn - t) / speed) * 1000) + 20)
  }

  function turnPage(t: number, { every, tile }: NonNullable<MosaicScene['turn']>) {
    if (!finished || reduced) return
    if (turnAt < 0) {
      if (nextTurn < 0) nextTurn = t + every
      // 正看着哪张就先不换；看完了也缓几秒。鼠标只是停在空处不算
      if (shownK >= 0) { looking = true; return }
      if (looking) { looking = false; nextTurn = Math.max(nextTurn, t + 3) }
      // 下一批要用的图集先取好，没到就等它（到了会 kick）
      let ready = true
      for (let k = 0; k < N; k++) {
        const a = Math.floor(tile(k, page + 1) / D.perAtlas)
        if (loadedMask & (1 << a)) continue
        ready = false
        if (asked.has(a)) continue
        asked.add(a)
        loadAtlas?.(a).catch(() => {
          // 网断了：过一轮再试
          asked.delete(a)
          nextTurn = now() + every
          wait(now())
        })
      }
      if (!ready) return
      if (t < nextTurn) { wait(t); return }
      page += 1
      turnAt = t
      turnedTo = 0
    }
    const from = turnedTo
    const lead = (k: number) => (scene?.at(cells[k * 3], cells[k * 3 + 1]) ?? 0) - (scene?.at(cells[0], cells[1]) ?? 0)
    while (turnedTo < N && t >= turnAt + lead(turnedTo)) {
      const k = turnedTo++
      const next = tile(k, page)
      if (next === cells[k * 3 + 2]) continue
      cells[k * 3 + 2] = next
      yearOf[k] = Number.parseInt(D.items[next].d.slice(0, 4), 10) || 0
      t0[k] = turnAt + lead(k)
      if (gl) { inst[k * 8 + 2] = next; inst[k * 8 + 3] = yearOf[k]; inst[k * 8 + 4] = t0[k] }
      if (bctx) {
        baked[k] = 0
        bakeFrom = Math.min(bakeFrom, k)
        bctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        bctx.clearRect(ox + cells[k * 3] * cell, oy + cells[k * 3 + 1] * cell, cell, cell)
      }
      if (shownK === k) showCard(k)
    }
    if (gl && turnedTo > from) {
      gl.bindBuffer(gl.ARRAY_BUFFER, bufMain)
      gl.bufferSubData(gl.ARRAY_BUFFER, from * 32, inst.subarray(from * 8, turnedTo * 8))
    }
    if (turnedTo === N && t > t0[N - 1] + adur[N - 1]) {
      turnAt = -1
      nextTurn = t + every
      wait(t)
    }
  }
  function kick() {
    if (!raf && live() && running() && !destroyed) raf = requestAnimationFrame(frame)
  }

  function start() {
    started = true
    rBase = performance.now()
    // 减弱动态：不播入场，直接停在成品
    vBase = reduced ? endTime : 0
    finished = reduced
    lastProgress = -1
    onPhase(reduced ? 'done' : 'playing')
    if (reduced) opts.onProgress?.(1)
    kick()
  }
  function skip() {
    if (!live() || !started) return
    if (hold !== Infinity) skipPending = true
    vBase = Math.max(now(), endTime)
    rBase = performance.now()
    kick()
  }
  function setSpeed(v: number) {
    if (!(v > 0)) return
    rebase()
    speed = v
    kick()
  }

  function setPaused(reason: string, paused: boolean) {
    const was = running()
    const t = now()
    if (paused) pauseReasons.add(reason)
    else pauseReasons.delete(reason)
    const is = running()
    if (was && !is) {
      vBase = t
      if (raf) cancelAnimationFrame(raf)
      raf = 0
    } else if (!was && is) {
      rBase = performance.now()
      kick()
    }
  }
  on(document, 'visibilitychange', () => setPaused('hidden', document.hidden))
  const io = new IntersectionObserver((entries) => {
    const e = entries[entries.length - 1]
    if (e) setPaused('offscreen', !e.isIntersecting)
  })
  io.observe(stage)
  cleanups.push(() => io.disconnect())

  // ---------- Canvas 2D 退路 ----------
  let atlasImgs: (ImageBitmap | HTMLImageElement)[] = []
  let base2d: HTMLCanvasElement | null = null
  let bctx: CanvasRenderingContext2D | null = null
  /** 第 k 块是否已经画进底图（贴好了、不再动） */
  let baked = new Uint8Array(0)
  /** 这之前的块都已画进底图 */
  let bakeFrom = 0
  let rots = new Float32Array(0)
  let seeds = new Float32Array(0)
  const near2d: [number, number][] = []
  const shadowCss = `rgb(${opts.shadowRgb.map((v) => Math.round(v * 255)).join(',')})`

  function init2d() {
    const c = canvas.getContext('2d')
    if (!c) return false
    base2d = document.createElement('canvas')
    bctx = base2d.getContext('2d')
    if (!bctx) return false
    c2d = c
    return true
  }

  /** 与 buildInstances 同一串随机数：两条路画出来的倾斜一样 */
  function build2d() {
    rots = new Float32Array(N)
    seeds = new Float32Array(N)
    const rnd = mulberry32(66)
    const maxRot = (P.rot * Math.PI) / 180
    for (let i = 0; i < N; i++) {
      rots[i] = (rnd() * 2 - 1) * maxRot
      seeds[i] = rnd()
    }
    reset2d()
  }

  /** 尺寸变了、重播：底图清空，下一帧把已贴好的重新画进去 */
  function reset2d() {
    if (baked.length === N) baked.fill(0)
    else baked = new Uint8Array(N)
    bakeFrom = 0
    if (base2d && bctx) {
      if (base2d.width !== canvas.width || base2d.height !== canvas.height) {
        base2d.width = canvas.width
        base2d.height = canvas.height
      }
      bctx.setTransform(1, 0, 0, 1, 0, 0)
      bctx.clearRect(0, 0, base2d.width, base2d.height)
    }
  }

  /**
   * 按着色器的公式画第 k 块（入场的回弹缩放、淡入、轻微摆动，放大镜的推开、放大、抬起）。
   * 落影不做模糊，只是抬起时在下方垫一块半透明的影子；放大后够大的块才裁圆角（小块的圆角不到 1px）。
   */
  function drawTile2d(ctx: CanvasRenderingContext2D, k: number, t: number, lensOn: boolean, ln: { sigma: number; mag: number; push: number }) {
    const age = (t - t0[k]) / adur[k]
    if (!(age > 0)) return
    const tile = cells[k * 3 + 2]
    // 这块所在的图集还没到：影子也先不画，到了再一起出现
    const img = atlasImgs[Math.floor(tile / D.perAtlas)]
    if (!img) return
    const kk = Math.min(1, age)
    const e = 1 - (1 - kk) ** 3
    const kb = kk - 1
    const back = 1 + 2.2 * kb * kb * kb + 1.2 * kb * kb
    let scale = 1.18 + (1 - 1.18) * back
    const a0 = Math.min(1, kk / 0.3)
    const alpha = a0 * a0 * (3 - 2 * a0) * (inYear(k) ? 1 : 0.13)
    let rot = rots[k] + (1 - e) * (seeds[k] - 0.5) * 0.2
    let lift = 1 - e
    let cx = ox + (cells[k * 3] + 0.5) * cell
    let cy = oy + (cells[k * 3 + 1] + 0.5) * cell
    if (lensOn) {
      const d = Math.hypot(cx - mouse.x, cy - mouse.y) / cell
      const g = bulge(d, ln.sigma)
      cx = mouse.x + (cx - mouse.x) * (1 + ln.push * g)
      cy = mouse.y + (cy - mouse.y) * (1 + ln.push * g)
      scale *= 1 + ln.mag * g
      lift += g * 1.3
      rot *= 1 - g * 0.7
    }
    const hh = cell * 0.5 * (1 - gap) * scale
    // 放大后大部分块在舞台外：不画
    if (cx + hh * 1.5 < 0 || cy + hh * 1.5 < 0 || cx - hh * 1.5 > sw || cy - hh * 1.5 > sh) return
    if (lift > 0.04) {
      ctx.globalAlpha = P.shadow * Math.min(1, 0.12 + 0.88 * lift) * alpha * 0.7
      ctx.fillStyle = shadowCss
      const off = cell * 0.5 * (0.02 + 0.2 * lift)
      const grow = cell * (0.03 + 0.16 * lift)
      ctx.fillRect(cx - hh - grow, cy - hh - grow + off, 2 * (hh + grow), 2 * (hh + grow))
    }
    const slot = tile % D.perAtlas
    const T = D.atlasSize / D.perRow
    const ins = (3 / D.tile) * T
    const sx = (slot % D.perRow) * T + ins
    const sy = Math.floor(slot / D.perRow) * T + ins
    const ss = T - 2 * ins
    ctx.globalAlpha = alpha
    const round = hh * dpr > 9 && typeof ctx.roundRect === 'function'
    if (Math.abs(rot) < 0.002 && !round) {
      ctx.drawImage(img, sx, sy, ss, ss, cx - hh, cy - hh, 2 * hh, 2 * hh)
      return
    }
    ctx.save()
    ctx.translate(cx, cy)
    if (Math.abs(rot) >= 0.002) ctx.rotate(rot)
    if (round) {
      ctx.beginPath()
      ctx.roundRect(-hh, -hh, 2 * hh, 2 * hh, cell * radius * scale)
      ctx.clip()
    }
    ctx.drawImage(img, sx, sy, ss, ss, -hh, -hh, 2 * hh, 2 * hh)
    ctx.restore()
  }

  function draw2d(t: number) {
    const ctx = c2d
    const bc = bctx
    if (!ctx || !bc || !base2d) return
    const n = appearedCount(t)
    const ln = lens()
    // 1) 贴好的块画进底图（只画一次）
    bc.setTransform(dpr, 0, 0, dpr, 0, 0)
    bc.imageSmoothingQuality = 'high'
    for (let k = bakeFrom; k < n; k++) {
      if (baked[k] || t < t0[k] + adur[k]) continue
      drawTile2d(bc, k, Infinity, false, ln)
      baked[k] = 1
    }
    while (bakeFrom < n && baked[bakeFrom]) bakeFrom++
    // 2) 底图 + 还在入场的块
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = 1
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(base2d, 0, 0)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.imageSmoothingQuality = 'low'
    const lensOn = mouse.s >= 0.002
    const R = ln.sigma * 3
    const reach = (R + 1) * cell
    for (let k = bakeFrom; k < n; k++) {
      if (baked[k]) continue
      if (lensOn) {
        const cx = ox + (cells[k * 3] + 0.5) * cell, cy = oy + (cells[k * 3 + 1] + 0.5) * cell
        if (Math.hypot(cx - mouse.x, cy - mouse.y) <= reach) continue
      }
      drawTile2d(ctx, k, t, false, ln)
    }
    // 3) 放大镜：先挖掉底图上那一圈，再把这一片由远到近重画（近的压在上面）
    if (lensOn) {
      ctx.save()
      ctx.beginPath()
      ctx.arc(mouse.x, mouse.y, R * cell, 0, Math.PI * 2)
      ctx.clip()
      ctx.clearRect(mouse.x - R * cell, mouse.y - R * cell, 2 * R * cell, 2 * R * cell)
      ctx.restore()
      const span = Math.ceil(R) + 1
      const mc = Math.floor((mouse.x - ox) / cell), mr = Math.floor((mouse.y - oy) / cell)
      near2d.length = 0
      for (let r = Math.max(0, mr - span); r <= Math.min(L.rows - 1, mr + span); r++) {
        for (let c = Math.max(0, mc - span); c <= Math.min(L.cols - 1, mc + span); c++) {
          const k = grid[r * L.cols + c]
          if (k < 0 || k >= n) continue
          const dx = ox + (c + 0.5) * cell - mouse.x, dy = oy + (r + 0.5) * cell - mouse.y
          const dd = dx * dx + dy * dy
          if (dd <= reach * reach) near2d.push([dd, k])
        }
      }
      near2d.sort((a, b) => b[0] - a[0])
      ctx.imageSmoothingQuality = 'medium'
      for (const [, k] of near2d) drawTile2d(ctx, k, t, true, ln)
    }
    ctx.globalAlpha = 1
  }

  // ---------- 预览卡 ----------
  let curK = -1, shownK = -1
  let dwell: ReturnType<typeof setTimeout> | undefined
  let hideTimer: ReturnType<typeof setTimeout> | undefined
  let showRaf = 0
  const prefetched = new Set<number>()
  const prefetchImgs: HTMLImageElement[] = []
  cleanups.push(() => {
    clearTimeout(dwell)
    clearTimeout(hideTimer)
    cancelAnimationFrame(showRaf)
    cardImg.onload = null
    prefetchImgs.forEach((im) => { im.src = '' })
  })

  const appeared = (k: number) => started && now() >= t0[k] + 0.15 && inYear(k)
  const itemOf = (k: number): MosaicItem => D.items[cells[k * 3 + 2]]
  function prefetch(tile: number) {
    if (prefetched.has(tile) || prefetched.size > 160) return
    prefetched.add(tile)
    const im = new Image()
    im.decoding = 'async'
    if (!D.items[tile].p) return
    im.src = D.items[tile].p
    prefetchImgs.push(im)
  }
  const hrefOf = (it: MosaicItem) =>
    it.u || (it.k === 'photo' ? `/gallery/?photo=${encodeURIComponent(it.id)}` : `/e/${it.id}/`)

  let backupTimer: ReturnType<typeof setTimeout> | undefined
  cleanups.push(() => clearTimeout(backupTimer))
  /** 本站备份：先试高清 avif，浏览器不认 avif（或高清切片取不到）再用轻量 webp；载好了才换上，不闪空白 */
  function showBackup(k: number, it: MosaicItem, bw: number, bh: number) {
    const wall = D.wall
    if (!wall || !it.w) return
    const sheet = wall.sheets[it.w[0]]
    if (!sheet) return
    const cols = wall.cols, rows = sheet.rows
    const c = it.w[1] % cols, r = Math.floor(it.w[1] / cols)
    const apply = (url: string) => {
      if (shownK !== k || cardImg.dataset.loaded === 'true') return
      Object.assign(cardPh.style, {
        left: '0px',
        top: '0px',
        width: bw + 'px',
        height: bh + 'px',
        backgroundImage: `url(${url})`,
        backgroundSize: `${cols * 100}% ${rows * 100}%`,
        backgroundPosition: `${cols > 1 ? (c / (cols - 1)) * 100 : 0}% ${rows > 1 ? (r / (rows - 1)) * 100 : 0}%`,
      })
    }
    const hd = new Image()
    hd.onload = () => apply(sheet.hd)
    hd.onerror = () => {
      if (sheet.lite === sheet.hd) return
      const lite = new Image()
      lite.onload = () => apply(sheet.lite)
      lite.src = sheet.lite
    }
    hd.src = sheet.hd
  }

  function showCard(k: number) {
    const tile = cells[k * 3 + 2]
    const it = D.items[tile]
    shownK = k
    // 图片框按这张图的比例（夹在 0.75–1.9 之间）定尺寸；图片 object-cover，不会被拉伸
    const ratio = Math.min(CARD_RATIO_MAX, Math.max(CARD_RATIO_MIN, it.r > 0 ? it.r : 1))
    // 横向小卡：图在左、字在右，矮一些才放得进格子上方或下方的空当
    const maxW = touch ? 120 : 200
    const maxH = touch ? 100 : 150
    let w = maxW
    let h = w / ratio
    if (h > maxH) {
      h = maxH
      w = h * ratio
    }
    const bw = Math.round(w), bh = Math.round(h)
    cardBox.style.width = bw + 'px'
    cardBox.style.height = bh + 'px'
    // 占位：图集里的方块是正方形，按「盖满」放成一块居中的正方形，超出部分被框裁掉，同样不变形
    const side = Math.max(bw, bh)
    const layer = Math.floor(tile / D.perAtlas), slot = tile % D.perAtlas
    const c = slot % D.perRow, r = Math.floor(slot / D.perRow)
    Object.assign(cardPh.style, {
      left: (bw - side) / 2 + 'px',
      top: (bh - side) / 2 + 'px',
      width: side + 'px',
      height: side + 'px',
      backgroundImage: `url(${base}${D.atlases[layer]})`,
      backgroundSize: `${D.perRow * 100}% ${D.perRow * 100}%`,
      backgroundPosition: `${(c / (D.perRow - 1)) * 100}% ${(r / (D.perRow - 1)) * 100}%`,
    })
    cardImg.dataset.loaded = 'false'
    clearTimeout(backupTimer)
    cardImg.onload = () => {
      if (shownK !== k) return
      cardImg.dataset.loaded = 'true'
      clearTimeout(backupTimer)
    }
    // 大图走图片代理（外部服务）。代理报错或 BACKUP_AFTER_MS 还没到，就改用本站的备份：
    // 全直播合集切片里这一条的画面。没有封面的条目直接用备份。都没有时就停在图集里这一格。
    cardImg.onerror = () => { if (shownK === k) showBackup(k, it, bw, bh) }
    if (it.p) {
      cardImg.src = it.p
      if (cardImg.complete && cardImg.naturalWidth) cardImg.dataset.loaded = 'true'
      else backupTimer = setTimeout(() => { if (shownK === k && cardImg.dataset.loaded !== 'true') showBackup(k, it, bw, bh) }, BACKUP_AFTER_MS)
    } else {
      cardImg.removeAttribute('src')
      showBackup(k, it, bw, bh)
    }
    dom.cardDate.textContent = it.d || ''
    dom.cardTitle.textContent = it.t || ''
    dom.cardKind.textContent = opts.kindLabel(it.k)
    clearTimeout(hideTimer)
    cancelAnimationFrame(showRaf)
    // 从隐藏状态出来：先不带位移过渡、直接落到这一格旁边再淡入；已经显示着：换内容、平滑跟过去
    const fromHidden = card.style.display === 'none' || card.dataset.show !== 'true'
    const follow = reduced ? '' : `, transform ${CARD_FOLLOW_MS}ms ease-out`
    if (fromHidden) card.style.transition = 'opacity 150ms ease-out'
    card.style.display = 'flex'
    placeCard()
    showRaf = requestAnimationFrame(() => {
      if (shownK !== k) return
      card.dataset.show = 'true'
      card.style.transition = `opacity 150ms ease-out${follow}`
    })
    if (touch) setEngaged(true)
    // 预取周围 8 块的预览图
    const c0 = cells[k * 3], r0 = cells[k * 3 + 1]
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const cc = c0 + dc, rr = r0 + dr
        if ((dc || dr) && cc >= 0 && rr >= 0 && cc < L.cols && rr < L.rows) {
          const kk = grid[rr * L.cols + cc]
          if (kk >= 0) prefetch(cells[kk * 3 + 2])
        }
      }
    }
  }
  function hideCard() {
    const wasShown = shownK >= 0
    shownK = -1
    card.dataset.show = 'false'
    clearTimeout(dwell)
    clearTimeout(hideTimer)
    cancelAnimationFrame(showRaf)
    if (touch) setEngaged(false)
    // 等淡出结束再真正隐藏，免得透明的卡片挡住点击
    if (wasShown || card.style.display !== 'none') {
      hideTimer = setTimeout(() => { if (shownK < 0) card.style.display = 'none' }, 200)
    }
  }
  /**
   * 卡片贴着当前这一格出现（桌面与手机同一套）：水平以格子中心为中线、夹在舞台左右沿（全站安全线）以内；
   * 优先放在格子上方，上方放不下（超出舞台顶，或给了 cardTop 时高过那条线）就放下方，
   * 两边都放不下选空间大的一侧。与格子之间空出放大镜鼓起的半径再加 12px。
   * 手机上卡宽 = min(360px, 两条安全线之间)；桌面卡片按内容定宽，最宽不超过舞台。
   * 位置用 transform 写，显示期间换格时由 CSS 过渡平滑跟过去。
   */
  function placeCard() {
    if (shownK < 0) return
    const sr = stage.getBoundingClientRect()
    const span = Math.max(0, Math.floor(sr.width))
    if (touch) card.style.width = `${Math.min(CARD_TOUCH_MAX_W, span)}px`
    else card.style.maxWidth = `${span}px`
    const ax = sr.left + ox + (cells[shownK * 3] + 0.5) * cell
    const ay = sr.top + oy + (cells[shownK * 3 + 1] + 0.5) * cell
    // 页面滚动把那一格带出屏幕（或带出舞台）时收起卡片；以前会被夹在视口边上，像粘在屏幕底部跟着滚
    if (ay < Math.max(sr.top, 0) || ay > Math.min(sr.bottom, innerHeight)) {
      curK = -1
      hideCard()
      // 夜空里：放大镜一起收，接着换照片
      if (scene) { mouse.ts = 0; kick() }
      return
    }
    const w = card.offsetWidth, h = card.offsetHeight
    const ln = lens()
    const gap = cell * ln.sigma * (2.2 + ln.push * 0.6) + 12
    const top = opts.cardTop === undefined ? Math.max(sr.top, CARD_EDGE) : Math.max(opts.cardTop, CARD_EDGE)
    const bottom = opts.cardTop === undefined ? Math.min(sr.bottom, innerHeight - CARD_EDGE) : innerHeight - CARD_EDGE
    const roomAbove = ay - gap - top
    const roomBelow = bottom - (ay + gap)
    const above = roomAbove >= h || (roomBelow < h && roomAbove >= roomBelow)
    let y = above ? ay - gap - h : ay + gap
    y = Math.max(top, Math.min(bottom - h, y))
    const x = Math.max(sr.left, Math.min(sr.right - w, ax - w / 2))
    card.dataset.side = above ? 'above' : 'below'
    card.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`
    // 尖角对准格子中心，夹在卡片圆角之内
    const cx = Math.max(CARET_INSET, Math.min(w - CARET_INSET, ax - x))
    dom.cardCaret.style.left = `${Math.round(cx - dom.cardCaret.offsetWidth / 2)}px`
  }

  function open(k: number) {
    navigate(hrefOf(itemOf(k)))
  }

  const inMosaic = (x: number, y: number, margin: number) =>
    x > ox - margin && y > oy - margin && x < ox + L.cols * cell + margin && y < oy + L.rows * cell + margin
  const isCanvas = (t: EventTarget | null) => t === canvas

  /**
   * 缩放手势（桌面与触屏都有）：Ctrl / ⌘ + 滚轮、触控板双指捏合（浏览器把它报成带 ctrlKey 的滚轮）按指针位置缩放；
   * 放大以后普通滚轮挪画面，挪到边了就把滚动还给页面。
   */
  function bindWheel() {
    on(canvas, 'wheel', (e: WheelEvent) => {
      const r = stage.getBoundingClientRect()
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? sh : 1
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        // 触控板捏合每次只报几个像素，鼠标滚轮一格就是 100：每次最多放大 / 缩小约 1.35 倍，一格不至于跳到底
        const dz = Math.max(-30, Math.min(30, e.deltaY * unit))
        setZoom(zoom * Math.exp(-dz * 0.01), e.clientX - r.left, e.clientY - r.top)
        return
      }
      if (zoom > 1.001 && panBy(-e.deltaX * unit, -e.deltaY * unit)) e.preventDefault()
    }, { passive: false })
  }

  function bindPointer(target: Window | HTMLElement) {
    bindWheel()
    if (!touch) {
      // 放大以后按住拖动挪画面（像设计软件里的抓手）；拖过了就不算点击
      let pan: { x: number; y: number; moved: boolean; id: number } | null = null
      let swallowClick = false
      on(canvas, 'pointerdown', (e: PointerEvent) => {
        if (e.button !== 0 || zoom <= 1.001) return
        pan = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId }
      })
      on(window, 'pointermove', (e: PointerEvent) => {
        if (!pan || e.pointerId !== pan.id) return
        const dx = e.clientX - pan.x, dy = e.clientY - pan.y
        if (!pan.moved && Math.hypot(dx, dy) < 4) return
        if (!pan.moved) {
          pan.moved = true
          try { canvas.setPointerCapture(pan.id) } catch { /* 指针已经抬起 */ }
          curK = -1
          hideCard()
          mouse.ts = 0
        }
        canvas.style.cursor = 'grabbing'
        pan.x = e.clientX
        pan.y = e.clientY
        panBy(dx, dy)
      })
      const endPan = () => {
        if (pan?.moved) swallowClick = true
        pan = null
      }
      on(window, 'pointerup', endPan)
      on(window, 'pointercancel', endPan)
      on(canvas, 'click', (e: MouseEvent) => {
        if (!swallowClick) return
        swallowClick = false
        e.stopImmediatePropagation()
      }, { capture: true })
      on(target, 'pointermove', (e: PointerEvent) => {
        if (pan?.moved) return
        if (!isCanvas(e.target)) {
          if (curK >= 0) { curK = -1; hideCard() }
          mouse.ts = 0
          canvas.style.cursor = ''
          setEngaged(false)
          kick()
          return
        }
        const rect = stage.getBoundingClientRect()
        const x = e.clientX - rect.left, y = e.clientY - rect.top
        mouse.tx = x
        mouse.ty = y
        const inside = inMosaic(x, y, cell * 2)
        if (inside && mouse.s < 0.01) { mouse.x = x; mouse.y = y }
        mouse.ts = inside && live() ? 1 : 0
        setEngaged(inside)
        kick()
        let k = hit(x, y)
        if (k >= 0 && !appeared(k)) k = -1
        canvas.style.cursor = k >= 0 ? 'pointer' : zoom > 1.001 ? 'grab' : ''
        if (k !== curK) {
          curK = k
          clearTimeout(dwell)
          if (k < 0) hideCard()
          else if (shownK >= 0) showCard(k) // 已经在看卡片时，换格直接换内容
          else dwell = setTimeout(() => { if (curK === k) showCard(k) }, 100)
        }
      })
      on(document.documentElement, 'pointerleave', () => {
        curK = -1
        mouse.ts = 0
        hideCard()
        setEngaged(false)
        kick()
      })
      on(target, 'click', (e: MouseEvent) => {
        if (!isCanvas(e.target)) return
        if (curK >= 0) open(curK)
        else if (!finished) skip() // 还在拼：点空白处直接拼完
      })
    } else {
      bindTouch()
    }
  }

  /**
   * 手机（触屏）：按住马赛克拖动，放大镜跟着手指走，预览卡随手指下的那一格换；松手后放大镜和卡片留在原处，
   * 点卡片或再点同一格在新标签页打开。只有按在照片上（或紧挨着照片）才接管这次触摸、不让页面滚动；
   * 按在字形外、「6」的空心里，页面照常滚。两指（缩放）一律不接管。
   * 还在拼的时候，点一下（不拖）就直接拼完。
   */
  function bindTouch() {
    let drag: { x0: number; y0: number; moved: boolean; before: number; pan: boolean; lx: number; ly: number } | null = null
    let pinch: { d0: number; mx: number; my: number; z0: number; ox0: number; oy0: number } | null = null
    const local = (t: Touch) => {
      const r = stage.getBoundingClientRect()
      return [t.clientX - r.left, t.clientY - r.top] as const
    }
    const nearTile = (x: number, y: number) => {
      if (!inMosaic(x, y, cell)) return false
      const c = Math.floor((x - ox) / cell), r = Math.floor((y - oy) / cell)
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const cc = c + dc, rr = r + dr
          if (cc >= 0 && rr >= 0 && cc < L.cols && rr < L.rows && grid[rr * L.cols + cc] >= 0) return true
        }
      }
      return false
    }
    const lensTo = (x: number, y: number, snap: boolean) => {
      mouse.tx = x
      mouse.ty = y
      if (snap || mouse.s < 0.01) { mouse.x = x; mouse.y = y }
      mouse.ts = live() && !reduced ? 1 : 0
      kick()
    }
    const pick = (x: number, y: number) => {
      let k = hit(x, y)
      if (k >= 0 && !appeared(k)) k = -1
      if (k >= 0 && k !== shownK) showCard(k)
      return k
    }
    const release = () => {
      hideCard()
      mouse.ts = 0
      kick()
    }

    // 两指都按在拼图上：捏合缩放 + 一起挪（两指中点底下那一点跟着手指走），不让页面跟着缩放
    const startPinch = (e: TouchEvent) => {
      const [a, b] = [local(e.targetTouches[0]), local(e.targetTouches[1])]
      pinch = {
        d0: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])),
        mx: (a[0] + b[0]) / 2,
        my: (a[1] + b[1]) / 2,
        z0: zoom,
        ox0: ox,
        oy0: oy,
      }
      drag = null
      release()
    }

    on(canvas, 'touchstart', (e: TouchEvent) => {
      if (e.targetTouches.length === 2) {
        e.preventDefault()
        startPinch(e)
        return
      }
      if (e.touches.length !== 1) {
        drag = null
        return
      }
      const [x, y] = local(e.touches[0])
      // 抓手：放大以后单指挪画面，按在哪里都算（放大前没得挪，照放大镜处理）
      if (tool === 'hand' && zoom > 1.001) {
        e.preventDefault()
        drag = { x0: x, y0: y, moved: false, before: shownK, pan: true, lx: x, ly: y }
        return
      }
      // 松手后留着的放大镜：按在它鼓起的那一片上，按看到的位置认格子
      const k0 = mouse.s > 0.01 ? hitLens(x, y) : hit(x, y)
      if (k0 < 0 && !nearTile(x, y)) return
      e.preventDefault()
      drag = { x0: x, y0: y, moved: false, before: shownK, pan: false, lx: x, ly: y }
      setEngaged(true)
      if (!finished) return
      if (k0 >= 0 && k0 === shownK) return // 点的是正开着卡片的那一格：松手时跳转，放大镜先别动
      lensTo(x, y, true)
      pick(x, y)
    }, { passive: false })

    on(canvas, 'touchmove', (e: TouchEvent) => {
      if (pinch) {
        if (e.targetTouches.length < 2) return
        e.preventDefault()
        const [a, b] = [local(e.targetTouches[0]), local(e.targetTouches[1])]
        const d = Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1]))
        const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2
        const nz = Math.min(maxZoom, Math.max(1, (pinch.z0 * d) / pinch.d0))
        const k = nz / pinch.z0
        zoom = nz
        cell = baseCell * zoom
        ox = mx - (pinch.mx - pinch.ox0) * k
        oy = my - (pinch.my - pinch.oy0) * k
        clampPan()
        viewChanged()
        return
      }
      if (!drag) return
      if (e.touches.length !== 1) {
        drag = null
        return
      }
      e.preventDefault()
      const [x, y] = local(e.touches[0])
      if (!drag.moved && Math.hypot(x - drag.x0, y - drag.y0) > 6) drag.moved = true
      if (!drag.moved) return
      if (drag.pan) {
        panBy(x - drag.lx, y - drag.ly)
        drag.lx = x
        drag.ly = y
        return
      }
      lensTo(x, y, false)
      pick(x, y)
    }, { passive: false })

    const end = (e: TouchEvent) => {
      if (pinch) {
        if (e.cancelable) e.preventDefault()
        if (e.targetTouches.length === 0) pinch = null
        return
      }
      const d = drag
      drag = null
      if (!d) return
      if (e.cancelable) e.preventDefault()
      if (!finished) {
        if (!d.moved) skip()
        return
      }
      if (d.moved) return // 拖完松手：放大镜和卡片留在原处
      if (d.pan) {
        // 抓手模式下轻点：看这一格（不开放大镜），再点同一格跳转
        let k = hit(d.x0, d.y0)
        if (k >= 0 && !appeared(k)) k = -1
        if (k >= 0 && k === d.before) open(k)
        else if (k >= 0) showCard(k)
        else release()
        return
      }
      const k = mouse.s > 0.01 ? hitLens(d.x0, d.y0) : hit(d.x0, d.y0)
      if (k >= 0 && k === d.before && appeared(k)) { open(k); return }
      if (k < 0 && shownK < 0) release()
    }
    on(canvas, 'touchend', end, { passive: false })
    // iOS Safari 的捏合还会另报 gesture 事件：拼图上的捏合归拼图，不让整页跟着缩放
    on(canvas, 'gesturestart', (e: Event) => e.preventDefault())
    on(canvas, 'gesturechange', (e: Event) => e.preventDefault())
    on(canvas, 'touchcancel', () => {
      drag = null
      pinch = null
    })

    // 按在字形外的空白处（这次触摸没被接管，浏览器照常合成 click）：还在拼就拼完，拼完了就收起卡片
    on(canvas, 'click', () => {
      if (!finished) skip()
      else if (shownK >= 0 || mouse.ts > 0) release()
    })
    // 点到马赛克和卡片以外的地方也收起
    on(document, 'click', (e: MouseEvent) => {
      if (shownK < 0 || isCanvas(e.target) || (e.target instanceof Node && card.contains(e.target))) return
      release()
    })
  }

  // ---------- 失败：交给组件决定（画廊模块给回全直播合集的链接） ----------
  function fail() {
    if (raf) cancelAnimationFrame(raf)
    raf = 0
    gl = null
    c2d = null
    canvas.style.display = 'none'
    if (!destroyed) onPhase('failed')
  }

  // ---------- 启动 ----------
  async function main() {
    onPhase('loading')
    schedule()
    fit()
    bindPointer(touch ? stage : window)
    if (touch) on(card, 'click', () => { if (shownK >= 0) open(shownK) })
    on(window, 'resize', () => { fit(); placeCard(); kick() })
    on(window, 'scroll', () => {
      // 滚动时指针没动但格子已经移走：桌面撤掉放大镜与卡片，免得点到旧位置；手机让卡片跟着那一格走
      if (!touch && curK >= 0) { curK = -1; hideCard() }
      if (!touch) { mouse.ts = 0; kick() }
      else placeCard()
    }, { passive: true })
    const ro = new ResizeObserver(() => { fit(); placeCard(); kick() })
    ro.observe(stage)
    cleanups.push(() => ro.disconnect())

    let ok = false
    if (qs.get('render') !== '2d') {
      try { ok = initGL() } catch (e) { console.error(e); ok = false }
    }
    const tiles = mobile && !scene ? D.mobileTiles : D.items.length
    const count = Math.ceil(tiles / D.perAtlas)
    computeNeeds(count)
    if (ok) {
      fit()
      const g = gl as WebGL2RenderingContext | null
      if (!g) return
      prepareAtlasTex(g, count)
      buildInstances()
      const atlases = streamAtlases((i, img) => uploadAtlas(g, i, img))
      atlases.all.catch(fail)
      // 夜空那一版开头是史莱姆在跳，照片后面才用得上：不等图
      if (!scene) await atlases.first
      if (destroyed || gl !== g) return
      start()
      return
    }
    // 没有 WebGL2：换 Canvas 2D。上下文已经建成 webgl2（建了但着色器出错）的画布要不到 2d，只能放弃
    if (gl || !init2d()) {
      fail()
      return
    }
    fit()
    build2d()
    const atlases = streamAtlases((i, img) => {
      if (!c2d) return false
      atlasImgs[i] = img
      // 底图里可能已经烤进了「图集没到、所以没画出来」的空位：清掉重烤
      reset2d()
      return true
    })
    atlases.all.catch(fail)
    if (!scene) await atlases.first
    if (destroyed || !c2d) return
    start()
  }

  // 调试：?fps=1 时暴露透镜定位和基准测试，每帧 readPixels 强制等 GPU 画完，测每帧真实耗时
  if (showFps) {
    const w = window as unknown as Record<string, unknown>
    w.__mosaicLens = (fx: number, fy: number) => {
      mouse.x = mouse.tx = ox + L.cols * cell * fx
      mouse.y = mouse.ty = oy + L.rows * cell * fy
      mouse.s = mouse.ts = 1
      draw(now())
      return [mouse.x, mouse.y]
    }
    w.__mosaicBench = (frames = 120, withLens = true) => {
      const g = gl
      if (!g) return 'no webgl'
      const t = endTime + 1
      const saved = { ...mouse }
      if (withLens) {
        mouse.x = mouse.tx = ox + L.cols * cell * 0.3
        mouse.y = mouse.ty = oy + L.rows * cell * 0.5
        mouse.s = mouse.ts = 1
      }
      g.finish()
      const a = performance.now()
      const px = new Uint8Array(4)
      for (let i = 0; i < frames; i++) {
        mouse.x += 0.7
        draw(t)
        g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px)
      }
      const ms = (performance.now() - a) / frames
      Object.assign(mouse, saved)
      return { msPerFrame: +ms.toFixed(3), tiles: N, near: nearCount, canvas: [canvas.width, canvas.height] }
    }
    cleanups.push(() => { delete w.__mosaicLens; delete w.__mosaicBench })
    if (dom.fps) dom.fps.style.display = 'block'
  }

  main().catch((e) => {
    if (destroyed) return
    console.error(e)
    fail()
  })

  return {
    skip,
    setSpeed,
    zoomBy(factor) {
      setZoom(zoom * factor, sw / 2, sh / 2)
    },
    resetView() {
      setZoom(1, sw / 2, sh / 2)
    },
    setYears(next) {
      const mask = next.reduce((m, y) => m | yearBit(y), 0)
      if (mask === yearMask) return
      yearMask = mask
      if (shownK >= 0 && !inYear(shownK)) {
        curK = -1
        hideCard()
      }
      if (c2d) reset2d()
      kick()
    },
    setTool(next) {
      tool = next
      if (next === 'hand') {
        mouse.ts = 0
        kick()
      }
    },
    replay() {
      if (!live()) return
      schedule()
      if (c2d) build2d()
      else buildInstances()
      start()
    },
    setParam(key, value) {
      P[key] = value
      qs.set(key, String(value))
      history.replaceState(null, '', '?' + qs.toString())
      kick()
    },
    destroy() {
      destroyed = true
      if (raf) cancelAnimationFrame(raf)
      raf = 0
      cleanups.forEach((fn) => fn())
      cleanups.length = 0
      card.style.display = 'none'
      const g = gl
      if (g) {
        if (atlasTex) g.deleteTexture(atlasTex)
        if (bufMain) g.deleteBuffer(bufMain)
        if (bufNear) g.deleteBuffer(bufNear)
        if (vaoMain) g.deleteVertexArray(vaoMain)
        if (vaoNear) g.deleteVertexArray(vaoNear)
        if (prog) g.deleteProgram(prog)
        // 不主动 loseContext：StrictMode 下同一块 canvas 会立刻被重新挂载，丢失态的上下文无法复用。
        // 组件真正卸载时 canvas 随之被回收，上下文由浏览器释放。
      }
      gl = null
      c2d = null
      atlasImgs.forEach((b) => { if ('close' in b) b.close() })
      atlasImgs = []
    },
  }
}
