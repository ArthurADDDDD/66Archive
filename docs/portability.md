# 给别的主播建站：可迁移说明

本站的代码是通用的，主播专属的东西集中在三类位置：**站点配置**、**数据**、**内容包文件**。
fork 之后换掉这三类，再换掉 `public/` 里的素材，就能为另一位主播建站。

## 1. 站点配置

`src/config/site.ts`。每个字段都是独立的具名常量，含义见文件里的注释：
站名、主播名与简称、搜索别名、观众称呼、主直播间房号、兜底域名与域名主机、manifest 描述、头像三张、
默认分享图、主题色、时期色、编年史分段。

业务代码按需 import 具名常量；`SITE_CONFIG` 汇总对象只给测试和文档用。
`scripts/icons/generate-site-icons.mjs`（dev 与 build 之前运行的纯 Node 脚本，不能 import `.ts`）会按行读取其中的
`siteName`、`manifestDescription`、`themeColor` 三个单行字符串，回写 `public/manifest.json` 与 `public/sw.js`，
所以这三行要保持单行字符串写法。

改配置后：`npm run test:site-config` 会检查 manifest 与配置一致、源码里没有残留写死的站名与域名。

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
- `src/app/page.tsx` 中的 `ERA_YEARS`（编年史年份带文字）与 `ERA_PICKS`（各时代的精选事件 id）：
  视频时代起点是 0 而不是展示用的起始年份，无法从 `eras` 推导，所以保留在页面里，换主播时要一并改

## 4. public/ 素材

- `public/images/avatars/`：头像三张（路径写在配置里）；`generate-site-icons.mjs` 用第一张生成站点图标、apple-touch-icon 与 favicon
- `public/images/og/site.jpg`：默认分享图
- `public/images/` 下的封面、首页、精选图，`public/gallery/`：画廊图片
- `public/audio/`：背景音乐
- `public/manifest.json`、`public/sw.js`：站名由脚本从配置回写，其余字段手工检查

## 5. 绝对不能改的东西（女流站）

- **稳定 id**：条目 id、`door-156277` 这类故事节点 id、`SITE_COPY.texts` 的 id。它们被链接、后台覆盖层和读者的阅读记录引用。
- **本地存储键**：`chronicle-66-avatar-index`、`nvliu:site-updates:seen:v1`、IndexedDB `nvliu-live-alerts`。
  改了会让老用户的状态丢失。新站可以起新名字，但已上线的女流站不要改。
- **tailwind 类名**：`video`、`live` 等颜色类名只改色值（在配置里），不改名字。

## 验证

```bash
npm run test:site-config
npm run test:site-texts
npm run validate
```
