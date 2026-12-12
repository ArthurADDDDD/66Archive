# 「第二主播」可迁移性实测报告

基于 chore/archive-completeness-portability（HEAD 1f6fb107）的独立副本（已删除），虚构主播「测试主播甲」，房间号 000000，域名 https://example.test，配色 #8A2BE2 / #32CD32 / #FF1493，底色 #101A12。

## 1. 结论

- **构建成功**：`npm run validate`、`npm run test:site-config`、`npm run test:site-texts` 通过，`CONTENT_BAKE_ORIGIN=off npm run build` 退出码 0，生成 29 个页面（out/ 共 135 个文件）。
- 站名、域名（sitemap、robots、og:image、feed）、主题色、manifest、头像与图标、编年史分段名称，都按配置换成了新值，out/ 里没有 `nvliu.wiki`。
- 做了两轮构建。
  - 第一轮只换配置、`data/`、`public/`，内容包文件原样不动：能构建。
  - 第二轮再精简内容包：能构建。
- 代码本身没有因为数据换掉而崩，但读者文案、颜色和一批常量没有被配置覆盖，残留不少（见第 3 节）。结论：现状是「能构建、换名字」，还不是「换配置就是新站」。

## 2. 为能构建所做的每处修改（只在副本里）

配置
1. `src/config/site.ts`：站名 `测试主播甲档案馆`、主播名 `测试主播甲`、简称 `甲`、别名 `['甲','测试主播甲','testa']`、观众称呼 `粉丝甲`、房间号 `000000`、域名 `https://example.test`、manifest 描述、底色 `#101A12`、三张头像 alt、`eras[1].label` 改 `斗鱼000000`、三种时期色。

数据与素材
2. `data/`：删除 `_demo`、`assets`、`catalogs`、`reports`（含 gallery-photos.yaml）、`entries/*`、`game-timelines.yaml`；重写 accounts（3 个）、games（2 个）、series（1 个）、tags（2 个）、references（`[]`）、share-cards（仅 home）；新增 `entries/test.yaml`（3 条虚构条目：优酷视频 2012、斗鱼直播 2018、抖音直播 2025）。
3. `public/`：删除 gallery、images/covers、highlights、home、nvliu-avatar.jpeg、音频 6 个文件、域名验证 txt；用 sharp 生成纯色占位头像三张和 og 图（1200x630）；再跑 `generate-site-icons.mjs` 回写 manifest、sw.js 并生成图标。
4. 因为 `gallery:optimize`、`covers:optimize` 在目录不存在时直接抛 ENOENT，手动 `mkdir -p public/gallery/photos public/images/covers`（用空目录绕过，这是脚本缺陷）。

内容包（第二轮）
5. `src/lib/narrative.ts`：`ACT_META`、`HOMEPAGE_ACTS`、`STORY_ACTS` 缩成每幕 1 个节点（引用虚构条目）；`HIGHLIGHTS=[]`、`CURATED_GAMES={}`、`GAME_HERO_STORIES={}`。
6. `gap-notes.ts` 的 `GAP_NOTES=[]`；`gallery-feature-video.ts` 改成虚构视频；`gallery-feature-video-credits.ts` 改成各段空数组；`site-updates.ts`、`curated-update-history.ts` 四个数组各缩成 1 条虚构更新（日期必须互不相同，否则 `test:site-texts` 报 id 重复，我第一次就踩了）。
7. `src/app/page.tsx`：`ERA_PICKS` 换成新节点 id，`ERA_YEARS` 改年份。
8. `src/lib/site-copy.ts`：**只做了机械替换**（女流档案馆、女流66、女流、水友、156277），没有整份重写，所以里面的长篇联系页文案、梗和栏目名仍是女流站的（属于 B）。
9. `bgm.ts` 的 BGM_TRACKS 没改：音频文件已删，成品里指向 404 的曲目路径。

构建环境（不属于仓库改动）
10. 本机 Next 拉 Google Fonts 要走代理，Node 默认不认 `HTTP_PROXY`，加 `NODE_USE_ENV_PROXY=1` 才通过。不加会报 `next/font` 的 `Cannot read properties of null (reading '1')`。

## 3. 残留清单

### A. 代码硬编码（指南漏了或配置没覆盖）

