/**
 * 照片马赛克引擎（原生 WebGL2）。
 *
 * 一次 drawArraysInstanced 画出全部方块（每块 12 个顶点：先落影、后照片），实例顺序就是贴的顺序，
 * 所以后贴的自然压在先贴的上面。放大镜所在的一小片格子在主批次里隐藏，按离鼠标由远到近另画一批，
 * 中心那张永远在最上层。入场动画、鼓起、落影全在着色器里算，JS 每帧只改几个 uniform。
 *
 * 引擎不碰 React：DOM 节点由组件传入，卡片内容由引擎直接写（和原独立版同一套逻辑），
 * 组件只负责挂载与 destroy()。
 *
 * 地址栏参数（都可选）：
 *   dur=14   贴满用的秒数          ease=0.6  节奏曲线指数 p（越小开头越慢）
 *   mix=0.5  日期与序号各占几成    mag=3     放大镜倍数
 *   sigma=2.2 放大镜半径（格）     push=1.6  周围方块被推开的程度
 *   rot=0    每张最终随机倾斜的最大角度
 *   layout=desktop|mobile 强制版式   still=1 直接看静态图   fps=1 显示帧率并挂调试钩子
 */

export type MosaicKind = 'live' | 'video' | 'photo'

interface MosaicItem {
  id: string
  d: string
  t: string
  k: MosaicKind
  w: number
  h: number
}

interface MosaicLayout {
  cols: number
  rows: number
  count: number
  cells: number[]
  days: number[]
}

interface MosaicData {
  tile: number
  atlasSize: number
  perRow: number
  perAtlas: number
  atlases: string[]
  mobileTiles: number
  items: MosaicItem[]
  layouts: { desktop: MosaicLayout; mobile: MosaicLayout }
}

export type MosaicPhase = 'loading' | 'playing' | 'done'

export interface MosaicDom {
  stage: HTMLElement
  canvas: HTMLCanvasElement
  still: HTMLImageElement
  card: HTMLElement
  cardBox: HTMLElement
  cardPh: HTMLElement
  cardImg: HTMLImageElement
  cardDate: HTMLElement
  cardTitle: HTMLElement
  cardKind: HTMLElement
  fps: HTMLElement | null
}

export interface MosaicOptions {
  dom: MosaicDom
  /** 资源目录，带结尾斜杠，如 /mosaic/ */
  base: string
  query: URLSearchParams
  /** 阴影底色（0–1 浮点 RGB），由站点色板转换而来 */
  shadowRgb: [number, number, number]
  stillAlt: string
  kindLabels: Record<MosaicKind, string>
  navigate: (href: string) => void
  onPhase: (phase: MosaicPhase) => void
}

export interface MosaicHandle {
  destroy: () => void
  skip: () => void
  replay: () => void
  setParam: (key: TunableKey, value: number) => void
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

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 aA;   // col, row, tile, unused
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
out vec2 vLocal;
flat out vec2 vHalf;
flat out float vAlpha;
flat out float vShadow;
flat out float vBlur;
flat out float vSA;
flat out float vR;
flat out float vLayer;
flat out vec2 vCR;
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
  vAlpha = alpha;
  vShadow = shadow ? 1. : 0.;
  vBlur = blur;
  vSA = clamp(0.12 + 0.88 * lift, 0., 1.);
  vR = rr;
  float t = aA.z;
  float layer = floor(t / uPerAtlas);
  float slot = t - layer * uPerAtlas;
  vLayer = layer;
  vCR = vec2(mod(slot, uPerRow), floor(slot / uPerRow));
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
  'uDpr', 'uTex', 'uInset', 'uShadowA', 'uShadowCol', 'uGap', 'uRadius',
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
  const { dom, base, query: qs, navigate, onPhase } = opts
  const { stage, canvas, still, card, cardBox, cardPh, cardImg } = dom
  const P = readParams(qs)
  const showFps = qs.get('fps') === '1'
  const cleanups: (() => void)[] = []
  let destroyed = false

  const touch = !matchMedia('(hover: hover) and (pointer: fine)').matches
  const forced = qs.get('layout')
  const mobile = forced
    ? forced === 'mobile'
    : innerWidth < 768 || (touch && Math.min(innerWidth, innerHeight) < 820)
  card.style.pointerEvents = touch ? 'auto' : 'none'
  const reduced = qs.get('still') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches

  let D!: MosaicData
  let L!: MosaicLayout
  let N = 0
  let cells: number[] = []
  let grid = new Int32Array(0)
  let sw = 0, sh = 0, cell = 1, ox = 0, oy = 0, dpr = 1
  let rectLeft = 0, rectTop = 0

