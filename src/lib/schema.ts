import { z } from 'zod'
import { GENRE_IDS } from './genres'

/**
 * 全项目的数据契约。
 *
 * ⚠️ 本文件只由「架构角色」修改（见 AGENTS.md）。
 * 其他 Agent 需要新字段时走 docs/rfc/ 流程，不要私自增删。
 * 任何改动必须同步更新 docs/02-功能设计.md 的数据模型章节。
 */

export const PLATFORMS = ['youku', 'bilibili', 'youtube', 'douyu', 'douyin', 'acfun'] as const
export const Platform = z.enum(PLATFORMS)
export type Platform = z.infer<typeof Platform>

/** 置信度：拿不准的数据必须降级，禁止用推测填充历史 */
export const Confidence = z.enum(['high', 'medium', 'low'])
export type Confidence = z.infer<typeof Confidence>

const dateStr = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, '日期必须是 YYYY-MM-DD')
const monthStr = z.string().regex(/^\d{4}-\d{2}$/, '年月必须是 YYYY-MM')
const clockStr = z.string().regex(/^\d{2}:\d{2}$/, '时间必须是 HH:MM')
/** 片段起点用 HH:MM:SS，因为直播动辄跨 10 小时 */
const timecodeStr = z
  .string()
  .regex(/^\d{2,3}:\d{2}:\d{2}$/, '时间码必须是 HH:MM:SS')
const idStr = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]*$/, 'id 只能是小写字母、数字与连字符')

/** 账号。fan-archive 是网友录播搬运号——直播期的主要资源入口，必须建模 */
export const Account = z.object({
  id: idStr,
  platform: Platform,
  name: z.string().min(1),
  url: z.string().url(),
  role: z.enum(['official', 'mirror', 'fan-archive']),
  active_from: monthStr.optional(),
  active_to: monthStr.optional(),
  confidence: Confidence.default('medium'),
  note: z.string().optional(),
})
export type Account = z.infer<typeof Account>

export const Game = z.object({
  id: idStr,
  name: z.string().min(1),
  aliases: z.array(z.string()).default([]),
  cover: z.string().optional(),
  note: z.string().optional(),
  /** 游戏类型（受控词表，见 genres.ts）；没核实的留空，前台归入「未分类」 */
  genres: z.array(z.enum(GENRE_IDS)).default([]),
})
export type Game = z.infer<typeof Game>

export const Series = z.object({
  id: idStr,
  name: z.string().min(1),
  game: idStr.optional(),
  description: z.string().optional(),
})
export type Series = z.infer<typeof Series>

/**
 * 受控标签。entries 的 tags 只能用这里登记过的 name（validate 强制）。
 *
 * 之所以按 name 而不是 id 引用：前端已有多处按标签字符串精确匹配系列名
 * （series.ts / relations.ts / narrative.ts 的砒霜计数），改成 id 间接层
 * 需要同时迁移全部消费方，收益不抵风险。name 本身就是稳定标识。
 */
export const Tag = z.object({
  name: z.string().min(1),
  /** 仅用于后台选择器分组，不参与任何前台计算 */
  group: z.enum(['series', 'era', 'format', 'content', 'milestone']),
  description: z.string().optional(),
  /**
   * 与 series.yaml 中某个系列同名时必填：前端会据此把带该标签的条目并入系列页。
   * 这是承重耦合，写出来才能被检查（validate 会强制同名标签声明它）。
   */
  binds_series: idStr.optional(),
})
export type Tag = z.infer<typeof Tag>

/**
 * 一个资源源。同一场直播的官方回放与各路网友录播都挂在同一条目下，
 * 不拆成多条——否则时间轴上一场会重复出现四次。
 */
export const SourcePart = z.object({
  page: z.number().int().positive(),
  title: z.string().min(1),
  duration_sec: z.number().int().positive().optional(),
  cover: z.string().url().optional(),
})
export type SourcePart = z.infer<typeof SourcePart>

