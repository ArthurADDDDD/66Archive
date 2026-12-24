import { UPDATE_COPY_TEXTS } from './update-copy'
/**
 * 站点文案基线（唯一真源在这里，不在组件里散着写）
 * ================================================
 * 这些是页面框架上的固定文案：站点标题、导航名、首屏、首页各区块小标与标题、
 * 四个房间、各子页页头。它们**不是史料**——史料在 `data/**`，叙事策展在 `narrative.ts`。
 *
 * 为什么单独抽出来：内容服务可以按下面这些稳定 ID 覆盖这里的每一条文案，
 * 前台运行时通过只读接口 `/api/content/site-copy` 拉取当前值。抽出来之后：
 * - 内容服务第一次初始化时，直接把这里的值导入为「网站当前文案」，不需要有人重新誊一遍；
 * - 接口挂了、超时了、结构不对，前台原样用这份基线渲染，页面不会空白。
 *
 * 改这里的任何一条，都要保持 id 不变——id 是内容服务与前台之间唯一的对齐键。
 */

export type SiteCopyBlock = {
  /** 稳定 ID，内容服务按它覆盖 */
  id: string
  /** 区块上方的小标（如 `Highlights · 高光`），空串表示不显示 */
  eyebrow: string
  /** 区块标题，空串表示不显示 */
  title: string
  /** 区块引子，空串表示不显示 */
  lede: string
  /**
   * 整块不显示（后台可切换）。和「把三段文字都清空」不同：文字留着，
   * 随时可以再打开。目前只有支持整块隐藏的区块会读它（联系页「关于本站」）。
   */
  hidden?: boolean
}

/** 站点维护者：显示在联系页「维护」那一栏，数组顺序就是页面上的先后顺序。 */
export type SiteMaintainer = {
  /** 稳定 ID，内容服务按它对齐；不显示给访客 */
  id: string
  /** 展示名 */
  name: string
  /** 一句话职责，空串表示不显示这一行 */
  role: string
}

/**
 * 页面上的一句固定文字：按钮、引导句、空状态、说明段落……
 *
 * 和区块（SiteCopyBlock）不同，这里一条就是一句话，所以什么形状的文字都能收进来。
 * `group` / `label` 只给后台列表用（它在哪一页、是哪一句），前台只认 `id` 和 `text`。
 * `vars` 列出这句话能用的占位符，比如 `{count}`：数字由页面算出来填进去，写文案的人只管措辞；
 * 把占位符删掉也可以，那句话就不带那个数字。换行 = 分段（只对标明「多段」的条目生效）。
 *
 * id 的前缀决定它随哪些页面一起烤进 HTML（见 `lib/baked-content.ts`）：
 * `site-` 是每一页都会渲染的（页脚、404……），其余按页面分：`home-`、`stats-`、`gallery-`……
 */
export type SiteText = {
  /** 稳定 ID，内容服务按它覆盖 */
  id: string
  /** 在哪一页、哪一块（后台按它分组） */
  group: string
  /** 这是哪一句（后台显示在输入框上方） */
  label: string
  /** 这句话里可以用的占位符名，不带花括号 */
  vars?: string[]
  text: string
}

export type SiteCopy = {
  version: 1
  site: { title: string; description: string }
  nav: { id: string; label: string }[]
  hero: {
    /** 状态胶囊里年份后面那半句（前面的「2010 — 今年」是派生的，不可改） */
    status: string
    eyebrow: string
    title: string
    /** 逐行，渲染时在行间断行 */
    body: string[]
    primaryAction: string
    /** 旧版首页次要按钮「关于她」的文字，首页已不再显示；字段留着是为了和内容服务的格式兼容 */
    secondaryAction: string
  }
  /** 首页各区块的小标 / 标题 / 引子 */
  homeSections: SiteCopyBlock[]
  /** 「四个房间」入口卡；href 与配色属于版式，不在后台可改范围内 */
  rooms: { id: string; kicker: string; title: string; body: string }[]
  /** 子页页头 */
  pages: SiteCopyBlock[]
  /** 联系页的维护者名单，可增删与排序 */
  maintainers: SiteMaintainer[]
  /** 各页面上的固定文字（一条一句）；有谁、在哪由这份基线决定，后台只改文字 */
  texts: SiteText[]
}

/**
 * 小标里中英重复写了两遍的（「Memory · 记忆盒」）只留中文那一半；整句没有中文的返回空字符串，
 * 由调用方决定不显示。全是中文的（「周日情感电台 · 斗鱼时期」）原样保留。
 *
 * 现场编辑时文字里带着不可见标记（U+2063 开头），切开会把标记弄丢、点不到原文，所以原样返回。
 */
export function plainEyebrow(text: string): string {
  if (text.includes(String.fromCharCode(0x2063))) return text
  const parts = text.split('·').map((part) => part.trim()).filter((part) => part !== '')
  const chinese = parts.filter((part) => /[\u3400-\u9fff]/.test(part))
  if (chinese.length === parts.length) return text.trim()
  return chinese.join(' · ')
}