  const on = <T extends EventTarget>(t: T, type: string, fn: (e: never) => void, o?: AddEventListenerOptions) => {
    t.addEventListener(type, fn as EventListener, o)
    cleanups.push(() => t.removeEventListener(type, fn as EventListener, o))
  }

  // ---------- 布局：整个字形在舞台里 contain 居中 ----------
  let gl: WebGL2RenderingContext | null = null

  function fit() {
    if (!L) return
    const r = stage.getBoundingClientRect()
    rectLeft = r.left
    rectTop = r.top
    sw = stage.clientWidth
    sh = stage.clientHeight
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    cell = Math.max(1, Math.min(sw / L.cols, sh / L.rows))
    ox = (sw - L.cols * cell) / 2
    oy = (sh - L.rows * cell) / 2
    if (gl) {
      canvas.width = Math.round(sw * dpr)
      canvas.height = Math.round(sh * dpr)
    }
    if (!still.hidden) {
      Object.assign(still.style, {
        left: ox + 'px', top: oy + 'px', width: L.cols * cell + 'px', height: L.rows * cell + 'px',
      })
    }
  }

  function hit(x: number, y: number) {
    const c = Math.floor((x - ox) / cell)
    const r = Math.floor((y - oy) / cell)
    if (c < 0 || r < 0 || c >= L.cols || r >= L.rows) return -1
    return grid[r * L.cols + c]
  }