export const Source = z.object({
  url: z.string().url(),
  /** 这个来源自己的投稿封面；不同来源不得借用条目级封面冒充。 */
  cover: z.string().url().optional(),
  /**
   * 这个来源没有自己的 cover，且平台按视频整体返回的封面不代表这一条目实际内容——
   * 常见于「过往精彩录像补投」这类把好几个月、好几个真实直播日剪进同一个视频/分 P 的合集：
   * 平台封面 API 只返回整条视频的封面，可能来自其中某一天，与当前条目的真实日期无关
   * （例如封面拍到后期已经露脸，但这条目对应的是早期不露脸的那一天）。
   * 设为 true 后，展示层不应该再用平台接口动态拉取封面兜底，应直接留空或用中性占位。
   */
  cover_unreliable: z.boolean().optional(),
  account: idStr.optional(),
  kind: z.enum(['original', 'replay', 'clip', 'reupload']),
  parts: z.number().int().positive().optional(),
  /** 某一个来源自己的分 P；不同搬运源不可共用同一份分 P 信息。 */
  part_details: z.array(SourcePart).optional(),
  /** 存活状态由 scripts/check-links 定期回写，采集时留空即可 */
  status: z.enum(['alive', 'dead', 'unchecked']).default('unchecked'),
  /**
   * 给读者看的一句话，显示在来源卡片上，说明这份录像和同场其他来源有什么不同
   * （如「后半场叨叨巫师（22:55 起）」「P5–P9 是这场」）。考据过程写 `note`，不进界面。
   */
  label: z.string().min(1).max(30).optional(),
  note: z.string().optional(),
}).superRefine((source, ctx) => {
  if (!source.part_details) return
  const pages = source.part_details.map((part) => part.page)
  if (new Set(pages).size !== pages.length) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['part_details'], message: '分 P 页码不能重复' })
  }
  if (source.parts !== undefined && source.parts !== source.part_details.length) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['parts'], message: 'parts 必须与 part_details 数量一致' })
  }
})
export type Source = z.infer<typeof Source>

/**
 * 分段：这场几点开始打什么。目前只驱动详情页的分段进度条与分段列表。
 *
 * ⚠️ `at` 没有记录「基于哪个来源」：现存数据大多是某个来源各分 P 首尾相接的累计值，
 * 来源续号、缺 P 或跨投稿时与整场时间对不上。所以它**不能**用来生成外链时间戳，
 * 也不能用来算游戏时长——这两件事由 `GameTimeline`（data/game-timelines.yaml）承担。
 * 多个编辑入口按 at / game / label 三个字段回写分段，不要往这里加字段。
 */
export const Segment = z.object({
  at: timecodeStr,
  game: idStr.nullable().optional(),
  label: z.string().min(1),
})
export type Segment = z.infer<typeof Segment>

export const Entry = z
  .object({
    id: idStr,
    type: z.enum(['live', 'video']),
    date: dateStr,
    time: clockStr.optional(),
    title: z.string().min(1),
    platform: Platform,
    duration_min: z.number().int().positive().optional(),
    series: idStr.optional(),
    games: z.array(idStr).default([]),
    tags: z.array(z.string()).default([]),
    cover: z.string().optional(),
    confidence: Confidence.default('medium'),
    /**
     * 「这场直播确认发生过，但目前找不到任何公开录像」。
     *
     * 与「采集时漏填来源」是两回事：漏填是待补的缺口，这个是已经查过、确实没有。
     * 置 true 表示 `sources` 为空是**结论**而不是遗漏——校验不再当成缺口提醒，
     * 前台会明说「暂未找到公开录像」。证据（存档快照地址、缩略图时间戳等）写在 `note` 里；
     * 存档快照只是开播证据，不是录像，所以绝不能塞进 `sources` 冒充可看的来源。
     */
    no_public_replay: z.boolean().optional(),
    /**
     * 「有录像，但不全」：确认这场还播过某一段，现存录像里却没有。
     * 写缺的是哪一段（如「逆袭之星途闪耀那一段」），前台据此显示「录像不全」并征集线索。
     * 整场都没有录像用 `no_public_replay`，不用这个；缺什么的证据写在 `note` 里。
     */
    missing_footage: z.string().min(1).optional(),
    /**
     * 后台隐藏开关：条目仍在档案里（后台能看见、能取消隐藏），前台一律不展示——
     * 录播室、条目页、游戏/系列聚合、统计、站点地图都按 `getPublicDataset()` 取数。
     * 不是删除，也不改任何其他字段。
     */
    hidden: z.boolean().optional(),
    sources: z.array(Source).default([]),
    segments: z.array(Segment).default([]),
    contributed_by: z.string().optional(),
    /** 考据过程与依据，只留在数据里，任何页面都不显示。 */
    note: z.string().optional(),
    /** 仅供演示数据使用；真实条目不得设置 */
    demo: z.literal(true).optional(),
  })
  .superRefine((e, ctx) => {
    // segments 必须时间递增，否则进度条会画反
    for (let i = 1; i < e.segments.length; i++) {
      if (toSeconds(e.segments[i].at) <= toSeconds(e.segments[i - 1].at)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['segments', i, 'at'],
          message: `分段时间必须递增（${e.segments[i - 1].at} → ${e.segments[i].at}）`,
        })
      }
    }
    // segments 里出现的游戏必须也列在 games 里，保证筛选不漏
    for (const s of e.segments) {
      if (s.game && !e.games.includes(s.game)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['games'],
          message: `分段引用了 "${s.game}"，但它不在 games 列表里`,
        })
      }
    }
  })
