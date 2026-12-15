import { streamerName } from '../config/site'
import { ARCHIVE_UPDATES, SITE_UPDATES } from './site-updates'
import { HISTORICAL_ARCHIVE_UPDATES, HISTORICAL_FEATURE_UPDATES } from './curated-update-history'

export type UpdateCategory = 'feature' | 'archive'
export type UpdateField = 'title' | 'text'
export type UpdateCopyEntry = { date: string; source?: string; title: string; text: string }

/**
 * A permanent text identity independent of titles, edit history and list order.
 * A new release can be inserted without renumbering existing editable text.
 */
export function updateCopyId(category: UpdateCategory, entry: UpdateCopyEntry, field: UpdateField): string {
  const source = (entry.source?.split(' / ')[0] ?? 'launch').replace(/[^a-zA-Z0-9]/g, '').toLowerCase()
  const day = entry.date.replace(/[^0-9]/g, '')
  return `updates-${category}-${day}-${source}-${field}`
}

/** Baseline text entries for the existing editable site-copy document. */
export const UPDATE_COPY_TEXTS = [
  ...[...SITE_UPDATES, ...HISTORICAL_FEATURE_UPDATES].flatMap((entry) => [
    { id: updateCopyId('feature', entry, 'title'), group: '更新记录 · 功能', label: `${entry.date} · ${entry.title} · 标题`, text: entry.title },
    { id: updateCopyId('feature', entry, 'text'), group: '更新记录 · 功能', label: `${entry.date} · ${entry.title} · 说明`, text: entry.text },
  ]),
  ...[...ARCHIVE_UPDATES, ...HISTORICAL_ARCHIVE_UPDATES].flatMap((entry) => [
    { id: updateCopyId('archive', entry, 'title'), group: '更新记录 · 补档', label: `${entry.date} · ${entry.title} · 标题`, text: entry.title },
    { id: updateCopyId('archive', entry, 'text'), group: '更新记录 · 补档', label: `${entry.date} · ${entry.title} · 说明`, text: entry.text },
  ]),
]

