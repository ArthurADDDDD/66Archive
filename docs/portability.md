# 给别的主播建站：可迁移说明

本站的代码是通用的，主播专属的东西集中在三类位置：**站点配置**、**数据**、**内容包文件**。
fork 之后换掉这三类，再换掉 `public/` 里的素材，就能为另一位主播建站。

## 1. 站点配置

`src/config/site.ts`。每个字段都是独立的具名常量，含义见文件里的注释：
站名、主播名与简称（`streamerName` / `streamerShortName`）、搜索别名、观众称呼（`fanName`）、主直播间房号（`douyuRoomId`）、
直播间平台域名（`roomHost`）、兜底域名与域名主机、manifest 描述、头像三张、默认分享图、主题色、
**底色与文字色板 `palette`**（base / surface / raised / line / ink / muted / faint / today）、时期色 `eraColors`、编年史分段。

业务代码按需 import 具名常量；`SITE_CONFIG` 汇总对象只给测试和文档用。以下读者可见文字已经从配置拼出，改配置即生效：
条目页与游戏页的 meta 描述（`entry-description.ts`）、首页默认描述（`page-metadata.ts`）、开播提醒弹窗、
画廊分类说明、游戏页「水友保存的照片」、统计页「水友们最爱点开哪些记录？」基线、编年史斗鱼时代的名称。

`tailwind.config.ts` 从 `palette` 与 `eraColors` 读色；组件里需要色值的地方（图表、徽标、分段色）直接 import
`eraColors.video / live / douyin` 与 `palette.base / today`。`palette.base` 与 `themeColor` 是同一个颜色。

`scripts/icons/generate-site-icons.mjs`（dev 与 build 之前运行的纯 Node 脚本，不能 import `.ts`）会按行读取其中的
`siteName`、`manifestDescription`、`themeColor`、`roomHost` 四个单行字符串，以及 `avatars` 第一项的 `src`
（站点图标、apple-touch-icon、favicon 都用它），回写 `public/manifest.json` 与 `public/sw.js`（通知兜底标题、直播间域名白名单），
所以这四行要保持单行字符串写法，`avatars` 的每一项也要保持一行一个 `{ src: '...', alt: '...' }`。

改配置后：`npm run test:site-config` 会检查 manifest、sw.js 与配置一致；源码里没有残留写死的站名、域名、主播名、
房号、平台域名（禁用值都从配置推导，不会停留在旧站名上）；配置里的色值没有以字面量散落在代码里。
色值检查放行的写法：注释、`src/app/globals.css`、Tailwind 任意值类名（`text-[#12141C]` 这类必须是静态字符串，Tailwind 扫不到拼出来的类名）。

站点地址以构建时的环境变量 `SITE_ORIGIN` 为准，配置里的 `fallbackOrigin` 只是谁都没配时的兜底。

**线上文案以内容服务为准。** 站名（`site.title`）和 `SITE_COPY` 里的文字在部署时会被内容服务的当前值覆盖
（见 `AGENTS.md`「前台文案的两层来源」）。这份配置和内容包文件里的值是基线：内容服务不可用时显示它们，
新站第一次导入时用它们初始化。已经在内容服务里存在的条目，改基线不会生效，要到内容服务里改。

## 2. 数据

整个 `data/` 目录替换成新主播的内容（条目、系列、游戏、账号、分享卡、考据资料等）。条目 id、系列 id 等由新站自行定义，
需通过 `npm run validate`。`public/data/popular-index.json` 是构建期派生文件，由 `npm run index:popular` 重新生成。

平台枚举（`src/lib/schema.ts` 的 `PLATFORMS`）保持固定集合，新站按需选用其中的平台，不要求全部用到。

## 3. 内容包文件（整份替换，不要模板化）

这些文件里是主播专属的长篇文案和编排，应整份重写：

- `src/lib/narrative.ts`：首页幕次、故事节点、游戏与系列的叙事文字
- `src/lib/site-copy.ts`：`SITE_COPY` 的基线文案与 `texts` 页面文字
- `src/lib/gap-notes.ts`：缺档说明
- `src/lib/gallery-feature-video.ts`、`src/lib/gallery-feature-video-credits.ts`：画廊专题视频与署名
- `src/lib/story-years.ts`：编年史年份段内容
- `src/lib/curated-update-history.ts`、`src/lib/site-updates.ts`：更新记录
- `src/lib/bgm.ts`：背景音乐清单（曲目文件在 `public/audio/`）
- 内容性文件（`test-site-config` 不检查，需要人工逐个过）：`src/lib/highlight-extras.ts`（首页「斗鱼干爹」等高光与外链）、
  `src/lib/narrative.ts` 的 `MEME_CATEGORIES` 与 `activitySeries`、`src/lib/series.ts` 的 `isXinlingPishuangEntry`（绑死「心灵砒霜」系列 id，
  牵连 series / stats / relations / tombstones 约 30 个文件）、`src/lib/game-footage-evidence.ts`、`src/lib/tombstones.ts`、
  `src/lib/live-content.ts` 里 `door-156277` 的兼容判断（稳定 id 逻辑，新站是死代码）
