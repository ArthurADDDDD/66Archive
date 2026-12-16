# 照片马赛克

历年直播封面和画廊照片切成小方块，按档案时间先后一块块出现，排成站名字形。
站内是画廊的「拼图」模块（全直播合集的交互版，和三个版本平级，入口是标签行最右端会转的小方块图标，地址 `/gallery/?view=mosaic`），另有演示页 `/mosaic/`；`web/` 下的是旧独立版，保留不删。

## 站内：画廊拼图与 /mosaic/

素材在构建期由 `scripts/mosaic-build.ts` 生成（`npm run build` 里自动跑一次，也可以单独 `npm run mosaic:build`），
随新收录的条目和画廊照片自动更新，不再需要下面的 Python 脚本：

```bash
npm run mosaic:build                  # 缺的远程封面会联网补下
MOSAIC_FETCH=0 npm run mosaic:build   # 不联网，只用缓存与仓库里的本地图
```

- 远程封面缩小后缓存在仓库根的 `.cache/mosaic-tiles/`；本地第一次构建会先复用旧版 Python 脚本留下的 `demos/mosaic/.cache/covers/`（存在时）。
- 输出到 `public/mosaic/`（不进 git）：`atlas-<hash>-<n>.webp` 图集与 `data.json`（含每块的站内链接 `u`、预览图 `p`、宽高比 `r`，以及 `nights`）。
  不再生成中图和静态图：预览卡直接用站内已有的封面派生图与图片代理。
- 素材少于 200 张时不生成，拼图模块显示「暂时没有加载成功」，并给回全直播合集的链接。
- 字形（`scripts/mosaic/glyph-masks.json`）要本机的 Noto Sans JP 字体，CI 上没有，所以预先算好随仓库提交；
  改字形时在本机跑 `python3 scripts/mosaic/glyph-masks.py`（`--check` 只核对现有档位能否逐位复现）。
  两套版式：`desktop` 一行「女流66」、`mobile` 手机一个大大的「6」（站长 12-16 定）。
  桌面按图片数挑档；手机按格子大小挑（375 宽手机去掉两侧安全边距后每格约 6px）。

页面代码在 `src/components/mosaic/`：`engine.ts` 是 WebGL2 引擎，`MosaicView.tsx` 挂舞台和预览卡，
`GalleryMosaic.tsx` 是画廊里的拼图模块（由 `GalleryBoard` 按需加载；每次切进来从头拼，拼完停住随便看，
没有倒计时、跳过、自动关闭；手机按住拖动，放大镜跟着手指走），`MosaicEntryIcon.tsx` 是标签行上的入口图标
（读者没打开过时会转、会闪，打开过就静止，记录见 `opened.ts`），
`MosaicStage.tsx` 是 `/mosaic/` 页（不进导航、站点地图，meta 为 noindex）。
点击照片在本站跳到 `/e/<id>/`（直播、视频）或 `/gallery/?photo=<id>`（画廊；在画廊里直接开灯箱）。

## 旧独立版

```bash
python3 demos/mosaic/tools/build.py        # 输出到 dist/，连同 web/ 下的页面
python3 demos/mosaic/tools/serve.py 5866   # 只服务 dist/，只监听 127.0.0.1
```

## 生成物（旧独立版 build.py）

| 文件 | 说明 |
| --- | --- |
| `atlas-N.webp` | 2048×2048 图集，每张 1024 块 64px 方块；手机版用到的那一半排在前两张 |
| `mid/<序号>.webp` | 悬停预览中图，长边 400 |
| `data.json` | 每块的图片 id、日期、标题、类型（k），以及桌面（一行「女流66」）和手机（「6」）两套字形格子（含每格日期 days），格子已按贴的先后排好；旧独立版另有链接 u |
| `static-*.webp` | 系统开了减弱动态、或浏览器不支持 WebGL2 时直接显示的成品图 |

## 页面参数（只对 /mosaic/ 页）

地址栏加参数即可调整，加 `tune=1` 会出现右下角的调参面板：

| 参数 | 默认 | 含义 |
| --- | --- | --- |
| `dur` | 14 | 贴满用的秒数 |
| `ease` | 0.6 | 节奏曲线指数 p，越小开头越慢 |
| `mix` | 0.5 | 出现时刻里「按日期」与「按序号」各占几成 |
| `delay` | 0.5 | 开始前的停顿秒数 |
| `mag` | 3 | 放大镜倍数 |
| `sigma` | 2.2 | 放大镜半径（格）。格子很小时（手机）放大镜另有按 CSS 像素算的下限：半径至少 14px、中心那张放大后至少 30px |
| `push` | 1.6 | 周围方块被推开的程度 |
| `rot` | 0 | 每张最终随机倾斜的最大角度 |
| `shadow` | 0.45 | 落影浓度（只在入场时明显） |
| `layout` | 自动 | `desktop` / `mobile` 强制版式（自动：视口宽 < 768，或触屏且短边 < 820 用手机版） |
| `still` | — | `1` 不播入场、直接看成品（系统开了减弱动态时同样） |
| `fps` | — | `1` 显示帧率，并在 window 上挂 `__mosaicLens` / `__mosaicBench` |
| `tune` | — | `1` 显示调参面板 |

## 出现节奏

`data.json` 里每套字形有 `days`（与 cells 同序、非递减，单位是 2010-01-01 起的天数）。第 i 格（共 N 格）的出现时刻：

```
u_i = (days_i - days_0) / (days_last - days_0)
k_i = mix * u_i^p + (1 - mix) * (i / (N - 1))^p      # 默认 p=0.6, mix=0.5
Δ_i = k_i - k_(i-1)，截断到 ≤ 8/N，累加后归一到 [0, 1]
t0_i = delay + dur * k_i                             # 默认 dur=14 秒
```

单块动画时长按 k_i 从约 0.9 秒（早期）渐变到约 0.45 秒（后期）。早期档案少、出现得慢，越接近现在越快。

## 渲染做法

WebGL2，一次 `drawArraysInstanced` 画全部方块：每块 12 个顶点，先画阴影、再画照片。
实例顺序就是贴的顺序，后贴的自然压在先贴的上面。贴上去的缩放、淡入、回弹和落定角度，
以及放大镜的鼓起和推开，都在着色器里按时间和鼠标位置计算，JS 每帧只更新几个 uniform。
放大镜覆盖的那一小片格子在主批次里隐藏，按离鼠标由远到近另画一批，中心那张始终在最上层。
悬停按坐标直接算格子，停留 100ms 才出预览卡，同时预取周围 8 块的预览图。