/** 文案校订：只替换仍等于旧基线的文字，保留不同于旧基线的现场编辑；稳定 ID 不变。 */
const PREVIOUS_UPDATE_COPY: Readonly<Record<string, string>> = {
  "updates-feature-20261211-34eddfc5-title": "新直播收得更快、更全",
  "updates-feature-20261211-34eddfc5-text": "下播三小时后会自动去找一遍录像，新直播进档案更快了。一份录像里装了好几场的，会拆开放回各自那一场；收进来的直播会自动配上封面，按游戏分了 P 的还会标好每款游戏从哪一 P 开始。",
  "updates-feature-20261206-f217c717-title": "首页就能订开播提醒",
  "updates-feature-20261206-f217c717-text": "首页和录播室里直接填邮箱就能订开播邮件，不用再点开弹窗。首页开头也更清爽了。",
  "updates-feature-20261205-46200f26-title": "顺着一款游戏一场场看",
  "updates-feature-20261205-46200f26-text": "每场录像页会写这是这款游戏的第几场，并列出前后几场玩同一款的直播；游戏页多了「从第一场看起」。几场合在一份录像里的，打开会直接到这一场的那一 P。",
  "updates-feature-20261204-d10c98df-title": "分享和订阅更方便",
  "updates-feature-20261204-d10c98df-text": "录像页的每一段、每个来源旁边都能复制链接，发给别人打开就是那一段。更新记录可以用 RSS 阅读器订阅了。旧链接打不开时，如果地址里带日期，会给出那一天的录像。",
  "updates-feature-20261203-4dbcef89-title": "手机上更顺手",
  "updates-feature-20261203-4dbcef89-text": "手机上的按钮更好点了，也不会误点到隔壁一行；往下翻时音乐条会先收起来。录播室先显示最近一年，其他年份随后补上，打开更快。",
  "updates-feature-20261130-aef506f5-title": "搜索认得简称和日期了",
  "updates-feature-20261130-aef506f5-text": "录播室里搜游戏的简称、中英文名、写法差一点，或者直接搜日期，都能找到；搜不到时会提示换个叫法。画廊的搜索也用同一套。",
  "updates-feature-20261130-08a0a119-title": "照片和那天的直播连起来了",
  "updates-feature-20261130-08a0a119-text": "画廊里点开大图，下方能直接去这一天的直播；录像页也会放出同一天的照片。",
  "updates-feature-20261112-3f3338d3-title": "大事件补上两个新节点",
  "updates-feature-20261112-3f3338d3-text": "大事件里补上了《影之刃零》首播和《时之笛》重制版两个节点，正文字更大、更清楚。更新提醒平时只是一个小角标，背景音乐也默认不响，想听再点开。",
  "updates-feature-20261021-ebf5b880-title": "游戏和节目专区只收对应的那一段",
  "updates-feature-20261021-ebf5b880-text": "一场里玩了几款游戏、或者穿插了心灵砒霜这类节目时，游戏厅和节目单现在只放属于这款游戏或这个节目的分 P，点进去就是那一段。游戏厅的类型也可以多选合并来找了。",
  "updates-feature-20261019-420496b-title": "更新记录可以单独看了",
  "updates-feature-20261019-420496b-text": "想翻以前的更新？点「查看全部历史」就能打开新页面。",
  "updates-feature-20261018-37f0132-title": "开播提醒多一种选择",
  "updates-feature-20261018-37f0132-text": "邮件和浏览器通知可以分开设置。浏览器通知会按开放情况显示。",
  "updates-feature-20261017-5aee13f-title": "手机找录像更方便",
  "updates-feature-20261017-5aee13f-text": "首页能直接点「找录像」，搜索时还能收起标签。",
  "updates-feature-20260930-e875963-title": "按游戏类型找录像",
  "updates-feature-20260930-e875963-text": "现在可以按游戏类型找录像。",
  "updates-feature-20260911-e3f4c61-title": "接着上次看",
  "updates-feature-20260911-e3f4c61-text": "加入保存在本机的浏览足迹与「接着上次」入口；首页故事可翻页，老图投稿支持拖拽、多张上传与粘贴。",
  "updates-feature-20260909-15b19ee-title": "随机一期与加载优化",
  "updates-feature-20260909-15b19ee-text": "节目页加入「随机一期」；集中优化封面、档案列表和画廊大图的加载。",
  "updates-feature-20260826-0838cad-title": "一起纠错与补充",
  "updates-feature-20260826-0838cad-text": "加入资料纠错表单、逐条校对与直播间梗投稿入口。",
  "updates-feature-20260824-9161440-title": "筛选、排序与故事折叠",
  "updates-feature-20260824-9161440-text": "游戏与节目页支持按年份筛选、切换顺序；故事中的回忆可以折叠阅读。",
  "updates-archive-20261215-f84f62bd-title": "又有 25 场直播标出了每款游戏从哪开始",
  "updates-archive-20261215-f84f62bd-text": "一场里玩了好几款游戏的直播，又有 25 场按录像画面标出了每款游戏从第几分钟开始、中间在哪歇了一会儿。比如 2020 年 3 月 4 日，《月影之塔》看完片尾，几分钟后就开了《迷失岛3》。另有 6 场直播的时长按完整录像改准了。",
  "updates-archive-20261214-84ddad7f-title": "游戏标对了，游戏厅也清爽了",
  "updates-archive-20261214-84ddad7f-text": "对照女流吧当年的每日直播记录、录像的分 P 标题和录像画面，92 场直播的游戏改对或补上了，33 场的时长也按录像改准了。比如 2018 年 5 月 12 日那场「健身」，其实是戴着 VR 玩 Beat Saber 和 ZOMDAY。游戏厅里混进来的直播间标题、被当成游戏的雀魂段位、同一款游戏登记了两次的，都已拿掉或合并，旧链接会自动跳到对的地方。",
  "updates-archive-20261214-b3a9a671-title": "「佩奇」有了自己的节目页",
  "updates-archive-20261214-b3a9a671-text": "唱歌的晚上，从 2016 年的歌友会到 2023 年的佩奇6，36 场都收进了节目单里的「佩奇」。",
  "updates-archive-20261213-8c91b267-title": "一千两百多场直播补上了斗鱼回看",
  "updates-archive-20261213-8c91b267-text": "给一千两百多场直播补挂了斗鱼官方回看，一共三千七百多段。有的场次回看只剩开头几小时或后半段，页面上会写明这一段是哪一截；一天开了好几场的，也按画面把每段放回了它该在的那一场。",
  "updates-archive-20261212-812b68ca-title": "女流录像小屋的 50 份录像挂上了",
  "updates-archive-20261212-812b68ca-text": `「女流录像小屋」在 B 站传的 50 份 2016 到 2023 年的录像，挂到了对应的直播下面，整场的、只录到一截的都有。${streamerName} 自己 B 站号上的 3 份录像，也按分 P 写的日期挂到了 7 场直播下。`,
  "updates-archive-20261130-8444f3df-title": "补回漏掉的 12 场直播",
  "updates-archive-20261130-8444f3df-text": "11 月 21 日到 26 日玩 GTA6 的 8 场、影之刃零首播那几天的 3 场，还有 10 月 11 日在小号开的那场《沉星之序》，之前都没进档案，现在连录像一起补上了。",
  "updates-archive-20261130-3be410dc-title": "又对上了 61 段录像",
  "updates-archive-20261130-3be410dc-text": "笨蛋雪人像素头、不懒bot、服部平次几位朋友搬运的录像，又有 61 段对上了档案里的场次，点来源就能看。",
  "updates-archive-20261025-7d05e8e1-title": "录像出处对上了，游戏标注补正了",
  "updates-archive-20261025-7d05e8e1-text": "两千多条 B 站和 A 站录像的上传者重新对上了账号，改正了七百多条写错或空着的；补上雪人兄弟、尼德霍格等三场漏标的游戏。2021 年 3 月 18 日那场后半段其实一直在玩《The Room 4》，也改了过来。",
  "updates-archive-20261021-9583437e-title": "又理清了 50 场一场多玩的录播",
  "updates-archive-20261021-9583437e-text": "补上了 50 场录播里各款游戏和节目从哪一段开始，也顺手改正了十几场标错的游戏，比如「黑魂4荒野之息」其实是艾尔登法环的网络测试。"
}

export function resolveUpdateCopy(category: UpdateCategory, entry: UpdateCopyEntry, field: UpdateField, edited?: string): string {
  const id = updateCopyId(category, entry, field)
  return !edited?.trim() || edited === PREVIOUS_UPDATE_COPY[id] ? entry[field] : edited
}
