/* 女流66 照片马赛克 demo
 *
 * 一次 drawArraysInstanced 画出全部方块（每块 12 个顶点：先阴影、后照片），实例顺序就是贴的顺序，
 * 所以后贴的自然压在先贴的上面。放大镜所在的一小片格子在主批次里隐藏，按离鼠标由远到近另画一批，
 * 中心那张永远在最上层。动画、鼓起、阴影全在顶点/片元着色器里算，JS 每帧只改几个 uniform。
 *
 * 地址栏参数（都可选）：
 *   dur=36     贴满用的秒数        ease=2.6  前慢后快程度（1 匀速，越大开头越慢）
 *   mag=3      放大镜倍数          sigma=2.2 放大镜半径（格）     push=1.6 周围方块被推开的程度
 *   rot=3      每张最终随机倾斜的最大角度
 *   layout=desktop|mobile  强制版式      still=1  直接看静态图      fps=1  显示帧率
 */
(() => {
  'use strict';

  const qs = new URLSearchParams(location.search);
  const num = (k, d) => {
    const v = parseFloat(qs.get(k));
    return Number.isFinite(v) ? v : d;
  };
  const P = {
    dur: num('dur', 36),
    ease: num('ease', 2.6),
    delay: num('delay', 0.9),
    rot: num('rot', 3),
    sigma: num('sigma', 2.2),
    mag: num('mag', 3),
    push: num('push', 1.6),
    shadow: num('shadow', 0.32),
  };
  const showFps = qs.get('fps') === '1';

  const $ = (s) => document.querySelector(s);
  const canvas = $('#gl');
  const still = $('#still');
  const card = $('#card');
  const cardImg = card.querySelector('img');
  const cardPh = card.querySelector('.card-ph');
  const cardBox = card.querySelector('.card-img');
  const skipBtn = $('#skip');
  const hintEl = $('#hint');
  const loadingEl = $('#loading');

  const touch = !matchMedia('(hover: hover) and (pointer: fine)').matches;
  const forced = qs.get('layout');
  const mobile = forced ? forced === 'mobile' : touch && Math.min(innerWidth, innerHeight) < 820;
  const reduced = qs.get('still') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (touch) document.body.classList.add('touch');

  let D, L, N, cells, grid;
  let vw = 0, vh = 0, cell = 1, ox = 0, oy = 0, dpr = 1;

  // ---------- 布局 ----------
  function fit() {
    vw = innerWidth;
    vh = innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const mx = mobile ? 0.92 : 0.9;
    const my = mobile ? 0.7 : 0.76;
    cell = Math.min((vw * mx) / L.cols, (vh * my) / L.rows);
    ox = (vw - L.cols * cell) / 2;
    oy = (vh - L.rows * cell) / 2 - (mobile ? vh * 0.05 : vh * 0.02);
    if (gl) {
      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);
    }
    if (!still.hidden) {
      Object.assign(still.style, {
        left: ox + 'px', top: oy + 'px', width: L.cols * cell + 'px', height: L.rows * cell + 'px',
      });
    }
  }

  function hit(x, y) {
    const c = Math.floor((x - ox) / cell);
    const r = Math.floor((y - oy) / cell);
    if (c < 0 || r < 0 || c >= L.cols || r >= L.rows) return -1;
    return grid[r * L.cols + c];
  }

  // ---------- 时间表：第 i 张在 t0[i] 秒开始贴 ----------
  let t0 = null, adur = null, endTime = 0;
  function schedule() {
    t0 = new Float32Array(N);
    adur = new Float32Array(N);
    const p = Math.max(1, P.ease);
    for (let i = 0; i < N; i++) {
      const f = N > 1 ? i / (N - 1) : 0;
      t0[i] = P.delay + P.dur * Math.pow(f, 1 / p);
      // 开头几张贴得慢一些，越往后越干脆
      adur[i] = 1.25 - 0.75 * Math.sqrt(f);
    }
    endTime = P.delay + P.dur + 1.3;
  }

  // ---------- WebGL ----------
  let gl = null, prog, U = {}, vaoMain, vaoNear, bufMain, bufNear, inst, nearMax = 0;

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
out vec2 vLocal;
flat out vec2 vHalf;
flat out float vAlpha;
flat out float vShadow;
flat out float vBlur;
flat out float vBorder;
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
  float back = 1. + 2.2 * kb * kb * kb + 1.2 * kb * kb;   // 轻微回弹
  float scale = mix(1.42, 1., back);
  float alpha = smoothstep(0., 0.28, k);
  float rot = aB.z + (1. - e) * (aB.w - 0.5) * 0.55;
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

  float h = uCell * 0.53 * scale;
  float blur = uCell * (0.09 + 0.22 * lift) + 0.5;
  vec2 off = vec2(0.22, 0.55) * uCell * (0.12 + 0.38 * lift);
  float ext = shadow ? h + blur * 2. : h + 1.5 / uDpr;
  vec2 local = corner * ext;
  float cs = cos(rot), sn = sin(rot);
  vec2 p = center + vec2(cs * local.x - sn * local.y, sn * local.x + cs * local.y) + (shadow ? off : vec2(0.));
  gl_Position = vec4(p.x / uView.x * 2. - 1., 1. - p.y / uView.y * 2., 0., 1.);

  vLocal = local;
  vHalf = vec2(h);
  vAlpha = alpha;
  vShadow = shadow ? 1. : 0.;
  vBlur = blur;
  vBorder = h * 0.075;
  float t = aA.z;
  float layer = floor(t / uPerAtlas);
  float slot = t - layer * uPerAtlas;
  vLayer = layer;
  vCR = vec2(mod(slot, uPerRow), floor(slot / uPerRow));
}`;

  const FS = `#version 300 es