export type Entry = z.infer<typeof Entry>

export function toSeconds(tc: string): number {
  const [h, m, s] = tc.split(':').map(Number)
  return h * 3600 + m * 60 + s
}

/**
 * 「独立环节」的最短时长（秒）。连续这么久、主要活动不是游戏的聊天 / 休息 / 其他节目
 * 才单独记成 `break`；更短的并入所在的游戏环节。统计口径见 docs/game-time.md。
 */
export const INDEPENDENT_SEGMENT_MIN_SEC = 300

/** 时间轴目前只接受分 P 语义已经实测过的平台（B 站页号、A 站 videoList 数组序）。 */
export const TIMELINE_PLATFORMS = ['bilibili', 'acfun'] as const

/** 计时基准来源的一个分 P 快照：生成时平台返回的页号 / 稳定 id / 时长。 */
export const TimelinePart = z.object({
  /** B 站：页号；A 站：videoList 数组序（1 起，跳转 `_N` 用它，不是标题里的 P 号）。 */
  page: z.number().int().positive(),
  /** B 站 cid、A 站 video id。用来发现平台重排或替换了分 P。 */
  id: z.union([z.string().min(1), z.number().int().positive()]),
  duration_sec: z.number().positive(),
})
export type TimelinePart = z.infer<typeof TimelinePart>

/**
 * 时间轴上的一个环节，从 (`page`, `at`) 开始，到下一个环节开始或录像结束为止。
 * 恰好写一项：`game`（游戏环节）或 `kind`（`break` 独立环节 / `unknown` 还没核对）。
 */
export const TimelineSpan = z
  .object({
    page: z.number().int().positive(),
    /** 分 P 内的时间。 */
    at: timecodeStr,
    game: idStr.optional(),
    kind: z.enum(['break', 'unknown']).optional(),
    /**
     * 这段独立环节属于哪个节目（series.yaml 的 id），只能与 `kind: break` 同时出现。
     * 节目页据此只展示这一段；它仍然是 break，不计入任何游戏时长（docs/game-time.md §1）。
     * 该场条目是否真的属于这个节目由 game-timeline-check.ts 交叉校验。
     */
    series: idStr.optional(),
    /**
     * 这个环节**起点**的精度：
     * part = 只知道在这个分 P 开头附近（at 必须是 00:00:00）；approx = 误差 ≤1 分钟；exact = ≤10 秒。
     */
    precision: z.enum(['part', 'approx', 'exact']),
    /**
     * 起点的依据。`human_watch` 只能来自人工在录像里亲自核对（审阅界面记录），
     * 模型或脚本读平台缩略图帧得出的位置一律写 `thumbnails`——精度可以到 approx，但不算已核实。
     */
    evidence: z.enum(['part_title', 'recording_break', 'thumbnails', 'danmaku', 'human_watch', 'other']),
    /**
     * 人工检查过环节内部，没有遗漏 ≥ INDEPENDENT_SEGMENT_MIN_SEC 的独立环节。「已核实」的必要条件；
     * 只能由人工审阅写入，模型或脚本扫过缩略图不算。
     */
    scanned: z.boolean().optional(),
    note: z.string().optional(),
  })
  .superRefine((span, ctx) => {
    if (Boolean(span.game) === Boolean(span.kind)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['game'], message: '每个环节恰好写 game 或 kind 其中一项' })
    }
    if (span.series && span.kind !== 'break') {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['series'], message: 'series 只能与 kind: break 同时出现（游戏环节、unknown 不能带节目）' })
    }
    if (span.precision === 'part' && span.at !== '00:00:00') {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['at'], message: 'precision: part 只能落在分 P 开头（00:00:00）' })
    }
    // 分 P 标题、录像断点只能说明「大约在这个分 P 开头」，不能支撑分钟级精度——否则会混进「已核实」
    if ((span.evidence === 'part_title' || span.evidence === 'recording_break') && span.precision !== 'part') {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['precision'], message: `evidence: ${span.evidence} 只能支撑 precision: part` })
    }
  })