| 位置 | 内容 | 说明 |
|---|---|---|
| `src/config/site.ts` 的 `streamerName`、`streamerShortName`、`fanName`、`douyuRoomId` | 声明了但 src 里没有任何地方 import | 改了没有任何效果。下面几条代码里的称呼，都是它们该覆盖却没覆盖的 |
| `src/lib/entry-description.ts:21,47` | `女流66 ${when} 的…`、`女流66 玩《…》` | 每个条目页、游戏页的 meta、og、twitter 描述（成品里 6 个页面 x 6 处） |
| `src/lib/page-metadata.ts:42` | `SITE_DESCRIPTION` 写死「关于女流66的非官方数字档案馆…」 | 首页和 404 的 meta description 仍是女流站，即使 share-cards.yaml 的 home 改了也没生效 |
| `src/components/LiveAlertDialog.tsx:97` | 「留下邮箱，女流在抖音开播时…」 | 读者可见 |
| `src/lib/highlight-extras.ts` | 「我就是不喜欢那个女流！」、「斗鱼干爹」等 4 条高光和外链 | 指南没列这个文件；首页「斗鱼干爹」「佩奇」「心灵砒霜」分类按钮就出自此和 `MEME_CATEGORIES` |
| `src/lib/narrative.ts` 的 `MEME_CATEGORIES` | 四个分类（心灵砒霜、佩奇…）及其 id 写进类型 | 首页分类标签来自这里；类型联合含 `xinling-pishuang` |
| `src/lib/series.ts` 的 `isXinlingPishuangEntry`，以及 `narrative.ts` 的 `activitySeries` | 业务逻辑绑死「心灵砒霜」系列 id | 涉及 series、stats、relations、tombstones 等约 30 个文件里的「心灵砒霜 / 大周 / 壮壮 / 斗鱼」字样 |
| `src/lib/game-footage-evidence.ts:135` | 「优酷《【武则天MC】女流斗鱼直播录像精剪01》」 | 女流专属证据，指南没列（打进 3887.js） |
| `src/lib/live-content.ts:827` | `door-156277` 与「2015 年初，她开始在斗鱼直播」的兼容判断 | 稳定 id 逻辑，换站是死代码 |
| `src/components/GalleryBoard.tsx:127,623` | 「女流之背」「画6大赛…水友投稿」 | 画廊分类说明写在组件里 |
| `src/lib/relations.ts:91` | 「水友保存的照片」 | 游戏页读者可见 |
| `src/app/stats/page.tsx:226,234` 与 `PopularContent.tsx` | 「水友们最爱点开哪些记录？」 | 经 SiteText 可覆盖，但基线 fallback 写死「水友」 |
| `src/lib/archive-search.ts` | 注释举例；别名来自配置，这部分正常 | 仅注释 |
| 颜色：`#E0A244` 24 处 / 18 文件、`#5BC8E8` 33 处 / 20 文件、`#FF6B75` 9 处 / 7 文件、`#12141C` 8 处 / 7 文件 | 散在 series、stats、page、contact、LiveSection、HomeHero、SubmissionForm、`e/[id]` 等；`globals.css` 的 `--era-video`、`--era-live`、滚动条底色 | `eraColors` 只被 tailwind 用；成品里旧色值仍分布在 26 / 18 / 12 / 20 个文件里 |
| `tailwind.config.ts` | `base #12141C`、`surface`、`raised`、`line`、`ink`、`muted`、`faint`、`today #E5568A` | 整套底色调色板不在配置里，指南只说「时期色」 |
| `public/sw.js:33,57`、`src/lib/live-push.ts:54` | `nvliu-alert`、IndexedDB `nvliu-live-alerts` | 指南说新站可起新名字，但没说 sw.js 里的这两处要同步改 |
| 本地存储键 | `chronicle-66-avatar-index`、`chronicle-66-bgm-*`、`chronicle-66-analytics-off`、`66archive:live-status-hint:v1`、`66archive:live-session-hint:v1`、`nvliu:site-updates:seen:v1` | 指南只提到前三类；后四个键没提 |
| `src/app/contact/page.tsx:96` | 仓库链接 `github.com/ArthurADDDDD/66archive` | 读者可见 |
| `src/components/LiveStatusIndicator.tsx:57`、`public/sw.js:10` | 开播探测写死 `live.douyin.com` | 换主播的平台不是抖音就不对 |
| `package.json` name、`workers/img-proxy/wrangler.toml`、`.github/workflows/release-web.yml`、`README.md`、`scripts/release/*` | `chronicle-66`、`66archive-web`、nvliu.wiki 等 | 工程与发布层面 |
| `scripts/icons/generate-site-icons.mjs` | 头像路径写死 `public/images/avatars/v1_2015.jpg` | 指南说「路径写在配置里」，实际脚本没读配置 |
| `scripts/test-site-config.ts` | `FORBIDDEN` 写死「女流档案馆」「https://nvliu.wiki」 | 换了配置后这个守护测试检查的仍是旧站名，等于失效：通过并不代表没残留 |