precision highp float;
precision highp sampler2DArray;
uniform sampler2DArray uTex;
uniform float uPerRow;
uniform float uInset;
uniform float uDpr;
uniform float uShadowA;
in vec2 vLocal;
flat in vec2 vHalf;
flat in float vAlpha;
flat in float vShadow;
flat in float vBlur;
flat in float vBorder;
flat in float vLayer;
flat in vec2 vCR;
out vec4 o;
float sdBox(vec2 p, vec2 b) { vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
void main() {
  float d = sdBox(vLocal, vHalf);
  if (vShadow > 0.5) {
    float a = (1. - smoothstep(-vBlur, vBlur, d)) * uShadowA * vAlpha;
    o = vec4(vec3(0.22, 0.15, 0.08) * a, a);
    return;
  }
  float px = 1. / uDpr;
  float cov = clamp(0.5 - d / px, 0., 1.);
  if (cov <= 0.) discard;
  vec2 inner = vHalf - vBorder;
  vec2 uv01 = clamp(vLocal / inner * 0.5 + 0.5, 0., 1.);
  vec2 uv = (vCR + uInset + uv01 * (1. - 2. * uInset)) / uPerRow;
  vec3 col = texture(uTex, vec3(uv, vLayer)).rgb;
  float inPhoto = clamp(0.5 - sdBox(vLocal, inner) / px, 0., 1.);
  col = mix(vec3(0.996, 0.992, 0.982), col, inPhoto);
  float a = cov * vAlpha;
  o = vec4(col * a, a);
}`;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  function initGL() {
    gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    for (const n of ['uView', 'uOrigin', 'uCell', 'uTime', 'uMouse', 'uLens', 'uNear', 'uPerRow', 'uPerAtlas', 'uDpr', 'uTex', 'uInset', 'uShadowA']) {
      U[n] = gl.getUniformLocation(prog, n);
    }
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); toStill(); });
    return true;
  }

  function makeVao(buf) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
    gl.vertexAttribDivisor(0, 1);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
    gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);
    return vao;
  }

  function buildInstances() {
    inst = new Float32Array(N * 8);
    const rnd = mulberry32(66);
    const maxRot = (P.rot * Math.PI) / 180;
    for (let i = 0; i < N; i++) {
      const o = i * 8;
      inst[o] = cells[i * 3];
      inst[o + 1] = cells[i * 3 + 1];
      inst[o + 2] = cells[i * 3 + 2];
      inst[o + 4] = t0[i];
      inst[o + 5] = adur[i];
      inst[o + 6] = (rnd() * 2 - 1) * maxRot;
      inst[o + 7] = rnd();
    }
    if (!bufMain) {
      bufMain = gl.createBuffer();
      vaoMain = makeVao(bufMain);
      const R = Math.ceil(P.sigma * 3) + 1;
      nearMax = (2 * R + 3) * (2 * R + 3);
      bufNear = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, bufNear);
      gl.bufferData(gl.ARRAY_BUFFER, nearMax * 32, gl.DYNAMIC_DRAW);
      vaoNear = makeVao(bufNear);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, bufMain);
    gl.bufferData(gl.ARRAY_BUFFER, inst, gl.STATIC_DRAW);
  }

  async function loadAtlases(count) {
    const bitmaps = [];
    let done = 0;
    await Promise.all(D.atlases.slice(0, count).map(async (name, i) => {
      const res = await fetch(name);
      const blob = await res.blob();
      let bmp;
      try {
        bmp = await createImageBitmap(blob, { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      } catch (e) {
        bmp = await new Promise((ok, bad) => { const im = new Image(); im.onload = () => ok(im); im.onerror = bad; im.src = URL.createObjectURL(blob); });
      }
      bitmaps[i] = bmp;
      done++;
      loadingEl.firstChild.textContent = `正在铺纸 ${done}/${count}`;
    }));
    const S = D.atlasSize;
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(S) + 1, gl.RGBA8, S, S, count);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    bitmaps.forEach((b, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, S, S, 1, gl.RGBA, gl.UNSIGNED_BYTE, b));
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    bitmaps.forEach((b) => b.close && b.close());
  }

  // ---------- 放大镜 ----------
  const mouse = { x: -1e4, y: -1e4, tx: -1e4, ty: -1e4, s: 0, ts: 0 };
  let nearRect = null, nearCount = 0;
  const nearData = [];

  function updateNear() {
    nearRect = null;
    nearCount = 0;
    if (mouse.s < 0.002) return;
    const R = Math.ceil(P.sigma * 3) + 1;
    const mc = Math.floor((mouse.x - ox) / cell);
    const mr = Math.floor((mouse.y - oy) / cell);
    const c0 = Math.max(0, mc - R), c1 = Math.min(L.cols - 1, mc + R);
    const r0 = Math.max(0, mr - R), r1 = Math.min(L.rows - 1, mr + R);
    if (c0 > c1 || r0 > r1) return;
    nearRect = [c0, r0, c1, r1];
    nearData.length = 0;
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const k = grid[r * L.cols + c];
        if (k < 0) continue;
        const dx = ox + (c + 0.5) * cell - mouse.x;
        const dy = oy + (r + 0.5) * cell - mouse.y;
        nearData.push([dx * dx + dy * dy, k]);
      }
    }
    nearData.sort((a, b) => b[0] - a[0]);
    nearCount = Math.min(nearData.length, nearMax);
    const arr = new Float32Array(nearCount * 8);
    for (let i = 0; i < nearCount; i++) arr.set(inst.subarray(nearData[i][1] * 8, nearData[i][1] * 8 + 8), i * 8);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufNear);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, arr);
  }

  // ---------- 渲染循环 ----------
  let clock0 = 0, hiddenAt = 0, raf = 0, started = false, finished = false;
  const now = () => (performance.now() - clock0) / 1000;

  function draw(t) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(prog);
    gl.uniform2f(U.uView, vw, vh);
    gl.uniform2f(U.uOrigin, ox, oy);
    gl.uniform1f(U.uCell, cell);
    gl.uniform1f(U.uTime, t);
    gl.uniform3f(U.uMouse, mouse.x, mouse.y, mouse.s);
    gl.uniform3f(U.uLens, P.sigma, P.mag, P.push);
    gl.uniform1f(U.uPerRow, D.perRow);
    gl.uniform1f(U.uPerAtlas, D.perAtlas);
    gl.uniform1f(U.uDpr, dpr);
    gl.uniform1i(U.uTex, 0);
    gl.uniform1f(U.uInset, 3 / D.tile);
    gl.uniform1f(U.uShadowA, P.shadow);
    updateNear();
    if (nearRect) gl.uniform4f(U.uNear, nearRect[0], nearRect[1], nearRect[2], nearRect[3]);
    else gl.uniform4f(U.uNear, -1, -1, -1, -1);
    gl.bindVertexArray(vaoMain);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 12, N);
    if (nearCount) {
      gl.uniform4f(U.uNear, -1, -1, -1, -1);
      gl.bindVertexArray(vaoNear);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 12, nearCount);
    }
    gl.bindVertexArray(null);
  }

  let fpsN = 0, fpsT = 0;
  function frame(ts) {
    raf = 0;
    const t = now();
    mouse.x += (mouse.tx - mouse.x) * 0.32;
    mouse.y += (mouse.ty - mouse.y) * 0.32;
    mouse.s += (mouse.ts - mouse.s) * 0.14;
    if (mouse.ts === 0 && mouse.s < 0.002) mouse.s = 0;
    draw(t);
    if (showFps) {
      fpsN++;
      if (ts - fpsT > 500) { $('#fps').textContent = `${Math.round((fpsN * 1000) / (ts - fpsT))} fps · ${N} 块`; fpsN = 0; fpsT = ts; }
    }
    if (!finished && t >= endTime) onFinished();
    const moving = Math.abs(mouse.tx - mouse.x) + Math.abs(mouse.ty - mouse.y) > 0.3 || Math.abs(mouse.ts - mouse.s) > 0.002;
    if (t < endTime || moving || showFps) kick();
  }
  function kick() { if (!raf && gl && started) raf = requestAnimationFrame(frame); }

  function start() {
    clock0 = performance.now();
    started = true;
    finished = false;
    skipBtn.hidden = false;
    skipBtn.classList.remove('fade');
    hintEl.classList.remove('show');
    kick();
  }
  function skip() {
    clock0 = performance.now() - endTime * 1000;
    kick();
  }
  function onFinished() {
    finished = true;
    skipBtn.classList.add('fade');
    setTimeout(() => { if (finished) skipBtn.hidden = true; }, 600);
    hintEl.textContent = touch ? '点一张照片看看' : '把鼠标移到照片上看看';
    hintEl.hidden = false;
    requestAnimationFrame(() => hintEl.classList.add('show'));
    setTimeout(() => hintEl.classList.remove('show'), 7000);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = performance.now();
    else if (hiddenAt) { clock0 += performance.now() - hiddenAt; hiddenAt = 0; kick(); }
  });

  // ---------- 预览卡 ----------
  let curK = -1, shownK = -1, dwell = 0, lastX = 0, lastY = 0;
  const prefetched = new Set();

  function appeared(k) { return !gl || !started || now() >= t0[k] + 0.15; }
  function midUrl(tile) { return `mid/${tile}.webp`; }
  function prefetch(tile) {
    if (prefetched.has(tile)) return;
    prefetched.add(tile);
    const im = new Image();
    im.decoding = 'async';
    im.src = midUrl(tile);
  }
  function fmtDate(d) {
    const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(d || '');
    if (!m) return '日期不详';
    return m[1] + ' 年' + (m[2] ? ` ${+m[2]} 月` : '') + (m[3] ? ` ${+m[3]} 日` : '');
  }

  function showCard(k) {
    const tile = cells[k * 3 + 2];
    const it = D.items[tile];
    shownK = k;
    const maxW = Math.min(400, vw - 48);
    const s = Math.min(1, maxW / it.w, (vh * (touch ? 0.32 : 0.6)) / it.h);
    cardBox.style.width = Math.round(it.w * s) + 'px';
    cardBox.style.height = Math.round(it.h * s) + 'px';
    if (gl) {
      const layer = Math.floor(tile / D.perAtlas), slot = tile % D.perAtlas;
      const c = slot % D.perRow, r = Math.floor(slot / D.perRow);
      cardPh.style.backgroundImage = `url(${D.atlases[layer]})`;
      cardPh.style.backgroundSize = `${D.perRow * 100}% ${D.perRow * 100}%`;
      cardPh.style.backgroundPosition = `${(c / (D.perRow - 1)) * 100}% ${(r / (D.perRow - 1)) * 100}%`;
    }
    cardImg.classList.remove('loaded');
    cardImg.onload = () => { if (shownK === k) cardImg.classList.add('loaded'); };
    cardImg.src = midUrl(tile);
    if (cardImg.complete && cardImg.naturalWidth) cardImg.classList.add('loaded');
    card.querySelector('.card-date').textContent = fmtDate(it.d);
    card.querySelector('.card-title').textContent = it.t || '';
    const isPhoto = /\/gallery\//.test(it.u);
    card.querySelector('.card-hint').textContent = touch
      ? (isPhoto ? '再点一下，去画廊看这张' : '再点一下，去这一场的档案页')
      : (isPhoto ? '点击去画廊看这张' : '点击去这一场的档案页');
    clearTimeout(hideTimer);
    card.hidden = false;
    placeCard();
    requestAnimationFrame(() => card.classList.add('show'));
    // 预取上下左右和斜角的中图
    const c0 = cells[k * 3], r0 = cells[k * 3 + 1];
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const c = c0 + dc, r = r0 + dr;
        if ((dc || dr) && c >= 0 && r >= 0 && c < L.cols && r < L.rows) {
          const kk = grid[r * L.cols + c];
          if (kk >= 0) prefetch(cells[kk * 3 + 2]);
        }
      }
    }
  }
  let hideTimer = 0;
  function hideCard() {
    shownK = -1;
    card.classList.remove('show');
    clearTimeout(dwell);
    clearTimeout(hideTimer);
    // 等淡出结束再真正隐藏，免得透明的卡片在手机上挡住点击
    hideTimer = setTimeout(() => { if (shownK < 0) card.hidden = true; }, 200);
  }
  function placeCard() {
    if (touch) {
      // 点的是下半屏就把卡片放到顶上，别挡住刚点的那张
      const r = shownK >= 0 ? cells[shownK * 3 + 1] : 0;
      card.classList.toggle('top', oy + (r + 0.5) * cell > vh * 0.5);
      return;
    }
    const w = card.offsetWidth, h = card.offsetHeight;
    // 卡片放在放大镜鼓起范围之外，别挡住正在看的那片
    const gap = Math.max(28, cell * P.sigma * (2.2 + P.push * 0.6)) + 12;
    let x = lastX + gap;
    if (x + w > vw - 12) x = lastX - gap - w;
    let y = lastY - h * 0.35;
    y = Math.max(12, Math.min(vh - h - 12, y));
    card.style.transform = '';
    card.style.left = Math.max(12, x) + 'px';
    card.style.top = y + 'px';
  }

  function open(k) {
    const it = D.items[cells[k * 3 + 2]];
    if (touch) location.href = it.u;
    else window.open(it.u, '_blank', 'noopener');
  }

  function inMosaic(x, y, margin) {
    return x > ox - margin && y > oy - margin && x < ox + L.cols * cell + margin && y < oy + L.rows * cell + margin;
  }

  function bindPointer(target) {
    if (!touch) {
      target.addEventListener('pointermove', (e) => {
        if (e.target !== canvas && e.target !== still) {
          if (curK >= 0) { curK = -1; hideCard(); }
          mouse.ts = 0;
          kick();
          return;
        }
        lastX = e.clientX;
        lastY = e.clientY;
        mouse.tx = e.clientX;
        mouse.ty = e.clientY;
        const inside = inMosaic(e.clientX, e.clientY, cell * 2);
        if (inside && mouse.s < 0.01) { mouse.x = e.clientX; mouse.y = e.clientY; }
        mouse.ts = inside && gl ? 1 : 0;
        kick();
        let k = hit(e.clientX, e.clientY);
        if (k >= 0 && !appeared(k)) k = -1;
        canvas.classList.toggle('pointing', k >= 0);
        if (k !== curK) {
          curK = k;
          clearTimeout(dwell);
          if (k < 0) hideCard();
          else if (shownK >= 0) showCard(k);       // 已经在看卡片时，换格直接换内容
          else dwell = setTimeout(() => { if (curK === k) showCard(k); }, 100);
        } else if (shownK >= 0) placeCard();
      });
      target.addEventListener('pointerleave', () => { curK = -1; mouse.ts = 0; hideCard(); kick(); });
      target.addEventListener('click', (e) => { if (curK >= 0 && (e.target === canvas || e.target === still)) open(curK); });
    } else {
      target.addEventListener('click', (e) => {
        let k = hit(e.clientX, e.clientY);
        if (k >= 0 && !appeared(k)) k = -1;
        if (k < 0) { hideCard(); mouse.ts = 0; kick(); return; }
        if (k === shownK) { open(k); return; }
        const c = cells[k * 3], r = cells[k * 3 + 1];
        mouse.tx = ox + (c + 0.5) * cell;
        mouse.ty = oy + (r + 0.5) * cell;
        if (mouse.s < 0.01) { mouse.x = mouse.tx; mouse.y = mouse.ty; }
        mouse.ts = gl && !reduced ? 1 : 0;
        kick();
        showCard(k);
      });
    }
  }

  // ---------- 静态图 ----------
  function toStill() {
    gl = null;
    canvas.style.display = 'none';
    skipBtn.hidden = true;
    still.hidden = false;
    still.alt = '由这些年直播封面和照片拼成的「女流66」';
    still.onload = () => loadingEl.classList.add('done');
    still.src = mobile ? 'static-mobile.webp' : 'static-desktop.webp';
    fit();
  }

  // ---------- 参数面板 ----------
  function bindPanel() {
    const panel = $('#panel');
    const pairs = [['dur', 0], ['ease', 1], ['mag', 1]];
    const sync = () => pairs.forEach(([k, dp]) => {
      $('#i-' + k).value = P[k];
      $('#o-' + k).textContent = Number(P[k]).toFixed(dp);
    });
    sync();
    $('#gear').addEventListener('click', () => { panel.hidden = !panel.hidden; });
    $('#close').addEventListener('click', () => { panel.hidden = true; });
    pairs.forEach(([k, dp]) => $('#i-' + k).addEventListener('input', (e) => {
      P[k] = parseFloat(e.target.value);
      $('#o-' + k).textContent = P[k].toFixed(dp);
      qs.set(k, String(P[k]));
      history.replaceState(null, '', '?' + qs.toString());
      kick();
    }));
    $('#replay').addEventListener('click', () => {
      if (!gl) return;
      schedule();
      buildInstances();
      panel.hidden = true;
      start();
    });
  }

  // ---------- 启动 ----------
  function mulberry32(a) {
    return () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  async function main() {
    if (showFps) $('#fps').hidden = false;
    D = await (await fetch('data.json')).json();
    L = D.layouts[mobile ? 'mobile' : 'desktop'];
    cells = L.cells;
    N = cells.length / 3;
    grid = new Int32Array(L.cols * L.rows).fill(-1);
    for (let k = 0; k < N; k++) grid[cells[k * 3 + 1] * L.cols + cells[k * 3]] = k;
    schedule();
    bindPanel();
    bindPointer(touch ? canvas : window);
    if (touch) card.addEventListener('click', () => { if (shownK >= 0) open(shownK); });
    window.addEventListener('resize', () => { fit(); kick(); });
    skipBtn.addEventListener('click', skip);

    let ok = false;
    if (!reduced) {
      try { ok = initGL(); } catch (e) { console.error(e); ok = false; }
    }
    if (!ok) {
      if (touch) bindPointer(still);
      toStill();
      return;
    }
    fit();
    const tiles = mobile ? D.mobileTiles : D.items.length;
    await loadAtlases(Math.ceil(tiles / D.perAtlas));
    buildInstances();
    loadingEl.classList.add('done');
    start();
  }

  // 调试：?fps=1 时暴露一个基准测试，每帧 readPixels 强制等 GPU 画完，测每帧真实耗时
  if (showFps) {
    window.__mosaicLens = (fx, fy) => {
      mouse.x = mouse.tx = ox + L.cols * cell * fx;
      mouse.y = mouse.ty = oy + L.rows * cell * fy;
      mouse.s = mouse.ts = 1;
      draw(now());
      return [mouse.x, mouse.y];
    };
    window.__mosaicBench = (frames = 120, withLens = true) => {
      if (!gl) return 'no webgl';
      const t = endTime + 1;
      const saved = { ...mouse };
      if (withLens) { mouse.x = mouse.tx = ox + L.cols * cell * 0.3; mouse.y = mouse.ty = oy + L.rows * cell * 0.5; mouse.s = mouse.ts = 1; }
      gl.finish();
      const a = performance.now();
      const px = new Uint8Array(4);
      for (let i = 0; i < frames; i++) { mouse.x += 0.7; draw(t); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
      const ms = (performance.now() - a) / frames;
      Object.assign(mouse, saved);
      return { msPerFrame: +ms.toFixed(3), tiles: N, near: nearCount, canvas: [canvas.width, canvas.height] };
    };
  }

  main().catch((e) => {
    console.error(e);
    loadingEl.textContent = '加载失败，刷新试试';
  });
})();