- `src/app/page.tsx` 中的 `ERA_YEARS`（编年史年份带文字）与 `ERA_PICKS`（各时代的精选事件 id）：
  视频时代起点是 0 而不是展示用的起始年份，无法从 `eras` 推导，所以保留在页面里，换主播时要一并改

## 4. public/ 素材

- `public/images/avatars/`：头像三张（路径写在配置里）；`generate-site-icons.mjs` 用第一张生成站点图标、apple-touch-icon 与 favicon
- `public/images/og/site.jpg`：默认分享图
- `public/images/` 下的封面、首页、精选图，`public/gallery/`：画廊图片
- `public/audio/`：背景音乐（`bgm-*`）和首页小游戏里的直播原声（`voice-*`，清单在 `src/lib/walk-play.ts`）
- `public/manifest.json`：名称、描述、主题色由脚本从配置回写，其余字段手工检查
- `public/sw.js`：开播浏览器通知的 service worker。通知兜底标题与直播间域名白名单由脚本从配置回写；
  `nvliu-alert`（通知 tag 兜底）与 IndexedDB 名 `nvliu-live-alerts` 是手写的，新站要与 `src/lib/live-push.ts` 里的同名常量**同步**改
- `public/data/popular-index.json`：构建期派生，不要手改
- `public/gallery/`：`gallery:optimize` 与 `covers:optimize` 依赖的素材目录不存在时按空处理，不会报错

## 5. 绝对不能改的东西（女流站）

- **稳定 id**：条目 id、`door-156277` 这类故事节点 id、`SITE_COPY.texts` 的 id。它们被链接、后台覆盖层和读者的阅读记录引用。
- **本地存储键**（全部列在这里；已上线的女流站一律不要改，改了老用户的状态会丢。新站从零开始可以起新名字，但要整组一起改并同步 sw.js）：

| 键 | 用途 | 位置 |
|---|---|---|
| `chronicle-66-avatar-index` | 头像轮换序号 | `src/lib/avatars.ts` |
| `chronicle-66-bgm-visited` / `-last` / `-off` / `-on` | 背景音乐的访问、上次曲目、开关 | `src/lib/bgm.ts` |
| `chronicle-66-analytics-off` | 访客关闭统计 | `src/lib/site-analytics.ts` |
| `nvliu:site-updates:seen:v1` | 已读的站点更新 | `src/lib/update-notice.ts` |
| `66archive:live-status-hint:v1`、`66archive:live-session-hint:v1` | 开播状态提示缓存 | `src/components/LiveStatusIndicator.tsx` |
| `i6i6:trail:v1`、`i6i6:trail:resume-dismissed`（事件 `i6i6:trail:change`、`i6i6:trail:resume-dismiss`） | 浏览足迹与续读提示 | `src/lib/trail.ts`、`src/components/Trail.tsx` |
| `i6i6:presence:v1` | 在线人数会话 | `src/components/PresenceIndicator.tsx` |
| `i6i6:entry-view` | 条目页视图偏好 | `src/components/EntryViewMode.tsx` |
| `gallery-quality`、`gallery-quality-hint-seen` | 画廊画质与提示 | `src/components/GalleryBoard.tsx` |
| IndexedDB `nvliu-live-alerts`（库 `device`、键 `token`）、通知 tag `nvliu-alert` | 开播提醒的设备令牌 | `src/lib/live-push.ts`、`public/sw.js`（两处必须一致） |

- **tailwind 类名**：`video`、`live`、`base` 等颜色类名只改色值（在配置里），不改名字。

## 6. 已知仍写死的项（不影响女流站，换主播要手工处理）

- 内容类：见第 3 节的内容性文件清单（高光外链、梗分类、心灵砒霜系列逻辑、`door-156277` 兼容判断）。
- 色值：`src/app/globals.css` 的 `--era-video`、`--era-live`、滚动条底色、`--landed-accent` 兜底色；`text-[#12141C]`、`ring-[#E0A244]/45`
  等 Tailwind 任意值类名；`scripts/icons/live-alert-icon.svg` 与 `scripts/calibrate`、`scripts/audit` 的页面样式。
  这些要和 `palette` / `eraColors` 手工保持一致。另有一批只出现一次的辅助色（如 `#7BD88F`、`#9B8AFB`、`#A78BFA`）不在配置里。
- 平台：`PLATFORMS` 枚举与平台图标、跳转、referer（`platforms.ts`）；`roomHost` 只管开播提示的跳转地址与 sw.js 白名单，开播探测接口本身另有后端配置。
- 联系页的仓库链接（`src/app/contact/page.tsx`）、`package.json` 名称、`workers/img-proxy/wrangler.toml`、`.github/workflows/release-web.yml`、
  `README.md`、`scripts/release/*` 里的项目名与域名。
- `scripts/calibrate`、`scripts/audit` 等一次性审校页面里的站点说法。

## 验证

```bash
npm run test:site-config
npm run test:site-texts
npm run validate
```