### B. 数据或内容包（按指南本就该换）

我没有整份重写的部分，原样残留：
- `site-copy.ts`：联系页长文案（「属于66和i6们的回忆」「感恩66劝学」「砒霜」等）、「GitHub · 66archive」、栏目名、梗百科。
- `narrative.ts` 的标题说明；`gallery-feature-video.ts` 的 `STAGES` 标签「STAGE 2 · 大周的那些年」「BONUS · 水友的心意」（成品 gallery 页可见）。
- `game-footage-*`、`tombstones.ts` 等未列入指南的内容性文件（也许应补进指南）。
- 数据里的 `references.yaml` 等考据资料（已清空，不构成残留）。

### C. 无害
- 平台名「斗鱼、抖音、优酷、哔哩哔哩」作为 `PLATFORMS` 枚举与平台图标颜色，以及 `platforms.ts` 的跳转与 referer。
- 通用词「她」「她的游戏库」等第三人称（性别写死为女性，可视为文案假设）。
- core-js、`66` 作为十六进制或数字片段的偶然命中（chunk 哈希、`framework.js` 等）。
- 虚构条目里的「斗鱼」「抖音」字样。

## 4. 对指南与代码的建议（只是建议）

1. 让配置名副其实：`streamerName`、`streamerShortName`、`fanName`、`douyuRoomId` 目前零引用。至少让 `entry-description.ts`、`page-metadata.ts`、`LiveAlertDialog`、`relations.ts`、统计页、`GalleryBoard` 读它们，否则不如从配置里删掉。
2. 把调色板整体收进配置：现在 `eraColors` 只管 tailwind，而旧色值在 ~20 个文件里还写着十六进制。可以统一成 tailwind 类（`text-video`、`text-live`）或 CSS 变量，`globals.css` 的 `--era-*` 也从配置生成。同时把 `base/surface/raised/line/ink/muted/faint/today` 也放进去。
3. `generate-site-icons.mjs` 读配置里的 `avatars[0].src`，或在指南里说明它写死 `v1_2015.jpg`。
4. 指南第 3 节「内容包文件」补全：`highlight-extras.ts`、`game-footage-evidence.ts`、`game-footage-copy.ts`、`relations.ts`、`tombstones.ts`，以及 `narrative.ts` 里的 `MEME_CATEGORIES`；注明「心灵砒霜」系列逻辑（`series.ts`）与首页梗分类是代码里的女流专属特例，换站要么删要么泛化。
5. 指南第 5 节补全所有本地存储键与 `sw.js` 的 `nvliu-alert`、`nvliu-live-alerts`；并说明 `sw.js` 里的 `live.douyin.com` 需按目标平台改。
6. 脚本容错：`gallery-images-optimize.ts`、`entry-covers-optimize.ts` 对不存在的目录应当当作空处理，别抛 ENOENT。
7. `test-site-config.ts` 的 `FORBIDDEN` 改成从 `SITE_CONFIG` 动态取「原站名」不可行，建议改为「读取一份 `forbidden.json` 或环境变量」，或者另加一个「新站残留扫描」脚本，把 `streamerName`、`siteHost` 以外的旧站标识也扫一遍（本报告用的就是这套 grep 思路）。
8. 给一份「第二主播最小数据集」样例（本次手写的 3 条条目 + 账号 / 游戏 / 系列 / 标签）作为 `docs/` 或 `data/_demo/` 的模板；指南也要提醒：`tags.yaml` 中与系列同名的标签必须填 `binds_series`，`share-cards.yaml` 只放 home 就行，缺文件不报错。
9. 更新记录类四个数组日期不能重复（会让 `test:site-texts` 报 id 重复）；指南第 3 节可顺带提醒。
10. 构建环境：文档里写明 Google Fonts 在受限网络下会让 `next build` 以难懂的报错失败（`next/font` 的 `reading '1'`），可用 `NODE_USE_ENV_PROXY=1`，或把字体改成本地托管，去掉构建期外网依赖。
11. 音乐：`BGM_TRACKS` 在没有音频时仍会指向 404 路径；允许空清单并让播放控件自动隐藏。

## 5. 没有验证的部分
- 没跑 `npm run lint` 和其余 test:*（只跑了要求的三项）。
- 没做浏览器实测，只看了构建产物与源码。
- 没改后台内容服务相关逻辑，`CONTENT_BAKE_ORIGIN=off` 下没有测内容覆盖层。