export const SITE_COPY: SiteCopy = {
  version: 1,
  site: {
    title: '女流档案馆',
    description: '关于女流66的非官方数字档案馆，整理散落在互联网中的录播、游戏、故事与记忆。',
  },
  nav: [
    {
      id: 'home',
      label: '首页',
    },
    {
      id: 'chronicle',
      label: '大事件',
    },
    {
      id: 'games',
      label: '游戏厅',
    },
    {
      id: 'series',
      label: '节目单',
    },
    {
      id: 'stats',
      label: '数据',
    },
    {
      id: 'gallery',
      label: '纪念画廊',
    },
    {
      id: 'contact',
      label: '联系我们',
    },
    {
      id: 'archive',
      label: '录播室',
    },
  ],
  hero: {
    status: '还在继续',
    eyebrow: ' ',
    title: '女流',
    body: [
      '女流，2010 年开始上传游戏解说视频，2015 年起进入直播。从女流到66，游戏、分享和直播间里的故事，一直延续至今。',
    ],
    primaryAction: '开始',
    secondaryAction: '关于她',
  },
  homeSections: [
    {
      id: 'home-highlights',
      eyebrow: '直播间梗 · Live Memes',
      title: '一提起来，就知道在说什么。',
      lede: '那些从直播间里留下来、也一直被大家记得的名字、台词和名场面。',
    },
    {
      id: 'home-memory',
      eyebrow: 'Memory · 记忆盒',
      title: '回到过去，只需要一晚。',
      lede: '抽个卡吧！',
    },
    {
      id: 'home-games',
      eyebrow: 'Games · 玩过的游戏',
      title: '陪得最久的几款。',
      lede: '这里只索引场次最多的，所以开黑游戏会比较多一些',
    },
    {
      id: 'home-rooms',
      eyebrow: 'Rooms · 四个房间',
      title: '',
      lede: '',
    },
    // 首页尾声「三段日子」：三幕分布条上方的小标与标题。
    {
      id: 'home-stats',
      eyebrow: 'Eras · 三段日子',
      title: '一路走下来，其实是三段不一样的日子。',
      lede: '',
    },
  ],
  /**
   * 「有谁、谁在前面」由这份基线决定——`mergeSiteCopy` 是按 id 覆盖字段，
   * 加一个房间、去一个房间都要改这里，改后台改不动（见 LiveContentProvider）。
   */
  rooms: [
    {
      id: 'chronicle',
      kicker: 'Timeline',
      title: '大事件',
      body: '走过的路，一条一条。',
    },
    {
      id: 'games',
      kicker: 'Games',
      title: '游戏厅',
      body: '她玩过的每一款游戏。第一次是哪天，后来又回来过几次。',
    },
    {
      id: 'stats',
      kicker: 'Stats',
      title: '数据',
      body: '哪款游戏陪得最久，水友们最爱点开哪一场，还有哪些晚上没找回来。',
    },
    {
      id: 'gallery',
      kicker: 'Gallery',
      title: '纪念画廊',
      body: '从屏风时代到现在，直播间里那些值得纪念的画面。',
    },
  ],
  pages: [
    // —— 数据页的八个提问 ——
    // 这些原本硬编码在 src/app/stats/page.tsx 里，改一个字要改代码、发一次版。
    // 收进这里之后就和其他页头文案同一条路：后台可改、保存即生效。
    // title 是页面上那一行提问；lede 留空（数据页每节自带图注，不需要引子）。
    { id: 'stats-q-recorded', eyebrow: '', title: '已收录直播有多少？', lede: '' },
    { id: 'stats-q-related-footage', eyebrow: '', title: '哪些游戏的相关录像最长？', lede: '' },
    { id: 'stats-q-returning-games', eyebrow: '', title: '哪些游戏，隔了几年还会回来？', lede: '' },
    { id: 'stats-q-eras', eyebrow: '', title: '时代如何变化？', lede: '' },
    { id: 'stats-q-longest-series', eyebrow: '', title: '哪些节目坚持得最久？', lede: '' },
    { id: 'stats-q-popular', eyebrow: '', title: '水友们最爱点开哪些记录？', lede: '' },
    // 新 id：`import-snapshot` 是 append-only，新增的会被自动采纳，不需要像 034 那样走迁移。
    { id: 'stats-q-trail', eyebrow: '', title: '你自己翻过哪些？', lede: '' },
    { id: 'stats-q-gaps', eyebrow: '', title: '档案还有多少空白？', lede: '' },
    {
      id: 'series',
      eyebrow: 'Series · 节目单',
      title: '反复出现，也各有自己的名字。',
      lede: '有些是持续多年的直播节目，有些是一段时期里的主题栏目，也有更早的视频连载。它们留下的不只是期数，还有每个时期固定会等到的内容。',
    },
    // —— 节目详情页（/series/<id>/）上的固定文字 ——
    // 每个节目自己的名字与简介是史料，在 `data/series.yaml`（后台「目录维护 · 节目 / 系列」）里改；
    // 下面这些是那一页的版式文字，原本硬编码在 `src/app/series/[id]/page.tsx`
    // 和 `SeriesEpisodes` 里，改一个字要改代码、发一次版。收进来之后和数据页那八个提问
    // 走同一条路：后台可改、保存即生效。
    // 分类小标三选一，按节目的 category 取；只用 title 字段。
    { id: 'series-detail-kind-live', eyebrow: '', title: '长期直播节目', lede: '' },
    { id: 'series-detail-kind-themed', eyebrow: '', title: '主题栏目', lede: '' },
    { id: 'series-detail-kind-video', eyebrow: '', title: '视频系列', lede: '' },
    { id: 'series-detail-years', eyebrow: '活跃年份', title: '', lede: '' },
    { id: 'series-detail-episodes', eyebrow: 'Episodes · 全部记录', title: '', lede: '' },
    // 期数列表上方那行提示。按整场直播归档的节目（一起See）量词是「场」，
    // 两句话分别可改，不做占位符替换——占位符是给程序看的，不是给写文案的人看的。
    { id: 'series-detail-episodes-hint', eyebrow: '', title: '', lede: '点击期数展开原平台来源、分段和标签信息' },
    { id: 'series-detail-sessions-hint', eyebrow: '', title: '', lede: '点击记录展开原平台来源、分段和标签信息' },
    {
      id: 'series-detail-together-see',
      eyebrow: '',
      title: '',
      lede: '这里按整场直播归档；一起 See 有时只是其中一个环节，所以条目仍保留当晚直播的原始标题。展开后可以查看已保存的分段信息。',
    },
    {
      id: 'stats',
      eyebrow: 'Stats · 数据里的发现',
      title: '这些数字背后，是被保存下来的时间。',
      lede: '每一节只回答一个问题。数字全部来自档案本身的逐条记录——先有数据，后有观察。',
    },
    {
      id: 'gallery',
      eyebrow: 'Gallery · 影像档案',
      title: '直播间那些值得纪念的时刻。',
      lede: '纪念版只留下能讲故事的节点；全量版按年份铺开更多直播、活动与偶然入镜。同一场直播只取一张代表帧，但会收录尽可能多的不同直播与视频。',
    },
    {
      id: 'games',
      eyebrow: '',
      title: '她的游戏库',
      lede: '',
    },
    {
      id: 'contact',
      eyebrow: 'Contact & correction',
      title: '缺的、错的，都可以在这儿说一声。',
      lede: '这份档案不是一个人翻出来的。你想起一场没被收录的直播，发现哪一处对不上，或者手里存着一张老图——都可以从下面挑一件告诉我。所有线索都由我逐条核对后再改，不会自动生效。',
    },
    // 联系页的公开仓库卡片。整块可在后台「现场编辑」里隐藏（见 LiveRepoCard）；
    // 卡片上的三样文字都在这里：小标、标题、说明。「打开仓库」按钮字样仍是页面文字 contact-repo-cta。
    {
      id: 'contact-repo',
      eyebrow: '项目仓库',
      title: 'GitHub · 66archive',
      lede: '查看项目源码、数据更新和版本记录。',
    },
    // 建站的来龙去脉，第一人称。放在致谢区而不是页面最上面：这一段说的是
    // 「这份档案是怎么来的」，和下面的维护者、录播来源是同一件事的三个部分。
    // 换行 = 分段（见 LivePageIntro）。
    {
      id: 'contact-credits',
      eyebrow: 'Memory · 关于本站',
      title: '属于66和i6们的回忆',
      lede: '最开始只是想帮忙收集一些老录播——尤其是那些不太好找的场次，然后一场一场打上具体的标签。这样想看录播的时候，直接搜游戏名就能找到当年那一场，这样大家就不用在老录播里一个个翻日期（来源比较散，命名比较不好找，有的只有日期就需要人工来核对。除了这个问题以外还有就是缺失条目很难找回，以及部分录播时长对不上，目前比较没办法）。\n就这样，大概的雏形就有了。后来想着来都来了，不如顺手把这些年发生的大伙儿印象深刻的事情也给捋一捋，于是就动手做了。\n不过个人的能力很有限，好多东西没嘛印象了，而且 15-20 年那几年我在念书，也算听姐姐的话，有好好在学习，所以直播看得不算太多，不过中后期的砒霜应该没落下太多（感恩66劝学）。所以站里的内容一定有缺、有错，这是实话。\n现在站里能用的几样东西：节目被拆开单独列了出来，喜欢和主播一起 See 的、喜欢心灵砒霜的、喜欢看主播户外的，都可以直接在节目单里找；新来的水友从首页一路往下滑，能看到我整理的一些关键节点，更全、更细的在大事件里；再往下是给新粉丝准备的梗百科。梗这一块我记得最牢的是砒霜，所以目前砒霜的梗最多，其他的想起来一个写一个。\n所以也想请大家搭把手：发现缺的、错的，或者哪个梗还没收进来，都可以在这个页面提交线索。慢慢把它补齐，新观众就能很快地加入我们，知道她是个什么样的人，这十几年她都做了些什么。',
    },
  ],
  // 目前只有一个人，就如实写一个人，不摆一排占位头像。
  maintainers: [
    {
      id: 'maintainer-1',
      name: '哈密瓜逮捕可达鸭',
      role: '建站 · 数据整理 · 校对',
    },
  ],
  // —— 各页面上的固定文字（一条一句）——
  // group 是后台列表里的分组，label 说明是哪一句；带 vars 的句子里，`{名字}` 由页面填数字。
  texts: [
    { id: 'site-footer-disclaimer', group: '全站 · 页脚', label: '免责声明（第一行）', text: '粉丝自建的非官方档案，与女流本人及其所属机构无关 · 只索引，不搬运，所有播放回到原平台' },
    { id: 'site-footer-takedown', group: '全站 · 页脚', label: '免责声明（第二行）', text: '如本人或版权方希望调整任何内容，请从这里联系，会尽快处理。' },
    { id: 'site-footer-live-alert', group: '全站 · 页脚', label: '开播提醒入口', text: '开播时提醒我' },
    { id: 'site-footer-contact', group: '全站 · 页脚', label: '右侧链接', text: '资料纠错与联系 →' },
    { id: 'site-404-title', group: '全站 · 404 页', label: '标题', text: '这个地址下面没有东西。' },
    { id: 'site-404-body', group: '全站 · 404 页', label: '说明', text: '可能是链接写错了，也可能是这条记录还没有被收录。从录播室按年份和月份翻找通常最快。' },
    { id: 'site-404-archive', group: '全站 · 404 页', label: '主按钮', text: '去录播室找 →' },
    { id: 'site-404-day-link', group: '全站 · 404 页', label: '条目地址按钮（只在地址带日期时出现）', vars: ['date'], text: '看 {date} 的录像 →' },
    { id: 'site-404-home', group: '全站 · 404 页', label: '次按钮', text: '回首页' },
    { id: 'site-live-eyebrow', group: '全站 · 直播状态浮窗', label: '小标', text: 'Live monitor · 本站观测' },
    { id: 'site-live-title-live', group: '全站 · 直播状态浮窗', label: '正在直播（拿不到直播间标题时）', text: '她现在正在直播。' },
    { id: 'site-live-title-offline', group: '全站 · 直播状态浮窗', label: '没开播', text: '现在没有开播。' },
    { id: 'site-live-title-stale', group: '全站 · 直播状态浮窗', label: '状态过期', text: '直播状态需要重新确认。' },
    { id: 'site-live-title-unavailable', group: '全站 · 直播状态浮窗', label: '拿不到状态', text: '直播状态暂时不可用。' },
    { id: 'site-live-offline-last', group: '全站 · 直播状态浮窗', label: '没开播 · 上次下播', vars: ['time'], text: '上次下播于 {time}' },
    { id: 'site-live-offline-waiting', group: '全站 · 直播状态浮窗', label: '没开播 · 还没有下播记录', text: '等待下一次开播记录。' },
    { id: 'site-live-stale-checked', group: '全站 · 直播状态浮窗', label: '状态过期 · 上次检查', vars: ['time'], text: '最近一次成功检查在 {time}' },
    { id: 'site-live-unavailable-waiting', group: '全站 · 直播状态浮窗', label: '拿不到状态 · 说明', text: '正在等待本站取得新的观测结果。' },
    { id: 'site-live-last-title', group: '全站 · 直播状态浮窗', label: '没开播 · 最近一场', vars: ['title'], text: '最近一场：{title}' },
    { id: 'site-live-home', group: '全站 · 直播状态浮窗', label: '按钮 · 回首页', text: '回到首页' },
    { id: 'site-live-room', group: '全站 · 直播状态浮窗', label: '按钮 · 正在直播时', text: '去直播间看看' },
    { id: 'site-live-room-confirm', group: '全站 · 直播状态浮窗', label: '按钮 · 状态不确定时', text: '去直播间自行确认' },
    { id: 'site-live-note-unknown', group: '全站 · 直播状态浮窗', label: '底部说明 · 状态不确定时', text: '当前状态不可确认，因此这里不会把旧结果显示成「正在直播」或「未开播」。' },
    { id: 'site-live-note-known', group: '全站 · 直播状态浮窗', label: '底部说明 · 平时', text: '现在在不在播来自本站定时观测，可能与平台实际时间相差一个检查周期。' },
    { id: 'site-live-note-windows', group: '全站 · 直播状态浮窗', label: '底部说明 · 最近 7 / 30 天的口径', text: '最近 7 / 30 天按站内档案已收录的场次统计；档案还没跟上的那几天，用观测补齐。' },
    { id: 'site-live-note-partial', group: '全站 · 直播状态浮窗', label: '底部说明 · 观测期不满时', vars: ['date'], text: '这段时间还没有档案支撑，只统计了 {date} 开始观测到的部分。' },
    { id: 'site-live-alert-hint', group: '全站 · 直播状态浮窗', label: '开播提醒 · 一句话', text: '不想总来看？开播时给你发一封信。' },
    { id: 'site-live-alert-cta', group: '全站 · 直播状态浮窗', label: '开播提醒 · 链接', text: '留下邮箱' },
    { id: 'site-live-alert-email-label', group: '全站 · 开播提醒表单', label: '邮箱输入框 · 名称（读屏）', text: '邮箱' },
    { id: 'site-live-alert-email-placeholder', group: '全站 · 开播提醒表单', label: '邮箱输入框 · 框里的提示', text: '你的邮箱' },
    { id: 'site-live-alert-submit', group: '全站 · 开播提醒表单', label: '提交按钮（首页与录播室）', text: '提醒我' },
    { id: 'site-live-alert-submitting', group: '全站 · 开播提醒表单', label: '提交按钮 · 提交中', text: '正在提交…' },
    { id: 'site-live-alert-consent', group: '全站 · 开播提醒表单', label: '同意勾选', text: '我自愿订阅女流档案馆的开播邮件提醒，同意在检测到女流开播时接收通知，可随时退订。' },
    { id: 'site-live-alert-privacy', group: '全站 · 开播提醒表单', label: '隐私说明一句（{link} 是「隐私说明」链接）', vars: ['link'], text: '女流档案馆是粉丝独立维护的非官方服务，邮箱不会公开展示。邮箱如何使用、保存与退订，见{link}。' },
    { id: 'site-live-alert-privacy-link', group: '全站 · 开播提醒表单', label: '隐私说明链接文字', text: '隐私说明' },
    { id: 'site-live-alert-confirm-note', group: '全站 · 开播提醒表单', label: '提交前 · 需要邮件确认的提醒', text: '提交后还要去邮箱打开确认邮件，在打开的页面上点「确认订阅」，才算订阅成功。' },
    { id: 'site-live-alert-delay-note', group: '全站 · 开播提醒表单', label: '提交前 · 提醒可能稍晚', text: '提醒来自本站观测，可能稍晚于实际开播。' },
    { id: 'site-live-alert-checking', group: '全站 · 开播提醒表单', label: '正在确认订阅是否开放', text: '正在确认订阅是否开放…' },
    { id: 'site-live-alert-unavailable', group: '全站 · 开播提醒表单', label: '订阅暂未开放', text: '开播提醒正在准备中，暂时无法提交订阅。这里填写的邮箱不会保存。' },
    { id: 'site-live-alert-error-rate', group: '全站 · 开播提醒表单', label: '提交太频繁', text: '操作有些频繁，请稍后再试。' },
    { id: 'site-live-alert-error-invalid', group: '全站 · 开播提醒表单', label: '邮箱地址不对', text: '请检查邮箱地址后再试。' },
    { id: 'site-live-alert-error-unknown', group: '全站 · 开播提醒表单', label: '提交结果不明', text: '暂时无法确认提交结果。请先检查邮箱是否收到确认邮件，稍后再试。' },
    { id: 'site-live-alert-sent-title', group: '全站 · 开播提醒表单', label: '提交成功 · 标题（一直显示，不会自动消失）', text: '还差一步：去邮箱打开确认邮件，在打开的页面上点「确认订阅」，才算订阅成功' },
    { id: 'site-live-alert-sent-body', group: '全站 · 开播提醒表单', label: '提交成功 · 说明（{email} 是读者填的邮箱）', vars: ['email'], text: '申请已提交：{email}。确认邮件标题是「【请完成确认】女流66开播提醒订阅」，可能稍晚一点到，信里的按钮叫「打开确认页面」。已经订阅过的邮箱不会再收到确认信。' },
    { id: 'site-live-alert-sent-spam', group: '全站 · 开播提醒表单', label: '提交成功 · 找不到信时', text: '链接 24 小时内有效；找不到的话，看看垃圾箱或推广邮件。' },
    { id: 'site-live-alert-sent-retry', group: '全站 · 开播提醒表单', label: '提交成功 · 重填链接', text: '换个邮箱' },
    { id: 'site-live-note-checked', group: '全站 · 直播状态浮窗', label: '底部说明 · 最近检查', vars: ['time'], text: '最近检查：{time}。' },
    { id: 'home-walk-next', group: '首页 · 顶部', label: '那条路 · 往前走的按钮', text: '往前走' },
    { id: 'home-walk-prev', group: '首页 · 顶部', label: '那条路 · 往回走的按钮（读屏用）', text: '往回走' },
    { id: 'home-walk-open', group: '首页 · 顶部', label: '那条路 · 走到一件事面前时的链接', text: '去看看' },
    { id: 'home-walk-jump', group: '首页 · 顶部', label: '那条路 · 跳一下的按钮', text: '跳' },
    { id: 'home-walk-attack', group: '首页 · 顶部', label: '那条路 · 打扎昆的时候，跳的按钮换成的字', text: '攻击' },
    { id: 'home-walk-key-space', group: '首页 · 顶部', label: '那条路 · 出发前的按键提示（空格键上的字）', text: '空格' },
    { id: 'home-walk-key-move', group: '首页 · 顶部', label: '那条路 · 出发前的按键提示（左右键旁边）', text: '走路' },
    { id: 'home-walk-start', group: '首页 · 顶部', label: '那条路 · 出发前闪烁的一句（键盘）', text: '按 → 出发' },
    { id: 'home-walk-touch-go', group: '首页 · 顶部', label: '那条路 · 出发前闪烁的一句（触屏）', text: '按住 ▶ 出发' },
    { id: 'home-walk-say-teng', group: '首页 · 顶部', label: '那条路 · 壮壮在诊室里说的话（他自己的原声）', text: '姐，疼！' },
    { id: 'home-walk-say-doctor', group: '首页 · 顶部', label: '那条路 · 大夫说的话（有原声）', text: '憋饱了尿，蹲着跳！' },
    { id: 'home-walk-say-stone', group: '首页 · 顶部', label: '那条路 · 大夫接着说的话（有原声）', text: '把你的结石全部跳出来！' },
    { id: 'home-walk-say-kemu', group: '首页 · 顶部', label: '那条路 · 考过科目二时她说的话（有原声）', text: '我考过科目二了！' },
    { id: 'home-walk-say-honest', group: '首页 · 顶部', label: '那条路 · 炮炮说的话（有原声）', text: '我说实话……' },
    { id: 'home-walk-name-paopao', group: '首页 · 顶部', label: '那条路 · 炮炮脚下的名字', text: 'YJJ' },
    { id: 'home-walk-name-wo', group: '首页 · 顶部', label: '那条路 · 小猫脚下的名字', text: '小涡' },
    { id: 'home-walk-debut-zhuang', group: '首页 · 顶部', label: '那条路 · 壮壮头顶的标记（日期写在前面）', text: '壮壮第一次出镜' },
    { id: 'home-walk-debut-wo', group: '首页 · 顶部', label: '那条路 · 两只小猫头顶的标记（日期写在前面）', text: '小涡小崽第一次出镜' },
    { id: 'home-walk-name-peiqi', group: '首页 · 顶部', label: '那条路 · 她换上皮套以后头顶的称号', text: '佩奇' },
    { id: 'home-walk-name-duoduo', group: '首页 · 顶部', label: '那条路 · 朵朵脚下的名字', text: '朵朵' },
    { id: 'home-walk-name-zhuang', group: '首页 · 顶部', label: '那条路 · 壮壮脚下的名字', text: '石大壮' },
    { id: 'home-walk-emergency', group: '首页 · 顶部', label: '那条路 · 医院门口的灯箱', text: '急诊' },
    { id: 'home-walk-stone-center', group: '首页 · 顶部', label: '那条路 · 大夫那栋楼顶的字', text: '碎石中心' },
    { id: 'home-walk-sign-desk', group: '首页 · 顶部', label: '那条路 · 招牌：2010 年的书桌', text: '迷画之塔' },
    { id: 'home-walk-sign-dune', group: '首页 · 顶部', label: '那条路 · 招牌：沙丘', text: '风之旅人' },
    { id: 'home-walk-sign-mailbox', group: '首页 · 顶部', label: '那条路 · 招牌：信箱', text: '心灵砒霜' },
    { id: 'home-walk-sign-bonfire', group: '首页 · 顶部', label: '那条路 · 招牌：篝火', text: '黑暗之魂3' },
    { id: 'home-walk-sign-birthday', group: '首页 · 顶部', label: '那条路 · 招牌：生日那晚', text: '生日直播' },
    { id: 'home-walk-sign-licence', group: '首页 · 顶部', label: '那条路 · 驾照封皮上的字', text: '驾驶证' },
    { id: 'home-walk-rank-licence', group: '首页 · 顶部', label: '那条路 · 站到自己那辆车顶上时，她头顶的字', text: '回头带你兜风' },
    { id: 'home-walk-rank-empress', group: '首页 · 顶部', label: '那条路 · 站到大周城门那块匾上时，她头顶的字', text: '六则天' },
    { id: 'home-walk-sign-plot', group: '首页 · 顶部', label: '那条路 · 招牌：2015 年建筑大赛的场地', text: '女流杯' },
    { id: 'home-walk-sign-kit', group: '首页 · 顶部', label: '那条路 · 招牌：2016 年的那一套家当', text: '复兴大周' },
    { id: 'home-walk-town-1', group: '首页 · 顶部', label: '那条路 · 大周城门的匾，第一行', text: '大周' },
    { id: 'home-walk-town-2', group: '首页 · 顶部', label: '那条路 · 大周城门的匾，第二行前半截', text: '认准' },
    { id: 'home-walk-town-3', group: '首页 · 顶部', label: '那条路 · 大周城门的匾，第二行后半截', text: 'chi66' },
    { id: 'home-walk-rank-pick', group: '首页 · 顶部', label: '那条路 · 把悬着的矿石顶碎以后，她头顶的字', text: '交出你手上的钻石镐' },
    { id: 'home-walk-fishballs', group: '首页 · 顶部', label: '那条路 · 顶出鱼丸以后的牌子', text: '200T' },
    { id: 'home-walk-name-zakum', group: '首页 · 顶部', label: '那条路 · 扎昆的名字', text: '扎昆' },
    { id: 'home-walk-sign-clinic', group: '首页 · 顶部', label: '那条路 · 招牌：去医院的路口', text: '结石记' },
    { id: 'home-walk-sign-lion', group: '首页 · 顶部', label: '那条路 · 招牌：石狮子底座', text: '石狮子' },
    { id: 'home-walk-sign-car', group: '首页 · 顶部', label: '那条路 · 招牌：考试车', text: '科目二' },
    { id: 'home-walk-sign-again', group: '首页 · 顶部', label: '那条路 · 招牌：又亮起来的门', text: '抖音' },
    { id: 'home-walk-sign-pram', group: '首页 · 顶部', label: '那条路 · 招牌：婴儿车', text: '朵朵来了' },
    { id: 'home-walk-sign-maple', group: '首页 · 顶部', label: '那条路 · 招牌：枫树', text: '冒险岛' },
    { id: 'home-walk-tap', group: '首页 · 顶部', label: '那条路 · 有原声的人头顶的提示', text: '点我' },
    { id: 'home-walk-shake', group: '首页 · 顶部', label: '那条路 · 大夫说完后，她头顶的提示', text: '跳一跳，抖掉结石' },
    { id: 'home-walk-hop', group: '首页 · 顶部', label: '那条路 · 她头顶的提示（只在第一次出现）', text: '跳一跳' },
    { id: 'home-stop-first-video', group: '首页 · 顶部', label: '那条路 · 对话框正文：2010.05 第一支视频', text: '在清华念书的时候，她借了支麦克风，录下第一支游戏解说。本来想叫「女流之辈」，被人注册了，就叫了「女流」。' },
    { id: 'home-stop-journey', group: '首页 · 顶部', label: '那条路 · 对话框正文：2013 风之旅人', text: '因为学业，停更了快一年。再回来，她用三期视频陪大家走完了那片沙漠。' },
    { id: 'home-stop-door', group: '首页 · 顶部', label: '那条路 · 对话框正文：2015.01 斗鱼开播', text: '注册的时候，「女流」又被人占了，只好在后面加个 66。从这天起，屏幕那头的人可以跟她一起喊、一起笑了。' },
    { id: 'home-stop-xinling', group: '首页 · 顶部', label: '那条路 · 对话框正文：2015.07 心灵砒霜', text: '星期天，游戏先放一放，拆大家寄来的信。本来想熬鸡汤，熬成了砒霜。' },
    { id: 'home-stop-plot-title', group: '首页 · 顶部', label: '那条路 · 对话框标题：2015 大周', text: '第一届女流杯建筑大赛。' },
    { id: 'home-stop-plot', group: '首页 · 顶部', label: '那条路 · 对话框正文：2015 大周', text: '水友在《我的世界》里比赛盖房子，有人拼了一只皮卡丘。没过几天，直播标题就成了「大周还认不认我这个王」。' },
    { id: 'home-stop-licence-title', group: '首页 · 顶部', label: '那条路 · 对话框标题：拿到驾照', text: '拿到驾照了。' },
    { id: 'home-stop-licence', group: '首页 · 顶部', label: '那条路 · 对话框正文：拿到驾照', text: '两年前就说好，拿到驾照要放礼花。这天上了热搜，有人问怎么回事，底下回：你不懂，这是我们的青春。' },
    { id: 'home-stop-kit', group: '首页 · 顶部', label: '那条路 · 对话框正文：2016.06 复兴大周', text: '隔了快一年重新开服。湖边一间木屋，大家挤一间宿舍，床头写着自己的号。' },
    { id: 'home-stop-brother', group: '首页 · 顶部', label: '那条路 · 对话框正文：2016.10 壮壮来了', text: '吹完蜡烛，弟弟第一次坐到镜头前，紧张得直出汗。后来这些年，他一直都在。' },
    { id: 'home-stop-dazhou', group: '首页 · 顶部', label: '那条路 · 对话框正文：2017.07 大周', text: '在《我的世界》里盖着盖着，盖出了一个大周。她是女皇六则天，弟弟有壮王府，水友还给她立了一座雕像。' },
    { id: 'home-stop-fishing-title', group: '首页 · 顶部', label: '那条路 · 对话框标题：2017.02 小猫钓鱼', text: 'Moga，你为何不上钩呢。' },
    { id: 'home-stop-fishing', group: '首页 · 顶部', label: '那条路 · 对话框正文：2017.02 小猫钓鱼', text: '它不咬钩，也不走，就在船底下跟着。她说：这是真爱，他就真的一直跟着我。' },
    { id: 'home-stop-isle-title', group: '首页 · 顶部', label: '那条路 · 对话框标题：2020.03 动森', text: '动森岛主一枚。' },
    { id: 'home-stop-isle', group: '首页 · 顶部', label: '那条路 · 对话框正文：2020.03 动森', text: '那年春天，连着好几场都在岛上。院子里立着一只火烈鸟，树上挂着梨。' },
    { id: 'home-walk-sign-pier', group: '首页 · 顶部', label: '那条路 · 码头上的牌子', text: '小猫钓鱼' },
    { id: 'home-walk-cast', group: '首页 · 顶部', label: '那条路 · 在船上，跳的按钮换成的字', text: '甩竿' },
    { id: 'home-walk-pull', group: '首页 · 顶部', label: '那条路 · 甩了竿以后，按钮上的字', text: '提竿' },
    { id: 'home-walk-moga', group: '首页 · 顶部', label: '那条路 · 那条鱼跳出水面时头顶的名字', text: 'Moga' },
    { id: 'home-walk-sign-cairn', group: '首页 · 顶部', label: '那条路 · 山脚下的牌子', text: '抡大锤' },
    { id: 'home-walk-sign-isle', group: '首页 · 顶部', label: '那条路 · 岛上房子前的牌子', text: '动森' },
    { id: 'home-stop-jieshi', group: '首页 · 顶部', label: '那条路 · 对话框正文：2018.01 结石记', text: '弟弟去了趟医院，本来是件小事。姐姐在直播里越讲越离谱，讲成了一出相声。' },
    { id: 'home-stop-lion', group: '首页 · 顶部', label: '那条路 · 对话框正文：2018.03 石狮子', text: '水友给《红楼梦》分角色，本来商量让她演林黛玉……最后定了石狮子。' },
    { id: 'home-stop-kemu', group: '首页 · 顶部', label: '那条路 · 对话框正文：2020.06 科目二', text: '考了好几年，终于过了。第二天直播的标题是：每天醒来都要确认下是不是真的过了科目二。' },
    { id: 'home-stop-double', group: '首页 · 顶部', label: '那条路 · 对话框正文：2022.09 双人模式', text: '直播里的老熟人，成了家里人。以后一起玩。' },
    { id: 'home-stop-bye', group: '首页 · 顶部', label: '那条路 · 对话框正文：2023.11 斗鱼最后一场', text: '斗鱼156277，最后一次开播。' },
    { id: 'home-stop-again', group: '首页 · 顶部', label: '那条路 · 对话框正文：2024.08 抖音开播', text: '过了八个多月，她在抖音又开播了。点下开播的时候，「突然有种全身通电的感觉」。' },
    { id: 'home-stop-maple', group: '首页 · 顶部', label: '那条路 · 对话框正文：2026.08 回冒险岛', text: '小时候养不起两个号，姐弟俩挤一个。这么多年以后，又是两个人玩一个号。' },
    { id: 'home-stop-dazhou-title', group: '首页 · 顶部', label: '那条路 · 对话框标题：2017.07 大周', text: '大周，第三季开服。' },
    { id: 'home-walk-plate-name', group: '首页 · 顶部', label: '那条路 · 156277 门边悬着的门牌，第一块', text: '女流' },
    { id: 'home-walk-plate-taken', group: '首页 · 顶部', label: '那条路 · 门牌，第二块', text: '已被占用' },
    { id: 'home-walk-plate-66', group: '首页 · 顶部', label: '那条路 · 门牌，第三块', text: '女流66' },
    { id: 'home-walk-name-eric', group: '首页 · 顶部', label: '那条路 · 玩偶狗脚下的名字', text: '艾瑞克' },
    { id: 'home-walk-two', group: '首页 · 顶部', label: '那条路 · 分屏电视上的牌子（拿游戏名开的玩笑）', text: '余生请与我一起双人成行' },
    { id: 'home-walk-phone', group: '首页 · 顶部', label: '那条路 · 电话上的牌子', text: '聊10块钱的' },
    { id: 'home-walk-name-tutor', group: '首页 · 顶部', label: '那条路 · 导师脚下的名字', text: '导师' },
    { id: 'home-walk-say-recommend', group: '首页 · 顶部', label: '那条路 · 导师说的那一句', text: '我推荐你读...' },
    { id: 'home-walk-book-1', group: '首页 · 顶部', label: '那条路 · 点开第一本书', text: '《百年孤独》' },
    { id: 'home-walk-book-2', group: '首页 · 顶部', label: '那条路 · 点开第二本书', text: '《城市发展史》' },
    { id: 'home-walk-book-3', group: '首页 · 顶部', label: '那条路 · 点开第三本书', text: '《美国大城市的死与生》' },
    { id: 'home-walk-rank-mop', group: '首页 · 顶部', label: '那条路 · 外号架子，第一块', text: '奥克拖把' },
    { id: 'home-walk-rank-jinyue', group: '首页 · 顶部', label: '那条路 · 外号架子，第二块', text: '金悦' },
    { id: 'home-walk-builder', group: '首页 · 顶部', label: '那条路 · 勇者斗恶龙：建造者，她给角色起的名字', text: '史学生肉' },
    { id: 'home-walk-pili', group: '首页 · 顶部', label: '那条路 · 《寻找霹雳侠》的牌子', text: '寻找霹雳侠' },
    { id: 'home-walk-pili-ask', group: '首页 · 顶部', label: '那条路 · 《寻找霹雳侠》牌子上的题目', text: '“闭月”是哪一位？' },
    { id: 'home-walk-answer-a', group: '首页 · 顶部', label: '那条路 · 那道题的答案 A', text: '王昭君' },
    { id: 'home-walk-answer-b', group: '首页 · 顶部', label: '那条路 · 那道题的答案 B（对的）', text: '貂蝉' },
    { id: 'home-walk-answer-c', group: '首页 · 顶部', label: '那条路 · 那道题的答案 C', text: '杨贵妃' },
    { id: 'home-walk-answer-d', group: '首页 · 顶部', label: '那条路 · 那道题的答案 D', text: '西施' },
    { id: 'home-walk-say-quiz-sure', group: '首页 · 顶部', label: '那条路 · 《寻找霹雳侠》，刚见到壮壮，她说的', text: '以我答题的能力，你不会受到惩罚的。' },
    { id: 'home-walk-say-quiz-promised', group: '首页 · 顶部', label: '那条路 · 《寻找霹雳侠》，答错第一次，壮壮说的', text: '来的时候不是这么说的。' },
    { id: 'home-walk-say-quiz-brother', group: '首页 · 顶部', label: '那条路 · 《寻找霹雳侠》，答错第二次，壮壮说的', text: '姐，你弟弟长这么大不容易。' },
    { id: 'home-walk-say-quiz-dropped', group: '首页 · 顶部', label: '那条路 · 《寻找霹雳侠》，答错第三次，壮壮说的', text: '小时候还被你摔过。' },
    { id: 'home-walk-say-quiz-trust', group: '首页 · 顶部', label: '那条路 · 《寻找霹雳侠》，答错第一次，她回的', text: '放心吧，相信你姐。' },
    { id: 'home-walk-say-quiz-talk', group: '首页 · 顶部', label: '那条路 · 《寻找霹雳侠》，刚见到壮壮，他说的', text: '姐，你不是说这是一个谈心节目吗？' },
    { id: 'home-walk-say-quiz-brain', group: '首页 · 顶部', label: '那条路 · 《寻找霹雳侠》，答对了，壮壮说的', text: '你是大周国的大脑，我是大周国的肌肉。' },
    { id: 'home-walk-name-liang', group: '首页 · 顶部', label: '那条路 · 大梁脚下的名字', text: '大梁' },
    { id: 'home-walk-name-kai', group: '首页 · 顶部', label: '那条路 · 凯源脚下的名字', text: '凯源' },
    { id: 'home-walk-citizen-bai', group: '首页 · 顶部', label: '那条路 · 大周水友，塔上那位', text: '小白' },
    { id: 'home-walk-citizen-k', group: '首页 · 顶部', label: '那条路 · 大周水友，地上那位', text: 'K神' },
    { id: 'home-walk-citizen-chu', group: '首页 · 顶部', label: '那条路 · 大周宿舍，1 号床', text: '阿处' },
    { id: 'home-walk-citizen-cat', group: '首页 · 顶部', label: '那条路 · 大周宿舍，2 号床', text: '老猫' },
    { id: 'home-walk-citizen-long', group: '首页 · 顶部', label: '那条路 · 大周宿舍，3 号床', text: '小龙' },
    { id: 'home-walk-citizen-fish', group: '首页 · 顶部', label: '那条路 · 大周宿舍，5 号床', text: '大神' },
    { id: 'home-walk-citizen-bed', group: '首页 · 顶部', label: '那条路 · 大周宿舍，小白床头的牌子', text: '小白卧榻' },
    { id: 'home-walk-nasdaq', group: '首页 · 顶部', label: '那条路 · 敲钟台的牌子', text: '纳斯达克' },
    { id: 'home-walk-nasdaq-code', group: '首页 · 顶部', label: '那条路 · 敲钟台上的字', text: 'DOYU' },
    { id: 'home-walk-letter-strong', group: '首页 · 顶部', label: '那条路 · 心灵砒霜的来信，第一行', text: '大力士' },
    { id: 'home-walk-letter-chicken', group: '首页 · 顶部', label: '那条路 · 心灵砒霜的来信，第二行', text: '原味鸡' },
    { id: 'home-walk-letter-nature', group: '首页 · 顶部', label: '那条路 · 心灵砒霜的来信，第三行', text: '感谢大自然的馈赠……' },
    { id: 'home-walk-rank-chip', group: '首页 · 顶部', label: '那条路 · 外号架子，第三块', text: '半导体之父' },
    { id: 'home-walk-rank-brother', group: '首页 · 顶部', label: '那条路 · 壮壮在枫树下加入以后，她头顶的名字', text: '弟弟真棒' },
    { id: 'home-walk-say-meow', group: '首页 · 顶部', label: '那条路 · 小涡被点到时', text: '喵' },
    { id: 'home-walk-name-dr', group: '首页 · 顶部', label: '那条路 · 大夫脚下的名字', text: '大夫' },
    { id: 'home-walk-roof-hospital', group: '首页 · 顶部', label: '那条路 · 第一家医院楼顶的字', text: '医院' },
    { id: 'home-trip-ocarina-body', group: '首页 · 时光机', label: '2026.11 时之笛 · 正文', text: '发售当天就开播，一连播了好几天。' },
    { id: 'home-trip-postpartum-body', group: '首页 · 时光机', label: '2025.11 产后首播 · 正文', text: '从这天起，直播间里多了一个当妈的，和一个当舅舅的。' },
    { id: 'home-trip-split-body', group: '首页 · 时光机', label: '2025.03 双影奇境 · 正文', text: '双人游戏，两个人一起打通了。' },
    { id: 'home-trip-wukong-body', group: '首页 · 时光机', label: '2024.08 黑神话 · 正文', text: '回来才第三天，它就发售了。她一路打到了白金。' },
    { id: 'home-trip-pikachu-body', group: '首页 · 时光机', label: '2022.10 生日 · 正文', text: '今年过生日的，是一只皮卡丘。' },
    { id: 'home-trip-warm-body', group: '首页 · 时光机', label: '2022.01 暖风 · 正文', text: '七周年，她把《暖风》重新填了词，唱给大家听。' },
    { id: 'home-trip-kuanian-body', group: '首页 · 时光机', label: '2020.12 跨年 · 正文', text: '2020 年的最后一晚，她抱着一个会发光的气球唱歌。' },
    { id: 'home-trip-morimi-body', group: '首页 · 时光机', label: '2017.06 京都 · 正文', text: '她飞到京都，采访了写《四叠半神话大系》的人，全程开着直播。' },
    { id: 'home-trip-dash-body', group: '首页 · 时光机', label: '2017.02 几何冲刺 · 正文', text: '从前一年夏天撞到现在，一晚上接一晚上，终于过了。' },
    { id: 'home-trip-binge-body', group: '首页 · 时光机', label: '2010.06 变态人生大冒险 · 正文', text: '很多人是从这支视频认识她的。' },
    { id: 'home-trip-school-body', group: '首页 · 时光机', label: '2007.01 清华 · 正文', text: '没画完的图，马上要交的作业，还有那个传了半天、压缩不好的视频。' },
    { id: 'home-trip-maple-body', group: '首页 · 时光机', label: '小时候的《冒险岛》 · 正文', text: '爸爸不让玩，姐弟俩就轮流站岗：一个打怪，一个望风。后来再说起来，还是那句，「那多开心呀」。' },
    { id: 'home-trip-maple-say', group: '首页 · 时光机', label: '小时候的《冒险岛》 · 画面里她最后说的一句（空格处换行，每行最多十个字）', text: '站岗这段 掐了别播' },
    { id: 'home-trip-nes', group: '首页 · 时光机', label: '小霸王 · 标题', text: '小霸王的通宵' },
    { id: 'home-trip-nes-body', group: '首页 · 时光机', label: '小霸王 · 正文', text: '爸爸抱回来一台小霸王，妈妈嫌他不攒钱，吵了一架。吵完，两个人玩了个通宵，第二天眼睛红得像兔子。' },
    { id: 'home-hill-meow-cat', group: '首页 · 时光机', label: '夜空 · 朵朵一指，小涡叫的', text: '喵' },
    { id: 'home-hill-meow-her', group: '首页 · 时光机', label: '夜空 · 她跟着学的猫叫', text: '喵～' },
    { id: 'home-hill-brush', group: '首页 · 时光机', label: '夜空 · 待久了，她头顶冒出来的一句', text: '睡觉之前记得刷牙。' },
    { id: 'home-tv-title', group: '首页 · 老电视', label: '标题', text: '这么多个日夜' },
    { id: 'home-tv-line', group: '首页 · 老电视', label: '标题下面的一句', text: '从 2010 年的第一支视频到现在，剪成了九分多钟。' },
    { id: 'home-tv-on', group: '首页 · 老电视', label: '屏幕上的按钮', text: '打开电视' },
    { id: 'home-tv-off', group: '首页 · 老电视', label: '关掉的按钮', text: '关掉' },
    { id: 'home-tv-hd', group: '首页 · 老电视', label: '去原站看的按钮', text: '去 B 站看高清' },
    { id: 'home-walk-trophy-kind', group: '首页 · 白金奖杯', label: '东西都找齐以后：奖杯的种类', text: '白金奖杯' },
    { id: 'home-walk-trophy-name', group: '首页 · 白金奖杯', label: '奖杯的名字', text: '大周子民' },
    { id: 'home-walk-trophy-line', group: '首页 · 白金奖杯', label: '奖杯下面的一句', text: '一路上的东西，你都找齐了。' },
    { id: 'home-walk-trophy-keep', group: '首页 · 白金奖杯', label: '收下的按钮', text: '收下' },
    { id: 'home-walk-drawer', group: '首页 · 时光机', label: '路尽头那张书桌：主按钮上的字', text: '拉开抽屉' },
    { id: 'home-trip-label', group: '首页 · 时光机', label: '时光隧道（读屏用）', text: '时光隧道' },
    { id: 'home-trip-forward', group: '首页 · 时光机', label: '隧道里往前的按钮', text: '往前飞' },
    { id: 'home-trip-back', group: '首页 · 时光机', label: '隧道里往回的按钮', text: '往回倒' },
    { id: 'home-trip-slime', group: '首页 · 时光机', label: '碰到第一只史莱姆时的提示', text: '点一下史莱姆，带它一起走' },
    { id: 'home-trip-sign-pants', group: '首页 · 时光机', label: '山寨台标：穿裤子的那家', text: '优裤' },
    { id: 'home-trip-sign-fish', group: '首页 · 时光机', label: '山寨台标：戴拳套的鱼', text: '逗鱼' },
    { id: 'home-trip-sign-note', group: '首页 · 时光机', label: '山寨台标：跳舞的音符', text: '抖一抖' },
    { id: 'home-trip-wedding', group: '首页 · 时光机', label: '2022.11 婚礼 · 标题', text: '办完婚礼回来了' },
    { id: 'home-trip-wedding-body', group: '首页 · 时光机', label: '2022.11 婚礼 · 正文', text: '回来开播那天，和大家一张一张看返图。' },
    { id: 'home-trip-dance', group: '首页 · 时光机', label: '2019.06 跳舞 · 标题', text: '《泉水叮咚》' },
    { id: 'home-trip-dance-body', group: '首页 · 时光机', label: '2019.06 跳舞 · 正文', text: '晚上的马路边，三个人一起跳。' },
    { id: 'home-trip-2018-body', group: '首页 · 时光机', label: '2018.01 三周年 · 正文', text: '三周年那晚，她坐下来弹琴。' },
    { id: 'home-trip-2017-body', group: '首页 · 时光机', label: '2017.10 生日 · 正文', text: '生日直播办成了一场歌会，爸爸也来了。' },
    { id: 'home-trip-723-line', group: '首页 · 时光机', label: '723 · 正文', text: '你跑屁呀，是不是男人！我还以为他多牛逼呢。' },
    { id: 'home-trip-say-postpartum-1', group: '首页 · 时光机', label: '屏幕字幕 · 2025.11 产后首播 1（空格处换行，每行最多十个字）', text: '我老紧张了' },
    { id: 'home-trip-say-postpartum-2', group: '首页 · 时光机', label: '屏幕字幕 · 2025.11 产后首播 2（空格处换行，每行最多十个字）', text: '我怎么感觉 比第一天直播还紧张' },
    { id: 'home-trip-say-split-1', group: '首页 · 时光机', label: '屏幕字幕 · 2025.03 双影奇境 1（空格处换行，每行最多十个字）', text: '耶！我们是冠军！' },
    { id: 'home-trip-say-wukong-1', group: '首页 · 时光机', label: '屏幕字幕 · 2024.08 黑神话 1（空格处换行，每行最多十个字）', text: '咱们毕竟不是孙悟空， 咱们是天命人' },
    { id: 'home-trip-say-eight-1', group: '首页 · 时光机', label: '屏幕字幕 · 2023.01 八周年 1（空格处换行，每行最多十个字）', text: '八周年， 也是大伙的八周年' },
    { id: 'home-trip-say-eight-2', group: '首页 · 时光机', label: '屏幕字幕 · 2023.01 八周年 2（空格处换行，每行最多十个字）', text: '这八年时间过得太快了' },
    { id: 'home-trip-say-wedding-1', group: '首页 · 时光机', label: '屏幕字幕 · 2022.11 婚礼 1（空格处换行，每行最多十个字）', text: '我爸把手交给炮炮之后 就由他来撑伞了' },
    { id: 'home-trip-say-723-game', group: '首页 · 时光机', label: '屏幕字幕 · 2021.07 723，开头打出来的游戏名（空格处换行，每行最多十个字）', text: '《永劫无间》' },
    { id: 'home-trip-say-723-run', group: '首页 · 时光机', label: '屏幕字幕 · 2021.07 723 1（空格处换行，每行最多十个字）', text: '你跑屁呀' },
    { id: 'home-trip-say-723-man', group: '首页 · 时光机', label: '屏幕字幕 · 2021.07 723 2（空格处换行，每行最多十个字）', text: '是不是男人！' },
    { id: 'home-trip-say-723-boast', group: '首页 · 时光机', label: '屏幕字幕 · 2021.07 723 3（空格处换行，每行最多十个字）', text: '我还以为他多牛逼呢' },
    { id: 'home-trip-say-piano-1', group: '首页 · 时光机', label: '屏幕字幕 · 2018.01 三周年 1（空格处换行，每行最多十个字）', text: '我只记得一部分' },
    { id: 'home-trip-say-piano-2', group: '首页 · 时光机', label: '屏幕字幕 · 2018.01 三周年 2（空格处换行，每行最多十个字）', text: '我都四五年 没碰过钢琴了' },
    { id: 'home-trip-say-dad-1', group: '首页 · 时光机', label: '屏幕字幕 · 2017.10 生日，爸爸说的 1（空格处换行，每行最多十个字）', text: '谢谢观众啊， 谢谢水友' },
    { id: 'home-trip-say-dad-2', group: '首页 · 时光机', label: '屏幕字幕 · 2017.10 生日，爸爸说的 2（空格处换行，每行最多十个字）', text: '对我女儿 这两年来的支持' },
    { id: 'home-trip-say-dad-3', group: '首页 · 时光机', label: '屏幕字幕 · 2017.10 生日，爸爸说的 3（空格处换行，每行最多十个字）', text: '希望你们以后 一如既往地支持66' },
    { id: 'home-trip-say-binge-1', group: '首页 · 时光机', label: '屏幕字幕 · 2010.06 变态人生大冒险 1（空格处换行，每行最多十个字）', text: '你走吧，我下来' },
    { id: 'home-trip-say-binge-2', group: '首页 · 时光机', label: '屏幕字幕 · 2010.06 变态人生大冒险 2（空格处换行，每行最多十个字）', text: '诶，果然有路 哈哈，果然有路' },
    { id: 'home-trip-leave', group: '首页 · 时光机', label: '回到外面那条路的按钮', text: '回到路上' },
    { id: 'home-trip-down', group: '首页 · 时光机', label: '出口最下面的箭头（读屏用）', text: '往下看' },
    { id: 'home-trip-again', group: '首页 · 时光机', label: '从头再走的按钮', text: '再走一遍' },
    { id: 'home-walk-say-bye', group: '首页 · 顶部', label: '那条路 · 熄灯那晚她说的话', text: 'see you around~' },
    { id: 'home-live-alert-lead', group: '首页 · 顶部', label: '开播提醒 · 输入框上方一句', text: '下次开播，发一封信告诉你。' },
    { id: 'home-search-link', group: '首页 · 顶部', label: '右上角链接', text: '搜一场你记得的 →' },
    { id: 'home-highlights-pishuang-title', group: '首页 · 直播间梗', label: '心灵砒霜分类 · 系列卡标题', text: '那些星期日，心灵砒霜准时开场' },
    { id: 'home-highlights-pishuang-desc', group: '首页 · 直播间梗', label: '心灵砒霜分类 · 系列卡说明', text: '从早期节目到后来留下的名场面，沿着档案里的真实录像往回看。' },
    { id: 'home-highlights-pishuang-link', group: '首页 · 直播间梗', label: '心灵砒霜分类 · 系列卡链接', text: '查看心灵砒霜系列' },
    { id: 'home-highlights-minecraft-title', group: '首页 · 直播间梗', label: '游戏梗分类 · 系列卡标题', text: '《我的世界》里的大周记忆' },
    { id: 'home-highlights-minecraft-desc', group: '首页 · 直播间梗', label: '游戏梗分类 · 系列卡说明', text: '大周从这里长出来。看看这个系列里保存下来的直播与视频。' },
    { id: 'home-highlights-minecraft-link', group: '首页 · 直播间梗', label: '游戏梗分类 · 系列卡链接', text: '进入我的世界系列' },
    { id: 'home-highlights-play', group: '首页 · 直播间梗', label: '展开后的播放按钮', text: '打开播放' },
    { id: 'home-highlights-invite-title', group: '首页 · 直播间梗', label: '梗墙末尾 · 邀请标题', text: '你记得的梗，这里还没有？' },
    { id: 'home-highlights-invite-body', group: '首页 · 直播间梗', label: '梗墙末尾 · 邀请说明', text: '这一整面墙是靠大家一起想起来的。记得是哪场、几分几秒最好，只记得个大概也可以先说一声。' },
    { id: 'home-meme-open', group: '首页 · 投稿一个梗', label: '展开按钮', text: '说一个' },
    { id: 'home-meme-name-label', group: '首页 · 投稿一个梗', label: '称呼 · 标签', text: '怎么称呼你' },
    { id: 'home-meme-name-placeholder', group: '首页 · 投稿一个梗', label: '称呼 · 占位提示', text: '留个 ID 就行' },
    { id: 'home-meme-body-label', group: '首页 · 投稿一个梗', label: '正文 · 标签', text: '说说这个梗' },
    { id: 'home-meme-body-placeholder', group: '首页 · 投稿一个梗', label: '正文 · 占位提示', text: '简单说明一下这个梗/名场面是什么。如果知道是哪场直播、几分几秒，写出来最好——越精确越容易核实，比如「2024-05-01 直播，1:23:45 左右」。' },
    { id: 'home-meme-success', group: '首页 · 投稿一个梗', label: '提交成功', text: '收到，谢谢。我会看看能不能收进直播间梗里。' },
    { id: 'home-meme-disabled', group: '首页 · 投稿一个梗', label: '投稿关闭时', text: '投稿功能暂未开放。' },
    { id: 'home-meme-submit', group: '首页 · 投稿一个梗', label: '提交按钮', text: '提交' },
    { id: 'home-meme-again', group: '首页 · 投稿一个梗', label: '提交后再来一条', text: '再投一个' },
    { id: 'home-random-title', group: '首页 · 记忆盒', label: '随机记忆 · 标题', text: '随便回到一个晚上。' },
    { id: 'home-random-body', group: '首页 · 记忆盒', label: '随机记忆 · 说明', vars: ['total'], text: '档案里有 {total} 个「值得回去」的晚上——有画面、有游戏、有栏目。抽一个，回去看看那天发生了什么。' },
    { id: 'home-random-action', group: '首页 · 记忆盒', label: '随机记忆 · 按钮', text: '回到一个晚上' },
    { id: 'home-random-open', group: '首页 · 记忆盒', label: '随机记忆 · 抽中后的链接', text: '打开这一晚 →' },
    { id: 'home-today-title', group: '首页 · 记忆盒', label: '历史上的今天 · 标题', vars: ['year'], text: '这一天，最早能回到 {year} 年。' },
    { id: 'home-today-empty', group: '首页 · 记忆盒', label: '历史上的今天 · 这一天没有记录时', text: '这一天，档案里暂时没有记录。' },
    { id: 'home-games-all', group: '首页 · 玩过的游戏', label: '右侧链接', text: '全部游戏 →' },
    { id: 'home-stats-gap', group: '首页 · 三段日子', label: '缺口年份那一句', vars: ['years'], text: '{years} 年在档案里是留白——缺口不是错误，是还没有被找回来的部分。' },
    { id: 'home-stats-archive', group: '首页 · 三段日子', label: '底部按钮', text: '去录播室，找你记得的那一天' },
    { id: 'trail-resume', group: '足迹', label: '「接着上次」浮条的小标', text: '接着上次' },
    { id: 'trail-empty', group: '足迹', label: '数据页 · 还没翻过任何一条时', text: '你还没在这个站点开过什么。随便翻一条，这里就会记下来——只记在你自己的浏览器里。' },
    { id: 'trail-summary', group: '足迹', label: '数据页 · 翻过多少条', vars: ['count'], text: '你在这个站点开过 {count} 条' },
    { id: 'trail-summary-watched', group: '足迹', label: '数据页 · 其中点开看过多少（接在上一句后面）', vars: ['count'], text: '，其中 {count} 条真的点开去看了' },
    { id: 'trail-summary-earliest', group: '足迹', label: '数据页 · 最早一条（接在上一句后面）', vars: ['year'], text: '；最早的一条是 {year} 年那场' },
    { id: 'trail-privacy', group: '足迹', label: '数据页 · 隐私说明', text: '这些只存在你这台设备的浏览器里，不会上传，我也看不到。换个设备或者清了浏览器数据就没了。' },
    { id: 'stats-archive-link', group: '数据页', label: '右上角链接', text: '去录播室逐条查看 →' },
    { id: 'stats-observation-label', group: '数据页', label: '每节末尾「观察」的小标', text: '观察 ·' },
    { id: 'stats-popular-legend', group: '数据页', label: '水友们最爱点开 · 图例说明', text: '站内点开一次算一次，从建站起一路累计到现在 · 同一个人反复点开会重复计入，所以这是「被点开的次数」，不是「多少人看过」' },
    { id: 'stats-popular-empty', group: '数据页', label: '水友们最爱点开 · 还没有点击时', text: '还没有累计到点击。等有人在站内点开条目、游戏、节目或照片之后，这里会按次数排出前十。' },
    { id: 'stats-related-footage-order-hint', group: '数据页', label: '游戏相关录像时长 · 排序说明', text: '按已归属的相关录像时长从长到短排列，包含聊天和休息，未拆分的时长不计入排名。' },
    { id: 'stats-eras-chart-title', group: '数据页', label: '时代变化 · 柱状图标题', text: '一年一根柱子，颜色就是当时的主场' },
    { id: 'stats-eras-summary', group: '数据页', label: '时代变化 · 观察', vars: ['douyuLast', 'douyinFirst'], text: '视频时期靠录像，斗鱼时期靠直播。斗鱼最后一场停在 {douyuLast}，抖音第一场是 {douyinFirst}；' },
    { id: 'stats-eras-interim', group: '数据页', label: '时代变化 · 观察（过渡期有 B 站场次时接在后面）', vars: ['count'], text: '中间隔了大半年，但那段时间并不是空的——档案里还留着 {count} 场 B 站的夜话和话疗。' },
    { id: 'stats-eras-interim-none', group: '数据页', label: '时代变化 · 观察（过渡期没有记录时接在后面）', text: '中间隔了大半年。' },
    { id: 'stats-gaps-legend', group: '数据页', label: '档案空白 · 图例说明', text: '一格一个月 · 亮起来＝档案里有记录，空格＝还没有找到任何录像。空格不代表那个月没播。' },
    { id: 'stats-gaps-ask', group: '数据页', label: '档案空白 · 观察（{link} 是下一条的链接）', vars: ['link'], text: '手上有对应时间的录播、切片或者原视频链接，可以从{link}告诉我，这张图就会少一块空白。' },
    { id: 'stats-gaps-ask-link', group: '数据页', label: '档案空白 · 观察里的链接文字', text: '联系页' },
    { id: 'stats-coverage-blank-label', group: '数据页 · 档案空白图', label: '左格 · 小标', text: '空白月份' },
    { id: 'stats-coverage-blank-unit', group: '数据页 · 档案空白图', label: '左格 · 数字后面', text: '个月没有任何记录' },
    { id: 'stats-coverage-explained-label', group: '数据页 · 档案空白图', label: '右格 · 小标', text: '已经查清原因' },
    { id: 'stats-coverage-explained-unit', group: '数据页 · 档案空白图', label: '右格 · 数字后面', vars: ['pending'], text: '个有说明 · {pending} 个待查' },
    { id: 'stats-coverage-missing-label', group: '数据页 · 档案空白图', label: '第三格 · 小标', text: '确认找不到录像' },
    { id: 'stats-coverage-missing-unit', group: '数据页 · 档案空白图', label: '第三格 · 数字后面', text: '场确认开播、没有公开录像' },
    { id: 'stats-coverage-missing-list-title', group: '数据页 · 档案空白图', label: '找不到录像清单 · 标题', text: '这几场确认播过，但还没有找到录像' },
    { id: 'stats-coverage-missing-list-hint', group: '数据页 · 档案空白图', label: '找不到录像清单 · 说明', text: '开播日期有旁证，只是没有任何可看的录像。手上有的话，从联系页告诉我们。' },
    { id: 'stats-coverage-missing-more', group: '数据页 · 档案空白图', label: '找不到录像清单 · 展开', vars: ['count'], text: '还有 {count} 场' },
    { id: 'stats-coverage-grid-title', group: '数据页 · 档案空白图', label: '展开后的标题', vars: ['from', 'to'], text: '{from} — {to}，一格一个月' },
    { id: 'stats-coverage-legend-less', group: '数据页 · 档案空白图', label: '图例 · 少', text: '少' },
    { id: 'stats-coverage-legend-more', group: '数据页 · 档案空白图', label: '图例 · 多', text: '多' },
    { id: 'stats-coverage-legend-blank', group: '数据页 · 档案空白图', label: '图例 · 空白待查', text: '空白待查' },
    { id: 'stats-coverage-legend-known', group: '数据页 · 档案空白图', label: '图例 · 空白已知原因', text: '空白已知原因' },
    { id: 'stats-coverage-legend-color', group: '数据页 · 档案空白图', label: '图例 · 颜色说明', text: '颜色＝当时的平台时期' },
    { id: 'stats-coverage-missing-lead', group: '数据页 · 档案空白图', label: '另外还缺 · 开头', text: '另外还缺：' },
    { id: 'stats-coverage-missing-duration', group: '数据页 · 档案空白图', label: '另外还缺 · 没有时长', vars: ['count'], text: '{count} 条没有可核对时长' },
    { id: 'stats-coverage-missing-dead', group: '数据页 · 档案空白图', label: '另外还缺 · 来源全失效', vars: ['count'], text: '{count} 条来源已全部失效' },
    { id: 'stats-coverage-missing-nosource', group: '数据页 · 档案空白图', label: '另外还缺 · 没有来源', vars: ['count'], text: '{count} 条没有来源链接' },
    { id: 'stats-coverage-notes-title', group: '数据页 · 档案空白图', label: '缺口说明 · 标题', text: '这些空白是怎么回事' },
    { id: 'stats-coverage-notes-sub', group: '数据页 · 档案空白图', label: '缺口说明 · 右侧小字', text: '事实与推测分开写' },
    { id: 'stats-coverage-badge-gap', group: '数据页 · 档案空白图', label: '缺口说明 · 「还在找」标签', text: '还在找' },
    { id: 'stats-coverage-badge-known', group: '数据页 · 档案空白图', label: '缺口说明 · 「已知原因」标签', text: '已知原因' },
    { id: 'stats-coverage-guess-toggle', group: '数据页 · 档案空白图', label: '缺口说明 · 展开推测的按钮', text: '推测与所需证据' },
    { id: 'stats-coverage-guess-label', group: '数据页 · 档案空白图', label: '缺口说明 · 「推测」小标', text: '推测 ·' },
    { id: 'stats-coverage-wanted', group: '数据页 · 档案空白图', label: '缺口说明 · 所需证据', vars: ['wanted'], text: '最有用的证据：{wanted}' },
    { id: 'stats-coverage-worst-title', group: '数据页 · 档案空白图', label: '空得最多的年份 · 标题', text: '空得最多的年份' },
    { id: 'stats-coverage-hover-hint', group: '数据页 · 档案空白图', label: '悬停读数 · 还没指到格子时', text: '移到格子上看这个月的数字' },
    { id: 'gallery-chronicle-link', group: '画廊', label: '右上角链接', text: '去大事件 →' },
    { id: 'gallery-summary', group: '画廊', label: '页头下方的一句', vars: ['featured', 'all', 'live', 'from', 'to'], text: '{featured} 张纪念节点，{all} 张全量影像，{live} 张视频与直播画面，跨 {from}–{to} 年。' },
    { id: 'gallery-tab-featured', group: '画廊', label: '切换 · 纪念版', vars: ['count'], text: '纪念版 · {count}' },
    { id: 'gallery-tab-all', group: '画廊', label: '切换 · 全量版', vars: ['count'], text: '全量版 · {count}' },
    { id: 'gallery-tab-live', group: '画廊', label: '切换 · 超级大合集', vars: ['count'], text: '全直播合集 · {count}' },
    { id: 'gallery-live-intro', group: '画廊', label: '超级大合集 · 图墙上方的一句说明', vars: ['count', 'from', 'to'], text: '从 {from} 到 {to}，视频时代的每一支视频、此后的每一场直播，各取一帧，一共 {count} 张，按时间排成一整面墙。不挑好看的，只看那天在干什么；悬停或轻点一格看是哪一天。' },
    { id: 'gallery-live-note', group: '画廊', label: '超级大合集 · 图墙下方的注脚', text: '直播取录像中段的画面，截不到的用录像封面代替；视频时代的投稿用视频封面。连封面都没有的不收进来。' },
    { id: 'gallery-search-placeholder', group: '画廊', label: '搜索框里的提示', vars: ['count'], text: '搜索标题、日期或备注 · 共 {count} 张' },
    { id: 'gallery-random', group: '画廊', label: '随机按钮', text: '随便翻一张 ↯' },
    { id: 'gallery-year-undated', group: '画廊', label: '年份还没核实的那一组', text: '还没核实出拍摄年份' },
    { id: 'gallery-year-link', group: '画廊', label: '每一年右侧的链接', text: '这一年的大事件 →' },
    { id: 'gallery-empty', group: '画廊', label: '筛不出结果时', text: '没有符合的画面。' },
    { id: 'gallery-untitled', group: '画廊', label: '照片还没有标题时', text: '标题待命名' },
    { id: 'gallery-source-link', group: '画廊', label: '打开照片来源的链接', text: '查看公开来源' },
    { id: 'gallery-lightbox-day-entry', group: '画廊', label: '大图下方 · 同一天有一场直播时的入口', text: '这一天的直播 →' },
    { id: 'gallery-lightbox-day-entries', group: '画廊', label: '大图下方 · 同一天有几场直播时的入口', vars: ['count'], text: '这一天的 {count} 场直播 →' },
    { id: 'gallery-wanted-title', group: '画廊', label: '底部征集 · 标题', text: '还在找这些' },
    { id: 'gallery-wanted-body', group: '画廊', label: '底部征集 · 正文（一行一段）', text: '这些年留下过很多周年贺图、生日作品、水友创作和直播间里的纪念画面。其中一些如今只剩预览图、转发记录，或者已经失效的原始链接。\n如果你手里还保存着这些年的周年图片、各部祝福、生日作品、老截图，或者知道它们最早的出处，欢迎把线索发给我。' },
    { id: 'gallery-wanted-note', group: '画廊', label: '底部征集 · 强调的一句', text: '如果能同时提供年份、作者、原图或原始链接，会特别有帮助。' },
    { id: 'gallery-wanted-cta', group: '画廊', label: '底部征集 · 链接', text: '提供线索 →' },
    { id: 'gallery-submit-teaser', group: '画廊', label: '页头附近的投稿指引', text: '手里还留着周年图、生日贺图、老照片？欢迎投稿给我们 →' },
    { id: 'gallery-boost-hint', group: '画廊', label: '「整齐」模式的点赞提示', text: '点赞靠前的照片会放大显示' },
    { id: 'gallery-mosaic-tab', group: '画廊 · 拼图', label: '版本标签行最右端的拼图图标（不写字）的无障碍名称', text: '拼图看全直播合集' },
    { id: 'gallery-mosaic-section-label', group: '画廊 · 拼图', label: '拼图模块整体的无障碍名称', text: '拼图' },
    { id: 'gallery-mosaic-label', group: '画廊 · 拼图', label: '拼图画面的无障碍名称', vars: ['name'], text: '用档案封面和画廊照片拼成的「{name}」' },
    { id: 'gallery-mosaic-count', group: '画廊 · 拼图', label: '拼图下方 · 收录数（视频与直播随拼图涨到全直播合集的条数；照片是画廊照片张数）', vars: ['count', 'photos'], text: '收录 {count} 条视频与直播、{photos} 张照片' },
    { id: 'gallery-mosaic-speed', group: '画廊 · 拼图', label: '拼的过程中 · 倍速按钮的无障碍名称', vars: ['speed'], text: '倍速 {speed}' },
    { id: 'gallery-mosaic-skip', group: '画廊 · 拼图', label: '/mosaic/ 页 · 拼的过程中直接拼完的按钮', text: '直接拼完' },
    { id: 'gallery-mosaic-unsupported', group: '画廊 · 拼图', label: '浏览器不支持时的说明', text: '这个浏览器显示不了拼图。' },
    { id: 'gallery-mosaic-tools', group: '画廊 · 拼图', label: '手机工具条 · 放大镜 / 抓手这一组的无障碍名称', text: '单指的用途' },
    { id: 'gallery-mosaic-tool-lens', group: '画廊 · 拼图', label: '手机工具条 · 放大镜按钮的无障碍名称', text: '放大镜：按住拖动看每一格' },
    { id: 'gallery-mosaic-tool-hand', group: '画廊 · 拼图', label: '手机工具条 · 抓手按钮的无障碍名称', text: '抓手：放大后拖动挪画面' },
    { id: 'gallery-mosaic-zoom-in', group: '画廊 · 拼图', label: '工具条 · 放大按钮的无障碍名称', text: '放大' },
    { id: 'gallery-mosaic-zoom-out', group: '画廊 · 拼图', label: '工具条 · 缩小按钮的无障碍名称', text: '缩小' },
    { id: 'gallery-mosaic-zoom-reset', group: '画廊 · 拼图', label: '工具条 · 适应画面按钮（四角框图标，放大后回到整个字形）的悬停提示与无障碍名称', text: '看整个字形' },
    { id: 'gallery-mosaic-years', group: '画廊 · 拼图', label: '年份筛选这一组的无障碍名称', text: '按年份看' },
    { id: 'gallery-mosaic-year-all', group: '画廊 · 拼图', label: '年份筛选 · 第一颗（看全部）', text: '全部' },
    { id: 'gallery-mosaic-year-any', group: '画廊 · 拼图', label: '年份筛选 · 手机胶囊上没选年份时的字', text: '全部年份' },
    { id: 'gallery-mosaic-year-few', group: '画廊 · 拼图', label: '年份筛选 · 手机胶囊上选了一两年时', vars: ['years'], text: '{years}' },
    { id: 'gallery-mosaic-year-many', group: '画廊 · 拼图', label: '年份筛选 · 手机胶囊上选了三年及以上时', vars: ['first', 'count'], text: '{first} 等 {count} 年' },
    { id: 'gallery-mosaic-year-clear', group: '画廊 · 拼图', label: '年份筛选 · 手机胶囊旁 × 按钮的无障碍名称', text: '清除年份筛选' },
    { id: 'gallery-mosaic-failed', group: '画廊 · 拼图', label: '素材没取到时的说明', text: '拼图暂时没有加载成功。' },
    { id: 'gallery-mosaic-open-wall', group: '画廊 · 拼图', label: '显示不了拼图时 · 回到全直播合集的链接', text: '去看全直播合集' },
    { id: 'gallery-mosaic-kind-live', group: '画廊 · 拼图', label: '预览卡 · 类型：直播', text: '直播' },
    { id: 'gallery-mosaic-kind-video', group: '画廊 · 拼图', label: '预览卡 · 类型：视频', text: '视频' },
    { id: 'gallery-mosaic-kind-photo', group: '画廊 · 拼图', label: '预览卡 · 类型：画廊照片', text: '画廊' },
    { id: 'games-archive-link', group: '游戏厅', label: '右上角链接', text: '去录播室搜一场 →' },
    { id: 'games-summary', group: '游戏厅', label: '页头下方 · 一共多少游戏', vars: ['count'], text: '{count} 个游戏。' },
    { id: 'games-summary-longest', group: '游戏厅', label: '页头下方 · 跨度最长的一款（接在上一句后面）', vars: ['name', 'from', 'to', 'days'], text: '跨得最长的是《{name}》，从 {from} 到 {to}，{days} 天。' },
    { id: 'games-search-placeholder', group: '游戏厅', label: '搜索框里的提示', text: '搜索游戏名或别名…' },
    { id: 'games-search-empty', group: '游戏厅', label: '搜不到时', vars: ['q'], text: '没有匹配「{q}」的游戏。' },
    { id: 'game-back', group: '游戏详情页', label: '右上角返回链接', text: '← 游戏收藏架' },
    { id: 'game-question', group: '游戏详情页', label: '大标题', text: '这款游戏和女流之间，发生过什么？' },
    { id: 'game-summary-sessions', group: '游戏详情页', label: '标题下方的一句（没写专属介绍时）', vars: ['first', 'last', 'sessions'], text: '从 {first} 到 {last}，档案里记下了 {sessions} 场。' },
    { id: 'game-summary-empty', group: '游戏详情页', label: '还没有标记过场次时', vars: ['name'], text: '档案里还没有标记过《{name}》的场次。' },
    { id: 'game-single-summary-date', group: '游戏详情页', label: '只有一场时 · 标题下方的一句', vars: ['date'], text: '只留下一个晚上：{date}。' },
    { id: 'game-single-note', group: '游戏详情页', label: '只有一场时 · 右侧说明', text: '首次就是最后一场——档案里只此一次。' },
    { id: 'game-clip-link', group: '游戏详情页', label: '封面角标（手机上）', text: '观看切片' },
    { id: 'game-together-title', group: '游戏详情页', label: '数据区 · 小标', text: '一起走过的时间' },
    { id: 'game-years-title', group: '游戏详情页', label: '数据区 · 年份分布的小标', text: '年份分布 · 点某一年只看那一年' },
    { id: 'game-sessions-eyebrow', group: '游戏详情页', label: '场次列表 · 小标', text: '这些晚上' },
    { id: 'game-sessions-title', group: '游戏详情页', label: '场次列表 · 标题', text: '档案里的相关场次' },
    { id: 'game-first-session', group: '游戏详情页', label: '场次列表下方 · 从第一场看起', text: '从第一场看起' },
    { id: 'game-chronicle-cta', group: '游戏详情页', label: '场次列表下方的按钮', text: '在大事件里查看全部相关记录' },
    { id: 'game-rec-count', group: '游戏详情页', label: '场次行右侧 · 有片段时的段数', vars: ['count'], text: '{count} 段录像' },
    { id: 'game-rec-whole', group: '游戏详情页', label: '场次行右侧 · 没有片段时', text: '整场录像' },
    { id: 'game-rec-archive', group: '游戏详情页', label: '场次行右侧 · 完整档案链接', text: '完整档案 ↗' },
    { id: 'game-rec-manual-seek', group: '游戏详情页', label: '片段卡片 · 需手动拖动时的提示', vars: ['time'], text: '打开后拖到 {time} 左右' },
    { id: 'game-rec-open', group: '游戏详情页', label: '片段卡片 · 需手动拖动时的按钮', text: '打开录像 ↗' },
    { id: 'game-rec-play', group: '游戏详情页', label: '片段卡片 · 可直接跳转时的按钮', text: '从这里看 ↗' },
    { id: 'game-rec-dead', group: '游戏详情页', label: '片段卡片 · 链接已失效时的按钮', text: '链接已失效 ↗' },
    { id: 'game-rec-aria-play', group: '游戏详情页', label: '片段按钮的无障碍名称 · 可直接跳转', text: '从这里看' },
    { id: 'game-rec-aria-open', group: '游戏详情页', label: '片段按钮的无障碍名称 · 需手动拖动', text: '打开录像后手动拖动' },
    { id: 'game-rec-unscoped', group: '游戏详情页', label: '没有片段时的说明', text: '这一场没有单独切出这款游戏，可以先看整场录像。' },
    { id: 'game-rec-source', group: '游戏详情页', label: '没有片段时 · 来源按钮（只有一个来源时编号留空）', vars: ['index'], text: '整场录像 {index} ↗' },
    { id: 'game-rec-source-dead', group: '游戏详情页', label: '没有片段时 · 来源按钮（链接已失效）', vars: ['index'], text: '整场录像 {index} · 链接已失效 ↗' },
    { id: 'game-rec-no-source', group: '游戏详情页', label: '没有片段时 · 没有任何来源', text: '暂未找到公开录像' },
    { id: 'series-archive-link', group: '节目单', label: '右上角链接', text: '在录播室搜索全部记录 →' },
    { id: 'series-rec-count', group: '节目详情页', label: '分段记录行右侧 · 段数', vars: ['count'], text: '{count} 段录像' },
    { id: 'series-rec-archive', group: '节目详情页', label: '分段记录行右侧 · 完整档案链接', text: '完整档案 ↗' },
    { id: 'series-rec-manual-seek', group: '节目详情页', label: '分段卡片 · 需手动拖动时的提示', vars: ['time'], text: '打开后拖到 {time} 左右' },
    { id: 'series-rec-open', group: '节目详情页', label: '分段卡片 · 需手动拖动时的按钮', text: '打开录像 ↗' },
    { id: 'series-rec-play', group: '节目详情页', label: '分段卡片 · 可直接跳转时的按钮', text: '从这里看 ↗' },
    { id: 'series-rec-dead', group: '节目详情页', label: '分段卡片 · 链接已失效时的按钮', text: '链接已失效 ↗' },
    { id: 'series-rec-aria-play', group: '节目详情页', label: '分段按钮的无障碍名称 · 可直接跳转', text: '从这里看' },
    { id: 'series-rec-aria-open', group: '节目详情页', label: '分段按钮的无障碍名称 · 需手动拖动', text: '打开录像后手动拖动' },
    { id: 'series-pishuang-eyebrow', group: '节目单 · 心灵砒霜特写', label: '小标', text: '周日情感电台 · 斗鱼时期 · 心灵砒霜' },
    { id: 'series-pishuang-title', group: '节目单 · 心灵砒霜特写', label: '大标题', text: '心灵砒霜' },
    { id: 'series-pishuang-span', group: '节目单 · 心灵砒霜特写', label: '年份旁的跨度', vars: ['years'], text: '横跨 {years} 年' },
    { id: 'series-pishuang-first', group: '节目单 · 心灵砒霜特写', label: '右侧引语 · 第一期', vars: ['title'], text: '第一期是「{title}」。' },
    { id: 'series-pishuang-body', group: '节目单 · 心灵砒霜特写', label: '右侧正文', vars: ['count'], text: '游戏暂停，邮件打开，一个星期日。后来，它陆续留下了 {count} 期——有的很长，有的很短，很多个星期日，直播间都会等到这档节目。' },
    { id: 'series-pishuang-cta', group: '节目单 · 心灵砒霜特写', label: '按钮', vars: ['count'], text: '打开心灵砒霜的全部 {count} 期' },
    { id: 'series-group-themed-label', group: '节目单', label: '主题栏目 · 分组名', text: '主题栏目' },
    { id: 'series-group-themed-desc', group: '节目单', label: '主题栏目 · 分组说明', text: '围绕一个故事、玩法或共同主题，在一段时间里连续出现。' },
    { id: 'series-group-video-label', group: '节目单', label: '视频系列 · 分组名', text: '视频系列' },
    { id: 'series-group-video-desc', group: '节目单', label: '视频系列 · 分组说明', text: '直播之前留下的连载解说与完整流程。' },
    { id: 'series-detail-back', group: '节目详情页', label: '右上角返回链接', text: '← 全部节目' },
    { id: 'series-detail-longest', group: '节目详情页', label: '标题下 · 最长一期（场）', vars: ['unit', 'duration'], text: '最长一{unit} {duration}' },
    { id: 'series-detail-first', group: '节目详情页', label: '引语 · 第一期（场）', vars: ['unit', 'title'], text: '第一{unit}：「{title}」' },
    { id: 'series-detail-first-together', group: '节目详情页', label: '引语 · 一起 See（按整场直播归档）', vars: ['title'], text: '目前最早确认的一场：「{title}」' },
    { id: 'series-detail-archive-count', group: '节目详情页', label: '全部记录 · 标题', vars: ['name', 'count', 'unit'], text: '{name} · 档案里的 {count} {unit}' },
    { id: 'chronicle-title', group: '大事件', label: '标题', text: '这些年，一起走过来的路。' },
    { id: 'chronicle-lede', group: '大事件', label: '标题下的说明', text: '从 2010 年那支小游戏解说，到斗鱼156277 的一个个晚上，再到现在的抖音。想翻某一场的录像，去录播室找。' },
    { id: 'chronicle-still-going', group: '大事件', label: '最新一年末尾', text: '这一年还在继续。' },
    { id: 'chronicle-year-empty', group: '大事件', label: '这一年一条记录都没有时', text: '这一年暂时还没找到能确认的记录。' },
    { id: 'chronicle-year-quiet', group: '大事件', label: '这一年没有节点、但有录像时', text: '这一年的录像都在录播室里。' },
    { id: 'chronicle-year-archive', group: '大事件', label: '上一句后面的链接', text: '去录播室看看 →' },
    { id: 'chronicle-open-year', group: '大事件', label: '每一年末尾的按钮', text: '翻开这一年 ▶' },
    { id: 'chronicle-milestone', group: '大事件', label: '重要节点的标记', text: '关键节点' },
    { id: 'chronicle-activity-note', group: '大事件', label: '期数小图右上角的说明', text: '按当前档案收录期数' },
    { id: 'chronicle-footer-hint', group: '大事件', label: '页尾提示（{link} 是下一条的链接）', vars: ['link'], text: '想找具体日期、游戏或来源，可以去 {link}。' },
    { id: 'chronicle-footer-link', group: '大事件', label: '页尾提示里的链接文字', text: '录播室' },
    { id: 'archive-title', group: '录播室', label: '标题', text: '从记得的内容，找到那段时间。' },
    { id: 'archive-lede', group: '录播室', label: '标题下的说明', text: '每个年份和月份都列出真实标题作为线索，不需要先记住准确日期；知道关键词时，也可以直接搜索全部公开记录。' },
    { id: 'archive-live-alert-last', group: '录播室', label: '顶部 · 上次开播（{days} 是天数）', vars: ['days'], text: '上次开播是 {days} 天前' },
    { id: 'archive-live-alert-last-recent', group: '录播室', label: '顶部 · 上次开播不到一天时', text: '上一场直播结束还不到一天' },
    { id: 'archive-live-alert-toggle', group: '录播室', label: '顶部 · 展开开播提醒', text: '下次开播提醒我' },
    { id: 'archive-search-placeholder', group: '录播室', label: '搜索框里的提示', text: '搜标题、游戏、日期…' },
    { id: 'archive-year-clues', group: '录播室', label: '年份区 · 小标', text: '年度线索' },
    { id: 'archive-year-pick', group: '录播室', label: '年份区 · 右侧提示', vars: ['era'], text: '{era} · 选一年看看' },
    { id: 'archive-year-searching', group: '录播室', label: '年份区 · 正在搜索时的提示', text: '正在搜索全部年份' },
    { id: 'archive-month-pick', group: '录播室', label: '月份区 · 说明', text: '选一个月，看看那段时间都在播什么。' },
    { id: 'archive-tags-title-month', group: '录播室', label: '标签筛选 · 标题（按月看时）', text: '这个月都在播什么' },
    { id: 'archive-tags-title-search', group: '录播室', label: '标签筛选 · 标题（搜索结果）', text: '这批结果里都有什么' },
    { id: 'archive-tags-hint', group: '录播室', label: '标签筛选 · 操作提示', text: '点一下只看它，再点一下取消，可以多选' },
    { id: 'archive-empty', group: '录播室', label: '没有符合条件的条目时', text: '这里暂时没有符合条件的条目。' },
    { id: 'archive-empty-search-hint', group: '录播室', label: '搜索没有结果时 · 换个写法的提示', text: '换个叫法试试：游戏的中英文名和常用简称都能搜，日期可以写成 2019.7.9 或 7月9日。' },
    { id: 'archive-tags-empty', group: '录播室', label: '标签筛完一条不剩时', text: '这一批里没有同时满足所选标签的记录。' },
    { id: 'archive-search-limit', group: '录播室', label: '搜索结果太多时', vars: ['count'], text: '仅显示前 {count} 条，请增加关键词继续缩小范围。' },
    { id: 'archive-load-failed-title', group: '录播室', label: '档案加载失败 · 标题', text: '档案数据暂时没有加载成功' },
    { id: 'archive-load-failed-body', group: '录播室', label: '档案加载失败 · 说明', text: '页面已经打开，可以直接重试；其他栏目和背景音乐不会被这次失败卡住。' },
    { id: 'archive-load-retry', group: '录播室', label: '档案加载失败 · 按钮', text: '重新加载档案' },
    { id: 'archive-year-loading', group: '录播室', label: '这一年的记录还在载入时', vars: ['year'], text: '正在载入 {year} 年的记录……' },
    { id: 'archive-all-loading', group: '录播室', label: '搜索时全部年份还在载入、暂无结果时', text: '正在载入全部年份的记录，稍等一下……' },
    { id: 'archive-load-slow-hint', group: '录播室', label: '后台载入没成功 · 提示', text: '网络好像不太顺，刷新页面可以重试。' },
    { id: 'archive-results-partial', group: '录播室', label: '搜索结果 · 其余年份还在载入时的说明', text: '更早或更晚年份的记录还在载入，下面先列出已经到手的；全部到齐后结果会自动补全。' },
    { id: 'archive-results-partial-failed', group: '录播室', label: '搜索结果 · 有一部分没载入成功时（接在上一句后面）', text: '（有一部分没载入成功，刷新页面可以重试。）' },
    { id: 'archive-sheet-partial', group: '录播室', label: '筛选面板 · 其余年份还在载入时（接在「搜索词会跨全部年份生效」后面）', text: '；其余年份还在载入，下方数量会随之补全' },
    { id: 'entry-back', group: '条目页', label: '返回链接', vars: ['year', 'month'], text: '回到 {year} 年 {month} 月' },
    { id: 'entry-same-game-position', group: '条目页', label: '同游戏一栏 · 这是第几场', vars: ['game', 'index', 'total'], text: '{game} · 第 {index} 场，共 {total} 场' },
    { id: 'entry-same-session', group: '条目页', label: '有同场录像时的说明', vars: ['count'], text: '档案里另有 {count} 条被标为同场的录像，它们的链接已并入下面的来源列表。' },
    { id: 'entry-segments-title', group: '条目页 · 观看台', label: '分段 · 标题', text: '这场里在打什么' },
    { id: 'entry-segments-hint-bar', group: '条目页 · 观看台', label: '分段 · 说明（有时长时）', text: '把指针放到色带上可以预读某一段；点一下定位到下面的列表。' },
    { id: 'entry-segments-hint-even', group: '条目页 · 观看台', label: '分段 · 说明（时长未知时）', text: '这场时长未知，色带按段数等分，宽度不代表真实时长。' },
    { id: 'entry-segments-empty', group: '条目页 · 观看台', label: '分段 · 还没录入时', text: '尚未录入分段信息。' },
    { id: 'entry-segments-games', group: '条目页 · 观看台', label: '分段 · 还没录入、但知道游戏时（接在上一句后面）', vars: ['games'], text: '已知涉及：{games}。' },
    { id: 'entry-detail-no-replay', group: '条目页 · 观看台', label: '确认开播、但没有已知公开录像时', text: '直播存在已确认 · 暂未找到公开录像' },
    { id: 'entry-sources-title', group: '条目页 · 观看台', label: '来源 · 标题', text: '在哪儿看' },
    { id: 'entry-sources-hint', group: '条目页 · 观看台', label: '来源 · 说明（多个来源时）', vars: ['count'], text: '{count} 个来源，选中的那个决定所有跳转与上面的封面。' },
    { id: 'entry-sources-empty', group: '条目页 · 观看台', label: '来源 · 一个链接都没有时', text: '还没有可用链接。如果你手上有，欢迎补录。' },
    { id: 'entry-source-open', group: '条目页 · 观看台', label: '来源 · 大按钮', vars: ['source'], text: '在 {source} 打开' },
    { id: 'entry-source-dead', group: '条目页 · 观看台', label: '来源 · 已失效时', text: '这条来源上次检查时已失效，打开可能是 404。' },
    { id: 'entry-source-unchecked', group: '条目页 · 观看台', label: '来源 · 还没核验时', text: '这条来源尚未核验，不保证还能打开。' },
    { id: 'entry-share-segment', group: '条目页 · 分享', label: '复制链接按钮 · 分段 / 章节（无障碍名称与悬停提示）', text: '复制这一段的链接' },
    { id: 'entry-share-source', group: '条目页 · 分享', label: '复制链接按钮 · 来源（无障碍名称与悬停提示）', text: '复制这个来源的链接' },
    { id: 'entry-share-copied', group: '条目页 · 分享', label: '复制成功后的读屏提示', text: '链接已复制' },
    { id: 'entry-share-prompt', group: '条目页 · 分享', label: '浏览器不让写剪贴板时的弹窗提示', text: '复制下面的链接：' },
    { id: 'entry-calib-title', group: '条目页 · 标签纠错', label: '小标', text: '这场的游戏与内容' },
    { id: 'entry-calib-none', group: '条目页 · 标签纠错', label: '还没有任何标签时', text: '这场还没有标游戏或内容标签' },
    { id: 'entry-calib-open-fix', group: '条目页 · 标签纠错', label: '按钮（已经有标签时）', text: '标错了？帮忙纠错' },
    { id: 'entry-calib-open-new', group: '条目页 · 标签纠错', label: '按钮（还没有标签时）', text: '知道这场是什么内容？' },
    { id: 'entry-calib-intro', group: '条目页 · 标签纠错', label: '说明', text: '打开上面的录像看一眼，如果游戏、聊天、户外或节目标签标错了，都可以从同一个入口纠正。拿不准可以选「无法判断」。' },
    { id: 'entry-calib-footnote', group: '条目页 · 标签纠错', label: '提交按钮旁的小字', text: '无需注册；结果只作为人工复核线索。' },
    { id: 'entry-calib-thanks', group: '条目页 · 标签纠错', label: '第一次提交后', text: '收到。你的判断会交给管理员复核，不会自动改写档案。' },
    { id: 'entry-calib-updated', group: '条目页 · 标签纠错', label: '再次提交（改判断）后', text: '你的判断已更新。' },
    { id: 'entry-detail-parts-title', group: '录播室 · 展开的一条', label: '分 P · 小标', text: '当前来源的分 P' },
    { id: 'entry-detail-parts-hint', group: '录播室 · 展开的一条', label: '分 P · 说明', text: '随上方来源切换；点击任意一段直接打开对应页面。' },
    { id: 'entry-detail-parts-this-stream', group: '录播室 · 展开的一条', label: '分 P · 合录里属于这一场的标记', text: '这场' },
    { id: 'entry-detail-parts-unverified', group: '录播室 · 展开的一条', label: '分 P 还没核实时', vars: ['parts'], text: '当前来源共 {parts}P，具体标题和跳转页尚未核实。' },
    { id: 'entry-cover-no-replay', group: '录播室 · 封面', label: '没有封面时 · 角标（还没找到录像）', text: '暂无录像 · 征集中' },
    { id: 'entry-cover-dead', group: '录播室 · 封面', label: '没有封面时 · 角标（链接都失效了）', text: '链接已失效' },
    { id: 'entry-cover-missing', group: '录播室 · 封面', label: '没有封面时 · 角标（有录像但没取到封面）', text: '暂缺封面' },
    { id: 'entry-clue-title-none', group: '条目页 · 提供线索', label: '标题（还没找到录像时）', text: '这场还没找到录像' },
    { id: 'entry-clue-title-dead', group: '条目页 · 提供线索', label: '标题（链接都失效时）', text: '这场的录像链接都已失效' },
    { id: 'entry-day-photos-title', group: '条目页', label: '这一天的照片 · 标题', text: '这一天的照片' },
    { id: 'entry-clue-title-partial', group: '条目页 · 提供线索', label: '标题（有录像但缺一段时）', vars: ['missing'], text: '这场录像不全：{missing}还没找到' },
    { id: 'entry-clue-intro', group: '条目页 · 提供线索', label: '说明', text: '看过这场的录像或切片，或者知道哪里还存着（B站、A站、优酷、网盘、群文件都算）？告诉我一声。只记得一点点也有用，我会逐条去核对。' },
    { id: 'entry-clue-open', group: '条目页 · 提供线索', label: '按钮', text: '我有这场的线索' },
    { id: 'entry-clue-close', group: '条目页 · 提供线索', label: '按钮（展开后）', text: '收起' },
    { id: 'entry-clue-body-label', group: '条目页 · 提供线索', label: '正文标签', text: '你知道些什么' },
    { id: 'entry-clue-template', group: '条目页 · 提供线索', label: '填空模板（首行【补录像】用于后台分流，请保留）', vars: ['date', 'title', 'link'], text: '【补录像】{date} {title}\n· 条目：{link}\n· 在哪儿见过（链接、UP 主、网盘、群都行）：\n· 记得的内容：\n' },
    { id: 'entry-clue-success', group: '条目页 · 提供线索', label: '提交成功', text: '收到，谢谢！我会去找找看，找到了就挂到这一场上。' },
    { id: 'entry-detail-segments-empty', group: '录播室 · 展开的一条', label: '还没录入分段时', text: '尚未录入分段信息' },
    { id: 'contact-submit-kicker', group: '联系页 · 提交线索', label: '小标', text: '提交线索' },
    { id: 'contact-submit-title', group: '联系页 · 提交线索', label: '标题', text: '这份档案是大家一起补出来的' },
    { id: 'contact-submit-intro', group: '联系页 · 提交线索', label: '说明', text: '下面三件事，随便哪一件都欢迎。所有线索都进人工队列，由我逐条核对后再决定怎么改，不会自动生效。' },
    { id: 'contact-intent-footage-label', group: '联系页 · 提交线索', label: '补一场 · 按钮', text: '我有一场站里没有的' },
    { id: 'contact-intent-footage-hint', group: '联系页 · 提交线索', label: '补一场 · 按钮下的小字', text: '录像、切片、或者只是记得有这么一场' },
    { id: 'contact-intent-footage-lede', group: '联系页 · 提交线索', label: '补一场 · 展开后的第一句', text: '不用先找到链接。记得大概是哪一年、播的是什么，就已经够我去找了。' },
    { id: 'contact-intent-footage-body-label', group: '联系页 · 提交线索', label: '补一场 · 正文标签', text: '这一场大概是什么样的' },
    { id: 'contact-intent-footage-template', group: '联系页 · 提交线索', label: '补一场 · 填空模板（换行照原样进输入框）', text: '【补一场】\n· 大概什么时候：\n· 播的是什么（游戏 / 节目 / 事件）：\n· 在哪儿见过（有链接最好，没有也行）：\n' },
    { id: 'contact-intent-correction-label', group: '联系页 · 提交线索', label: '纠错 · 按钮', text: '这里写错了' },
    { id: 'contact-intent-correction-hint', group: '联系页 · 提交线索', label: '纠错 · 按钮下的小字', text: '日期、标题、时长、链接、游戏标签' },
    { id: 'contact-intent-correction-lede', group: '联系页 · 提交线索', label: '纠错 · 展开后的第一句', text: '说清三件事就够：是哪条记录（贴页面地址最快）、哪里不对、正确的应该是什么。' },
    { id: 'contact-intent-correction-body-label', group: '联系页 · 提交线索', label: '纠错 · 正文标签', text: '发现了什么问题' },
    { id: 'contact-intent-correction-template', group: '联系页 · 提交线索', label: '纠错 · 填空模板（换行照原样进输入框）', text: '【纠错】\n· 哪条记录（贴页面地址最快）：\n· 哪里不对：\n· 正确的应该是：\n' },
    { id: 'contact-intent-photo-label', group: '联系页 · 提交线索', label: '老图 · 按钮', text: '我存着老图' },
    { id: 'contact-intent-photo-hint', group: '联系页 · 提交线索', label: '老图 · 按钮下的小字', text: '周年图、生日贺图、直播间截图、粉丝作品' },
    { id: 'contact-intent-photo-lede', group: '联系页 · 提交线索', label: '老图 · 展开后的第一句', text: '画廊一直在收。有图就一起传上来；哪怕只记得「那年有一张什么图」，也可以先说一声。' },
    { id: 'contact-intent-photo-body-label', group: '联系页 · 提交线索', label: '老图 · 正文标签', text: '这张图是什么' },
    { id: 'contact-intent-photo-template', group: '联系页 · 提交线索', label: '老图 · 填空模板（换行照原样进输入框）', text: '【画廊线索】\n· 大概是哪一年：\n· 是什么画面：\n· 在哪儿能找到原图：\n' },
    { id: 'contact-form-note', group: '联系页 · 提交线索', label: '展开后的第二句', text: '下面的空按提示填就行，不用讲究格式。拿不准也可以提，我会去核对。' },
    { id: 'contact-form-name-label', group: '联系页 · 提交线索', label: '称呼 · 标签', text: '怎么称呼你' },
    { id: 'contact-form-name-placeholder', group: '联系页 · 提交线索', label: '称呼 · 占位提示', text: '留个 ID 就行，方便我知道是谁发现的' },
    { id: 'contact-form-success', group: '联系页 · 提交线索', label: '提交成功', text: '收到，谢谢。我会逐条看过再决定怎么改。' },
    { id: 'contact-form-disabled', group: '联系页 · 提交线索', label: '提交关闭时', text: '提交功能暂未开放。你仍然可以从下面的项目仓库找到我。' },
    { id: 'contact-form-submit', group: '联系页 · 提交线索', label: '提交按钮', text: '提交' },
    { id: 'contact-form-again', group: '联系页 · 提交线索', label: '提交后再来一条', text: '再提交一条' },
    { id: 'contact-review-kicker', group: '联系页', label: '一起校对 · 小标', text: '一起校对' },
    { id: 'contact-review-title', group: '联系页', label: '一起校对 · 标题', text: '在对应条目里帮忙判断' },
    { id: 'contact-review-body', group: '联系页', label: '一起校对 · 说明', text: '打开对应录像，看过原片以后，再帮忙补标签或者纠错。' },
    { id: 'contact-review-cta', group: '联系页', label: '一起校对 · 链接', text: '打开录播室' },
    { id: 'contact-repo-cta', group: '联系页', label: '项目仓库 · 链接', text: '打开仓库' },
    { id: 'contact-maintainers-kicker', group: '联系页', label: '维护 · 小标', text: '维护' },
    { id: 'contact-maintainers-note', group: '联系页', label: '维护 · 底部说明', text: '想一起补档或校对，可以从上面的 GitHub 仓库找到我。' },
    { id: 'contact-sources-kicker', group: '联系页', label: '录播来源 · 小标', text: '录播 · 切片来源' },
    { id: 'contact-sources-count', group: '联系页', label: '录播来源 · 右侧计数', vars: ['count'], text: '{count} 位 UP 主的录像被本站索引' },
    { id: 'contact-sources-note', group: '联系页', label: '录播来源 · 底部说明', text: '名单会随着补档继续增加。如果漏了谁，欢迎告诉我。' },
    { id: 'contact-chronicle-link', group: '联系页', label: '底部按钮 · 大事件', text: '前往大事件' },
    { id: 'contact-home-link', group: '联系页', label: '底部按钮 · 首页', text: '返回首页' },
    { id: 'form-photo-lead', group: '投稿表单（首页投梗 / 联系页共用）', label: '附图 · 小标', text: '有图的话可以一起传' },
    { id: 'form-photo-notice', group: '投稿表单（首页投梗 / 联系页共用）', label: '附图 · 说明（{emphasis} 是加重的那半句）', vars: ['emphasis'], text: '你传上来的图我会一张张看过再决定收不收，{emphasis}。图片会先压小一点再上传，省你的流量。' },
    { id: 'form-photo-notice-emphasis', group: '投稿表单（首页投梗 / 联系页共用）', label: '附图 · 说明里加重的半句', text: '上传不等于会出现在画廊里' },
    { id: 'form-footnote', group: '投稿表单（首页投梗 / 联系页共用）', label: '提交按钮旁的小字', text: '无需注册。提交的内容只作为人工核对的线索，不会自动生效。' },
    { id: 'form-success-title', group: '投稿表单（首页投梗 / 联系页共用）', label: '提交成功 · 标题', text: '收到了 ✓' },
    { id: 'form-photo-received', group: '投稿表单（首页投梗 / 联系页共用）', label: '提交成功 · 图片也收到时', vars: ['count'], text: '图片也收到了，一共 {count} 张。它们现在只存在后台的待审队列里，我看过之后才会决定要不要放进画廊。' },
    {"id": "entry-game-chapters-title", "group": "录像页 · 游戏章节", "label": "标题", "text": "这场录像的游戏章节"},
    {"id": "entry-game-chapters-note", "group": "录像页 · 游戏章节", "label": "说明", "text": "时间按{platform}录像计算，点按钮从这一段开始看。", "vars": ["platform"]},
    {"id": "entry-game-chapters-acfun-hint", "group": "录像页 · 游戏章节", "label": "AcFun 跳转提示", "text": "AcFun 仅能直接打开分P，页内时间供手动定位。"},
    {"id": "entry-chapter-sources-hint", "group": "录像页 · 来源", "label": "多个来源时的说明", "text": "也可以换其他录像版本看。"},
    {"id": "entry-detail-game-chapters-heading", "group": "录像展开卡 · 游戏章节", "label": "标题", "text": "游戏章节"},
    {"id": "entry-detail-game-kind-rest", "group": "录像展开卡 · 游戏章节", "label": "没有名字的聊天/休息段", "text": "聊天与休息"},
    {"id": "entry-detail-game-kind-unclassified", "group": "录像展开卡 · 游戏章节", "label": "kind-unclassified", "text": "未归类片段"},
    {"id": "entry-detail-game-break-note", "group": "录像展开卡 · 游戏章节", "label": "break-note", "text": "不计入游戏时长"},
    {"id": "entry-detail-game-unknown-hint", "group": "录像展开卡 · 游戏章节", "label": "没分清游戏的片段", "text": "还没分清是哪款游戏"},
    {"id": "entry-detail-game-jump-part", "group": "录像展开卡 · 游戏章节", "label": "jump-part", "text": "从第 {page} P 看", "vars": ["page"]},
    {"id": "entry-detail-game-jump-time", "group": "录像展开卡 · 游戏章节", "label": "jump-time", "text": "从{approx} {at} 看", "vars": ["approx", "at"]},
    {"id": "entry-detail-game-acfun-note", "group": "录像展开卡 · 游戏章节", "label": "acfun-note", "text": "AcFun 仅能直接打开分P，页内时间供手动定位。"},
    // 版本记录是页面可见的文案；日期、归类和发布身份仍由源码维护。
    ...UPDATE_COPY_TEXTS,
    { id: 'updates-back', group: '更新记录 · 页头', label: '返回首页', text: '← 回到首页' },
    { id: 'updates-eyebrow', group: '更新记录 · 页头', label: '眉标', text: '女流档案馆 · 更新记录' },
    { id: 'updates-title', group: '更新记录 · 页头', label: '标题', text: '这些日子，我们更新了什么' },
    { id: 'updates-lede', group: '更新记录 · 页头', label: '说明', text: '新功能、找回的旧录像和照片，都记在这里。往下翻，就能看到以前的变化。' },
    { id: 'updates-note', group: '更新记录 · 页头', label: '日期说明', text: '这里是精选更新记录，日期按整理完成时间记录，实际开放时间可能稍晚。' },
    { id: 'updates-subscribe', group: '更新记录 · 页头', label: '订阅链接（指向订阅源文件）', text: '用 RSS 阅读器订阅' },
    { id: 'updates-ending', group: '更新记录 · 页尾', label: '结束语', text: '还有新的变化，之后也会接着记在这里。' },
    { id: 'site-footer-old', group: '全站 · 页脚', label: '旧版入口', text: '旧版' },
    { id: 'site-footer-updates', group: '全站 · 页脚', label: '更新记录入口', text: '更新记录' },
    { id: 'site-sound-music', group: '全站 · 左下角录音机', label: '第一行', text: '音乐' },
    { id: 'site-sound-effects', group: '全站 · 左下角录音机', label: '第二行', text: '音效' },
    { id: 'site-sound-on', group: '全站 · 左下角录音机', label: '音效开着', text: '开' },
    { id: 'site-sound-off', group: '全站 · 左下角录音机', label: '音效关了', text: '关' },
    { id: 'site-update-notice-title', group: '全站 · 更新提醒', label: '弹窗标题', text: '网站有新变化啦' },
    { id: 'site-update-notice-lede', group: '全站 · 更新提醒', label: '弹窗说明', text: '最近这些功能，你可以试试看。' },
    { id: 'site-update-notice-close', group: '全站 · 更新提醒', label: '关闭按钮', text: '关闭更新提醒' },
    { id: 'site-update-notice-region', group: '全站 · 更新提醒', label: '内容区域名称', text: '近期功能更新' },
    { id: 'site-update-notice-once', group: '全站 · 更新提醒', label: '底部提示', text: '只提醒这一次' },
    { id: 'site-update-notice-history', group: '全站 · 更新提醒', label: '查看历史按钮', text: '查看全部历史 ↗' },
    { id: 'site-update-notice-pill', group: '全站 · 更新提醒', label: '收起时的小角标', text: '网站有新变化' },
    { id: 'privacy-back', group: '隐私说明', label: '返回首页', text: '← 回到首页' },
    { id: 'privacy-updated', group: '隐私说明', label: '更新日期', text: '更新于 2026 年 10 月 18 日 · 开播提醒服务' },
    { id: 'privacy-title', group: '隐私说明', label: '主标题', text: '你的信息，只用来提醒开播。' },
    { id: 'privacy-intro', group: '隐私说明', label: '简介', text: '本站是独立维护的粉丝档案站，非主播官方站点。这份说明针对开播提醒服务，包括邮件提醒和浏览器通知两种方式，两者相互独立。邮件提醒需要你主动填写邮箱并点击邮件中的确认按钮；浏览器通知需要你在本站主动点击开启并在浏览器里允许通知。' },
    { id: 'privacy-collect-title', group: '隐私说明', label: '我们收集什么 · 标题', text: '我们收集什么' },
    { id: 'privacy-collect-body', group: '隐私说明', label: '我们收集什么 · 内容', text: '你填写的邮箱、申请与确认订阅的时间、同意的说明版本，以及必要的邮件发送状态。为限制恶意请求，我们还会短暂保存根据请求来源地址生成的不可直接读取原地址的校验标识及请求次数；这些限流记录会在两天后清理。邮箱不会公开显示，也不会用于广告或出售给其他人。' },
    { id: 'privacy-mail-title', group: '隐私说明', label: '邮件什么时候发送 · 标题', text: '邮件什么时候发送' },
    { id: 'privacy-mail-body', group: '隐私说明', label: '邮件什么时候发送 · 内容', text: '申请订阅时先发送确认邮件。确认后，本站监测到女流66在抖音开启新的直播场次时发送提醒。同一场次通常只提醒一次；观测和邮件投递可能有延迟，不能保证即时到达。未确认的申请不会收到开播提醒。' },
    { id: 'privacy-providers-title', group: '隐私说明', label: '邮件服务商 · 标题', text: '邮件服务商会处理哪些信息' },
    { id: 'privacy-providers-body', group: '隐私说明', label: '邮件服务商 · 内容', text: '发送时，所选邮件服务商需要处理你的邮箱和邮件内容，包括其中的确认或退订链接。本站可使用 Resend、Brevo 或 Mailjet 按可用额度发送，不会把你的地址加入它们的独立营销名单。这些服务商可能在境外处理数据，具体处理与保留方式见它们的隐私说明。' },
    { id: 'privacy-retention-title', group: '隐私说明', label: '保存与退订 · 标题', text: '保存与退订' },
    { id: 'privacy-retention-body', group: '隐私说明', label: '保存与退订 · 内容', text: '有效订阅期间保存邮箱与确认记录；未确认的申请在三十天后清理。每封开播提醒都包含退订入口，无需登录。退订后，邮箱会从订阅收件列表移除；本站保留不包含明文邮箱的订阅校验标识，以处理重复操作。必要的发送记录最多保留三十天，邮件服务商的记录按它们各自的规则处理。已经发出的邮件无法撤回。' },
    { id: 'privacy-push-title', group: '隐私说明', label: '浏览器通知 · 标题', text: '浏览器通知' },
    { id: 'privacy-push-body1', group: '隐私说明', label: '浏览器通知 · 数据', text: '浏览器通知不需要邮箱或账号，只对你开启时所用的浏览器和设备生效。开启时，我们保存浏览器生成的推送地址和加密公钥、一个只存校验值的设备令牌（用于关闭和测试，原值只留在你的浏览器里）、浏览器与系统的大致类型（例如“Chrome · Windows”、是否从主屏幕打开）、开启时间、同意的说明版本，以及必要的发送状态。我们不会把这些信息与邮箱关联。' },
    { id: 'privacy-push-body2', group: '隐私说明', label: '浏览器通知 · 投递', text: '通知经由你的浏览器厂商提供的推送服务送达：Chrome 等使用 Google，Firefox 使用 Mozilla，Safari 与 iPhone / iPad 使用 Apple，Windows 上的 Edge 使用 Microsoft。通知内容在发出前已加密，只有你的浏览器能解开；推送服务仍会处理推送地址、发送时间等投递所需的信息，处理方式见各厂商的隐私说明。推送服务受理不代表通知一定显示，系统通知设置、勿扰模式和网络都会影响送达。' },
    { id: 'privacy-push-body3', group: '隐私说明', label: '浏览器通知 · 关闭', text: '你可以随时在开播提醒弹窗里点「关闭」，或在浏览器的网站设置里撤销本站的通知权限。关闭后推送地址和密钥会被立即删除；浏览器撤销权限或订阅失效后，下一次发送会被推送服务拒绝，相应信息随即删除。删除后仅保留不含推送地址和密钥的记录最多三十天，用于处理重复操作；发送记录同样最多保留三十天。' },
    { id: 'privacy-help-title', group: '隐私说明', label: '请求帮助 · 标题', text: '请求帮助' },
    { id: 'privacy-help-before', group: '隐私说明', label: '请求帮助 · 链接前', text: '如果需要查询、删除订阅信息，或遇到退订、关闭通知的问题，可通过' },
    { id: 'privacy-help-link', group: '隐私说明', label: '请求帮助 · 链接', text: '联系我们' },
    { id: 'privacy-help-after', group: '隐私说明', label: '请求帮助 · 链接后', text: '页面联系维护者。请不要公开贴出确认或退订链接，它们可以操作你的订阅。' },
  ],
}