  // ---------- 时间表：第 i 张在 t0[i] 秒开始贴 ----------
  let t0 = new Float32Array(0)
  let adur = new Float32Array(0)
  let endTime = 0
  function schedule() {
    t0 = new Float32Array(N)
    adur = new Float32Array(N)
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
    g.attachShader(pr, compile(g, g.VERTEX_SHADER, VS))
    g.attachShader(pr, compile(g, g.FRAGMENT_SHADER, FS))
    g.linkProgram(pr)
    if (!g.getProgramParameter(pr, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(pr) ?? 'link')
    for (const n of UNIFORMS) U[n] = g.getUniformLocation(pr, n)
    on(canvas, 'webglcontextlost', (e: Event) => {
      e.preventDefault()
      toStill()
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
      inst[o + 4] = t0[i]
      inst[o + 5] = adur[i]
      inst[o + 6] = (rnd() * 2 - 1) * maxRot
      inst[o + 7] = rnd()
    }
    if (!bufMain) {
      bufMain = g.createBuffer()
      vaoMain = makeVao(g, bufMain)
      const R = Math.ceil(Math.max(P.sigma, 4) * 3) + 1
      nearMax = (2 * R + 3) * (2 * R + 3)
      bufNear = g.createBuffer()
      g.bindBuffer(g.ARRAY_BUFFER, bufNear)
      g.bufferData(g.ARRAY_BUFFER, nearMax * 32, g.DYNAMIC_DRAW)
      vaoNear = makeVao(g, bufNear)
    }
    g.bindBuffer(g.ARRAY_BUFFER, bufMain)
    g.bufferData(g.ARRAY_BUFFER, inst, g.STATIC_DRAW)
  }

  async function loadAtlases(g: WebGL2RenderingContext, count: number) {
    const bitmaps: (ImageBitmap | HTMLImageElement)[] = []
    await Promise.all(D.atlases.slice(0, count).map(async (name, i) => {
      const res = await fetch(base + name)
      const blob = await res.blob()
      let bmp: ImageBitmap | HTMLImageElement
      try {
        bmp = await createImageBitmap(blob, {
          imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none',
        })
      } catch {
        bmp = await new Promise<HTMLImageElement>((ok, bad) => {
          const im = new Image()
          im.onload = () => ok(im)
          im.onerror = bad
          im.src = URL.createObjectURL(blob)
        })
      }
      bitmaps[i] = bmp
    }))
    if (destroyed) {
      bitmaps.forEach((b) => { if (b && 'close' in b) b.close() })
      return false
    }
    const S = D.atlasSize
    atlasTex = g.createTexture()
    g.activeTexture(g.TEXTURE0)
    g.bindTexture(g.TEXTURE_2D_ARRAY, atlasTex)
    g.texStorage3D(g.TEXTURE_2D_ARRAY, Math.log2(S) + 1, g.RGBA8, S, S, count)
    g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false)
    bitmaps.forEach((b, i) => g.texSubImage3D(g.TEXTURE_2D_ARRAY, 0, 0, 0, i, S, S, 1, g.RGBA, g.UNSIGNED_BYTE, b))
    g.generateMipmap(g.TEXTURE_2D_ARRAY)
    g.texParameteri(g.TEXTURE_2D_ARRAY, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR)
    g.texParameteri(g.TEXTURE_2D_ARRAY, g.TEXTURE_MAG_FILTER, g.LINEAR)
    g.texParameteri(g.TEXTURE_2D_ARRAY, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE)
    g.texParameteri(g.TEXTURE_2D_ARRAY, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE)
    bitmaps.forEach((b) => { if ('close' in b) b.close() })
    return true
  }

  // ---------- 放大镜 ----------
  const mouse = { x: -1e4, y: -1e4, tx: -1e4, ty: -1e4, s: 0, ts: 0 }
  let nearRect: number[] | null = null
  let nearCount = 0
  const nearData: [number, number][] = []

  function updateNear(g: WebGL2RenderingContext) {
    nearRect = null
    nearCount = 0
    if (mouse.s < 0.002) return
    const R = Math.ceil(P.sigma * 3) + 1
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

  // ---------- 渲染循环 ----------
  let clock0 = 0, pausedAt = 0, raf = 0, started = false, finished = false
  const pauseReasons = new Set<string>()
  const now = () => (performance.now() - clock0) / 1000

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
    g.uniform3f(U.uLens ?? null, P.sigma, P.mag, P.push)
    g.uniform1f(U.uPerRow ?? null, D.perRow)
    g.uniform1f(U.uPerAtlas ?? null, D.perAtlas)
    g.uniform1f(U.uDpr ?? null, dpr)
    g.uniform1i(U.uTex ?? null, 0)
    g.uniform1f(U.uInset ?? null, 3 / D.tile)
    g.uniform1f(U.uShadowA ?? null, P.shadow)
    g.uniform3f(U.uShadowCol ?? null, opts.shadowRgb[0], opts.shadowRgb[1], opts.shadowRgb[2])
    g.uniform1f(U.uGap ?? null, TILE_GAP)
    g.uniform1f(U.uRadius ?? null, TILE_RADIUS)
    updateNear(g)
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

  let fpsN = 0, fpsT = 0
  function frame(ts: number) {
    raf = 0
    if (destroyed || pauseReasons.size) return
    const t = now()
    mouse.x += (mouse.tx - mouse.x) * 0.32
    mouse.y += (mouse.ty - mouse.y) * 0.32
    mouse.s += (mouse.ts - mouse.s) * 0.14
    if (mouse.ts === 0 && mouse.s < 0.002) mouse.s = 0
    draw(t)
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
    }
    const moving = Math.abs(mouse.tx - mouse.x) + Math.abs(mouse.ty - mouse.y) > 0.3 || Math.abs(mouse.ts - mouse.s) > 0.002
    if (t < endTime || moving || showFps) kick()
  }
  function kick() {
    if (!raf && gl && started && !destroyed && !pauseReasons.size) raf = requestAnimationFrame(frame)
  }

  function start() {
    clock0 = performance.now()
    if (pauseReasons.size) pausedAt = clock0 // 加载期间已被暂停：恢复时只补回暂停之后的那段
    started = true
    finished = false
    onPhase('playing')
    kick()
  }
  function skip() {
    if (!gl || !started) return
    clock0 = performance.now() - endTime * 1000
    kick()
  }

  function setPaused(reason: string, paused: boolean) {
    const was = pauseReasons.size > 0
    if (paused) pauseReasons.add(reason)
    else pauseReasons.delete(reason)
    const is = pauseReasons.size > 0
    if (!was && is) {
      pausedAt = performance.now()
      if (raf) cancelAnimationFrame(raf)
      raf = 0
    } else if (was && !is) {
      if (pausedAt) clock0 += performance.now() - pausedAt
      pausedAt = 0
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

  // ---------- 预览卡 ----------
  let curK = -1, shownK = -1, lastX = 0, lastY = 0
  let dwell: ReturnType<typeof setTimeout> | undefined
  let hideTimer: ReturnType<typeof setTimeout> | undefined
  const prefetched = new Set<number>()
  cleanups.push(() => { clearTimeout(dwell); clearTimeout(hideTimer) })

  const appeared = (k: number) => !gl || (started && now() >= t0[k] + 0.15)
  const midUrl = (tile: number) => `${base}mid/${tile}.webp`
  function prefetch(tile: number) {
    if (prefetched.has(tile)) return
    prefetched.add(tile)
    const im = new Image()
    im.decoding = 'async'
    im.src = midUrl(tile)
  }
  const hrefOf = (it: MosaicItem) => (it.k === 'photo' ? `/gallery/?photo=${encodeURIComponent(it.id)}` : `/e/${it.id}/`)

  function showCard(k: number) {
    const tile = cells[k * 3 + 2]
    const it = D.items[tile]
    shownK = k
    const targetW = touch ? 108 : 220
    const s = Math.min(targetW / it.w, (touch ? 150 : 260) / it.h)
    cardBox.style.width = Math.round(it.w * s) + 'px'
    cardBox.style.height = Math.round(it.h * s) + 'px'
    if (gl) {
      const layer = Math.floor(tile / D.perAtlas), slot = tile % D.perAtlas
      const c = slot % D.perRow, r = Math.floor(slot / D.perRow)
      cardPh.style.backgroundImage = `url(${base}${D.atlases[layer]})`
      cardPh.style.backgroundSize = `${D.perRow * 100}% ${D.perRow * 100}%`
      cardPh.style.backgroundPosition = `${(c / (D.perRow - 1)) * 100}% ${(r / (D.perRow - 1)) * 100}%`
    } else {
      cardPh.style.backgroundImage = ''
    }
    cardImg.dataset.loaded = 'false'
    cardImg.onload = () => { if (shownK === k) cardImg.dataset.loaded = 'true' }
    cardImg.src = midUrl(tile)
    if (cardImg.complete && cardImg.naturalWidth) cardImg.dataset.loaded = 'true'
    dom.cardDate.textContent = it.d || ''
    dom.cardTitle.textContent = it.t || ''
    dom.cardKind.textContent = opts.kindLabels[it.k]
    clearTimeout(hideTimer)
    card.style.display = 'flex'
    placeCard()
    requestAnimationFrame(() => { if (shownK === k) card.dataset.show = 'true' })
    // 预取周围 8 块的中图
    const c0 = cells[k * 3], r0 = cells[k * 3 + 1]
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const c = c0 + dc, r = r0 + dr
        if ((dc || dr) && c >= 0 && r >= 0 && c < L.cols && r < L.rows) {
          const kk = grid[r * L.cols + c]
          if (kk >= 0) prefetch(cells[kk * 3 + 2])
        }
      }
    }
  }
  function hideCard() {
    shownK = -1
    card.dataset.show = 'false'
    clearTimeout(dwell)
    clearTimeout(hideTimer)
    // 等淡出结束再真正隐藏，免得透明的卡片挡住点击
    hideTimer = setTimeout(() => { if (shownK < 0) card.style.display = 'none' }, 200)
  }
  function placeCard() {
    if (touch) {
      // 点的是下半屏就把卡片放到顶上，别挡住手指
      card.style.left = '12px'
      card.style.right = '12px'
      if (lastY > innerHeight * 0.5) {
        card.style.top = '12px'
        card.style.bottom = 'auto'
      } else {
        card.style.top = 'auto'
        card.style.bottom = 'calc(12px + env(safe-area-inset-bottom))'
      }
      return
    }
    const w = card.offsetWidth, h = card.offsetHeight
    // 卡片放在放大镜鼓起范围之外，别挡住正在看的那片
    const gap = Math.max(28, cell * P.sigma * (2.2 + P.push * 0.6)) + 12
    let x = lastX + gap
    if (x + w > innerWidth - 12) x = lastX - gap - w
    const y = Math.max(12, Math.min(innerHeight - h - 12, lastY - h * 0.35))
    card.style.right = 'auto'
    card.style.bottom = 'auto'
    card.style.left = Math.max(12, x) + 'px'
    card.style.top = y + 'px'
  }

  function open(k: number) {
    navigate(hrefOf(D.items[cells[k * 3 + 2]]))
  }

  const inMosaic = (x: number, y: number, margin: number) =>
    x > ox - margin && y > oy - margin && x < ox + L.cols * cell + margin && y < oy + L.rows * cell + margin
  const isCanvas = (t: EventTarget | null) => t === canvas || t === still

  function bindPointer(target: Window | HTMLElement) {
    if (!touch) {
      on(target, 'pointermove', (e: PointerEvent) => {
        if (!isCanvas(e.target)) {
          if (curK >= 0) { curK = -1; hideCard() }
          mouse.ts = 0
          canvas.style.cursor = ''
          kick()
          return
        }
        const r = stage.getBoundingClientRect()
        rectLeft = r.left
        rectTop = r.top
        const x = e.clientX - rectLeft, y = e.clientY - rectTop
        lastX = e.clientX
        lastY = e.clientY
        mouse.tx = x
        mouse.ty = y
        const inside = inMosaic(x, y, cell * 2)
        if (inside && mouse.s < 0.01) { mouse.x = x; mouse.y = y }
        mouse.ts = inside && gl ? 1 : 0
        kick()
        let k = hit(x, y)
        if (k >= 0 && !appeared(k)) k = -1
        const cur = k >= 0 ? 'pointer' : ''
        canvas.style.cursor = cur
        still.style.cursor = cur
        if (k !== curK) {
          curK = k
          clearTimeout(dwell)
          if (k < 0) hideCard()
          else if (shownK >= 0) showCard(k) // 已经在看卡片时，换格直接换内容
          else dwell = setTimeout(() => { if (curK === k) showCard(k) }, 100)
        } else if (shownK >= 0) placeCard()
      })
      on(document.documentElement, 'pointerleave', () => { curK = -1; mouse.ts = 0; hideCard(); kick() })
      on(target, 'click', (e: MouseEvent) => { if (curK >= 0 && isCanvas(e.target)) open(curK) })
    } else {
      on(target, 'click', (e: MouseEvent) => {
        if (!isCanvas(e.target)) return
        const r = stage.getBoundingClientRect()
        rectLeft = r.left
        rectTop = r.top
        const x = e.clientX - rectLeft, y = e.clientY - rectTop
        lastX = e.clientX
        lastY = e.clientY
        let k = hit(x, y)
        if (k >= 0 && !appeared(k)) k = -1
        if (k < 0) { hideCard(); mouse.ts = 0; kick(); return }
        if (k === shownK) { open(k); return }
        const c = cells[k * 3], rr = cells[k * 3 + 1]
        mouse.tx = ox + (c + 0.5) * cell
        mouse.ty = oy + (rr + 0.5) * cell
        if (mouse.s < 0.01) { mouse.x = mouse.tx; mouse.y = mouse.ty }
        mouse.ts = gl && !reduced ? 1 : 0
        kick()
        showCard(k)
      })
    }
  }

  // ---------- 静态图 ----------
  function toStill() {
    gl = null
    if (raf) cancelAnimationFrame(raf)
    raf = 0
    canvas.style.display = 'none'
    still.hidden = false
    still.alt = opts.stillAlt
    still.src = base + (mobile ? 'static-mobile.webp' : 'static-desktop.webp')
    onPhase('done')
    fit()
  }

  // ---------- 启动 ----------
  async function main() {
    onPhase('loading')
    const res = await fetch(base + 'data.json')
    const data = (await res.json()) as MosaicData
    if (destroyed) return
    D = data
    L = D.layouts[mobile ? 'mobile' : 'desktop']
    cells = L.cells
    N = cells.length / 3
    grid = new Int32Array(L.cols * L.rows).fill(-1)
    for (let k = 0; k < N; k++) grid[cells[k * 3 + 1] * L.cols + cells[k * 3]] = k
    schedule()
    fit()
    bindPointer(touch ? stage : window)
    if (touch) on(card, 'click', () => { if (shownK >= 0) open(shownK) })
    on(window, 'resize', () => { fit(); kick() })
    on(window, 'scroll', () => {
      const r = stage.getBoundingClientRect()
      rectLeft = r.left
      rectTop = r.top
      // 滚动时指针没动但格子已经移走：撤掉放大镜与卡片，免得点到旧位置
      if (!touch && curK >= 0) { curK = -1; hideCard() }
      if (!touch) { mouse.ts = 0; kick() }
    }, { passive: true })
    const ro = new ResizeObserver(() => { fit(); kick() })
    ro.observe(stage)
    cleanups.push(() => ro.disconnect())

    let ok = false
    if (!reduced) {
      try { ok = initGL() } catch (e) { console.error(e); ok = false }
    }
    if (!ok) {
      toStill()
      return
    }
    fit()
    const g = gl as WebGL2RenderingContext | null
    if (!g) return
    const tiles = mobile ? D.mobileTiles : D.items.length
    if (!(await loadAtlases(g, Math.ceil(tiles / D.perAtlas)))) return
    buildInstances()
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

  main().catch((e) => console.error(e))

  return {
    skip,
    replay() {
      if (!gl || !L) return
      schedule()
      buildInstances()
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
      const g = gl
      if (g) {
        if (atlasTex) g.deleteTexture(atlasTex)
        if (bufMain) g.deleteBuffer(bufMain)
        if (bufNear) g.deleteBuffer(bufNear)
        if (vaoMain) g.deleteVertexArray(vaoMain)
        if (vaoNear) g.deleteVertexArray(vaoNear)
        if (prog) g.deleteProgram(prog)
        // 不主动 loseContext：StrictMode 下同一块 canvas 会立刻被重新挂载，丢失态的上下文无法复用
      }
      gl = null
    },
  }
}
