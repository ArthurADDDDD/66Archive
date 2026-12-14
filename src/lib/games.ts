import type { GameTimeView } from './game-time-view'

/**
 * 某些条目同时保留系列 ID 与具体作品 ID，便于筛选覆盖整个系列；
 * 紧凑展示时只显示具体作品，避免同一条记录出现两个重复标签。
 */
export const SPECIFIC_GAME_PARENTS: Record<string, string> = {
  'elden-ring-nightreign': 'elden-ring',
  'maplestory-classic': 'maplestory',
  'poly-bridge-2': 'poly-bridge',
  'planet-zoo-2': 'planet-zoo',
  'kongzhigongzhen': 'control-game',
}

/**
 * 已从游戏库拿掉的游戏页旧地址 → 跳转去处（站内路径）。
 * 拿掉只有两种原因：同一款游戏登记了两个 id（并到保留的那个，旧名留作别名）；
 * 或者它根本不是游戏（直播间标题、节目名等，跳到它实际所属的节目页或那一场）。
 * 旧地址只做跳转、canonical 指向去处，免得外面存过的链接变成死链。
 * 键不能再出现在 games.yaml 里，去处必须存在——validate 守住这两条。
 */
export const RETIRED_GAME_PAGES: Record<string, string> = {
  // 2026-12-14 游戏库逐款核对（docs/research/archive-review-2026-12/verification-douyu/game-library-audit-1214.csv）
  'are-you-sleeping': '/e/2026-03-27-live-02/', // 「睡了吗」是那场《她的树：迷梦》的直播间标题
  'peiqi-de-kuaile': '/series/peiqi/', // 「佩奇的快乐你想象不到」是佩奇唱歌节目的一场
  'fitness-lab-switch': '/e/2022-05-02-live-01/', // 「体能实验室」是直播间标题，那场玩的是健身拳击2 与 Switch 运动
  'caihong-shenyuan': '/games/neon-abyss/', // 「彩虹深渊」是霓虹深渊的误写
  headbangers: '/games/rhythm-royale/', // 同一款《Headbangers: Rhythm Royale》
  'linghuo-naoxueyuan': '/games/brain-school/', // 「灵活脑学院」是灵活脑学校的误写
  quesheng: '/games/majsoul/', // 「雀圣」「雀士」是雀魂的段位名
  queshi: '/games/majsoul/',
  // 原来挂的那一场按录像改挂了别的游戏，这款游戏页就空了——跳到那场实际玩的
  'tiny-rogues': '/e/2022-12-12-live-01/', // 那场是 Bits & Bops 和 Crafty Survivors
  'the-room': '/games/the-room-vr/', // 2021-08-24 玩的是 VR 版《房间：黑暗物质》
  'dont-starve': '/games/dont-starve-together/', // 2023-04 那场是联机版
}

export function visibleGameIds(gameIds: string[]): string[] {
  const present = new Set(gameIds)
  return gameIds.filter((id) => {
    const hasSpecificChild = Object.entries(SPECIFIC_GAME_PARENTS).some(
      ([specificId, parentId]) => parentId === id && present.has(specificId),
    )
    return !hasSpecificChild
  })
}

/** 游戏瓦片需要的极简载荷（避免把全部场次塞进客户端）。
 * 原本挂在 GameShelf 组件文件里，但那个组件已无人使用——类型留在这里。 */
export type GameCardData = {
  id: string
  name: string
  cover: string | null
  sessions: number
  /** 「相关录像」大致时长（docs/game-time.md §4）。 */
  footageLabel: string
  firstDate: string | null
  lastDate: string | null
  curated: boolean
}

export type LibraryGame = {
  id: string
  name: string
  aliases: string[]
  genres: string[]
  face: string | null
  sessions: number
  /** 以下五项拼回 GameTimeView（见 libraryTimeView）；口径见 docs/game-time.md。 */
  attributedSessions: number
  associatedMinutes: number
  upperMinutes: number
  upperOpen: boolean
  verifiedMinutes: number
  firstDate: string | null
  lastDate: string | null
  comebackDays: number
}

export function libraryTimeView(g: LibraryGame): GameTimeView {
  return {
    sessions: g.sessions,
    attributedSessions: g.attributedSessions,
    unattributedSessions: g.sessions - g.attributedSessions,
    associatedMinutes: g.associatedMinutes,
    upperMinutes: g.upperMinutes,
    upperOpen: g.upperOpen,
    verifiedMinutes: g.verifiedMinutes,
    // 游戏库不出「游玩时长排行」，这一项在客户端用不到，也就不进载荷
    playtimeRankable: false,
  }
}

/**
 * 传输形态：列存，不是 745 个对象。
 *
 * 这一屏一次只画 60 张卡，但搜索和排序要在全部 745 个游戏上跑，所以整份数据
 * 必须到客户端——问题不在「传了多少条」，而在「用什么形状传」。
 * 745 个对象意味着同样的 10 个键名重复 745 遍，而 RSC 载荷是要内联进 HTML 的
 * （`/games/` 的 HTML 有 79% 是 flight 脚本，其中这个数组占 94.4%）。
 *
 * 转成「每个字段一个数组」之后，同类型的值挨在一起，brotli 能吃掉的重复多得多：
 * 实测 `/games/` HTML 66,908 → 56,062 B、`index.txt` 60,008 → 48,641 B
 * （brotli q4，与线上同一档）。注意**不是**去掉键名本身带来的——改成「745 个数组」
 * 的行元组形态只省 3,223 B，收益来自把同列的值放到一起。
 *
 * 还原成本在 node 里量过：745 条 0.32ms，比今天直接 `JSON.parse` 对象数组的
 * 0.46ms 还便宜。
 *
 * `LIBRARY_COLUMNS` 是两边唯一的约定，页面按它拆列、这里按它装回，
 * 顺序错开就会静默串字段，所以它必须只有这一处定义。
 */
export const LIBRARY_COLUMNS = [
  'id',
  'name',
  'aliases',
  'genres',
  'face',
  'sessions',
  'attributedSessions',
  'associatedMinutes',
  'upperMinutes',
  'upperOpen',
  'verifiedMinutes',
  'firstDate',
  'lastDate',
  'comebackDays',
] as const satisfies readonly (keyof LibraryGame)[]

/** 列存载荷：外层与 `LIBRARY_COLUMNS` 等长，每一项是该字段的 745 个值。 */
export type LibraryColumns = {
  [K in (typeof LIBRARY_COLUMNS)[number]]: LibraryGame[K][]
}[(typeof LIBRARY_COLUMNS)[number]][]