export function siteCopyBlock(blocks: SiteCopyBlock[], id: string): SiteCopyBlock {
  return blocks.find((block) => block.id === id) ?? { id, eyebrow: '', title: '', lede: '' }
}

const TOKEN_SPLIT = /(\{[A-Za-z0-9_]+\})/
const TOKEN_ONLY = /^\{([A-Za-z0-9_]+)\}$/

/** 把占位符换成值。句子里没写的占位符不会出现；没给值的占位符原样保留，方便一眼看出漏传。 */
export function fillSiteText(text: string, vars: Record<string, string | number> = {}): string {
  return text
    .split(TOKEN_SPLIT)
    .map((part) => {
      const name = TOKEN_ONLY.exec(part)?.[1]
      return name !== undefined && name in vars ? String(vars[name]) : part
    })
    .join('')
}

/** 拆成「文字 / 占位符」交替的片段，给需要把数字包进样式的地方用。 */
export function splitSiteText(text: string): Array<{ kind: 'text'; value: string } | { kind: 'var'; name: string }> {
  return text
    .split(TOKEN_SPLIT)
    .filter((part) => part !== '')
    .map((part) => {
      const name = TOKEN_ONLY.exec(part)?.[1]
      return name !== undefined ? { kind: 'var' as const, name } : { kind: 'text' as const, value: part }
    })
}