export type TimelineSpan = z.infer<typeof TimelineSpan>

/**
 * 一场直播的游戏时间轴：精准跳转与游戏环节时长共用的唯一数据。
 *
 * 只认一个计时基准来源（`basis`），不同来源的时长永远不相加。环节首尾相接覆盖整份
 * 基准录像，所以同一场里各游戏的时长之和不会超过录像本身。没有人工确认（`reviewed`）
 * 的记录不允许入库。
 */
export const GameTimeline = z
  .object({
    /** 来源分组的代表条目（同场合并时取 id 最小的那条）。 */
    entry: idStr,
    /** 计时基准来源，必须是这一场某个条目 sources 里的 url。 */
    basis: z.string().url(),
    /** 基准录像是否是整场：partial / unknown 时，这场的时长只是下限。 */
    coverage: z.enum(['complete', 'partial', 'unknown']),
    /** 按播放顺序列出这一场用到的分 P；录像时间 = 这些分 P 依次首尾相接。 */
    parts: z.array(TimelinePart).min(1),
    spans: z.array(TimelineSpan).min(1),
    /** 人工确认日期。YAML 里要加引号，否则会被读成日期对象。 */
    reviewed: z
      .string({ invalid_type_error: 'reviewed 要加引号写成 "YYYY-MM-DD"（不加引号会被 YAML 读成日期对象）' })
      .regex(/^\d{4}-\d{2}-\d{2}$/, '日期必须是 YYYY-MM-DD'),
    note: z.string().optional(),
  })
  .superRefine((t, ctx) => {
    const issue = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: z.ZodIssueCode.custom, path, message })
    const index = new Map<number, number>()
    t.parts.forEach((part, i) => {
      if (index.has(part.page)) issue(['parts', i, 'page'], `分 P ${part.page} 重复`)
      if (i > 0 && part.page <= t.parts[i - 1].page) issue(['parts', i, 'page'], '分 P 必须按页号升序')
      index.set(part.page, i)
    })
    const contiguous = t.parts.every((part, i) => part.page === t.parts[0].page + i)
    if (t.coverage === 'complete' && (!contiguous || t.parts[0].page !== 1)) {
      issue(['coverage'], '分 P 不是从 P1 起连续的，基准录像不可能是整场；改为 partial')
    }
    let previous = -1
    t.spans.forEach((span, i) => {
      const at = index.get(span.page)
      if (at === undefined) {
        issue(['spans', i, 'page'], `分 P ${span.page} 不在 parts 里`)
        return
      }
      const offset = toSeconds(span.at)
      if (offset >= t.parts[at].duration_sec) issue(['spans', i, 'at'], `${span.at} 超出 P${span.page} 的时长`)
      const position = at * 1e6 + offset
      if (i === 0 && position !== 0) issue(['spans', 0], '第一个环节必须从第一个分 P 的 00:00:00 开始')
      if (position <= previous) issue(['spans', i, 'at'], '环节必须按时间严格递增')
      previous = position
      const before = t.spans[i - 1]
      // 节目不同的两段 break（如开播聊天 → 心灵砒霜）是两档内容，不算重复
      if (before && before.game === span.game && before.kind === span.kind && before.series === span.series) {
        issue(['spans', i], '与前一个环节相同，应合并（同一游戏被打断后回来，中间必须隔着别的环节）')
      }
    })
  })
export type GameTimeline = z.infer<typeof GameTimeline>

export const AccountsFile = z.array(Account)
export const GamesFile = z.array(Game)
export const SeriesFile = z.array(Series)
export const TagsFile = z.array(Tag)
export const EntriesFile = z.array(Entry)
export const GameTimelinesFile = z.array(GameTimeline)
