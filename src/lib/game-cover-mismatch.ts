/**
 * 一场播了几款时，整场封面只拍到其中一款。这里登记「这场的封面拍的不是这款游戏」，
 * 游戏厅挑图时跳过；跳过后没有别的图，就用 games.yaml 登记的封面，再没有出文字卡。
 *
 * 只能看图登记，推不出来：entries 里 games 的先后不代表主次，标题写着这款、封面拍的却是另一款的也有。
 * 只登记能认出是别的游戏（或节目）的；拍的是她本人、桌面，或认不准的，照旧用。
 * 跳过后要用的图：从同一场录像里这款游戏的时段截一帧，存成 /images/covers/game-<id>.jpg，
 * 跑 `npm run covers:optimize`，再把地址写进 games.yaml 的 cover。
 * 2026-12-26 看过当时全部 131 款「只有同场封面」的游戏。
 */
const NOT_THIS_GAME: Record<string, readonly string[]> = {
  'benzuo-dao-yao-kankan-ni-neng-huo-jitian': ['2015-09-09-live-02'], // 本座倒要看看你能活几天
  'catan': ['2017-12-11-live-01'], // 卡坦岛
  'chongfan-diguo': ['2022-06-13-live-01'], // 重返帝国
  'cursed-to-golf': ['2022-08-20-live-01'], // 诅咒高尔夫
  'dorfromantik': ['2022-05-03-live-01'], // 筑梦颂
  'eggy-party': ['2023-04-08-live-01'], // 蛋仔派对
  'ershiyi-shiji-shengming-kexue': ['2015-09-09-live-02'], // 二十一世纪是生命科学的世纪
  'flow': ['2015-02-04-live-01'], // 浮游世界
  'four-souls': ['2022-07-15-live-01'], // 以撒的结合：四魂
  'free-basketball': ['2020-12-18-live-01'], // 自由篮球
  'haak': ['2022-08-25-live-01'], // 勇敢的哈克
  'honkai-star-rail': ['2023-04-26-live-01'], // 崩坏：星穹铁道
  'isoland-3': ['2020-03-04-live-01'], // 迷失岛3：宇宙的尘埃
  'luori-shanqiu': ['2021-10-27-live-01'], // 落日山丘
  'mom-hid-my-game': ['2018-03-31-live-01', '2018-03-30-live-01'], // 妈妈把我的游戏藏起来了
  'nintendo-switch-sports': ['2022-05-02-live-01'], // Nintendo Switch 运动
  'nizhan': ['2022-12-26-live-01'], // 逆战
  'reigns-classic': ['2017-01-18-live-01'], // 王权
  'reigns-her-majesty': ['2017-12-09-live-01'], // 王权：女王陛下
  'rento': ['2019-05-10-live-02', '2019-05-08-live-01'], // RENTO
  'rise-of-kingdoms': ['2020-09-26-live-01'], // 万国觉醒
  'shady-part-of-me': ['2021-01-25-live-01'], // Shady Part of Me
  'shiming-zhanchang': ['2021-01-08-live-01'], // 使命战场
  'shot-aground': ['2015-02-04-live-01'], // Shot Aground
  'spelunky-2': ['2021-10-27-live-01'], // 洞穴探险2
  'super-bomberman-r': ['2017-04-04-live-01'], // 超级炸弹人R
  'taoyuan-shenchu': ['2023-04-28-live-01'], // 桃源深处有人家
  'the-past-within': ['2022-11-02-live-01'], // The Past Within
  'tongshenbang': ['2023-02-16-live-01'], // 通神榜
  'trombone-champ': ['2022-10-08-live-01'], // 长号冠军
  'whos-your-daddy': ['2016-01-05-live-01'], // Who's Your Daddy
  'yu-gi-oh-duel-links': ['2021-01-15-live-01'], // 游戏王：决斗链接
  'zuiqiang-woniu': ['2020-06-23-live-01'], // 最强蜗牛
  'bleach-soul-resonance': ['2019-08-29-live-01'], // 境界：灵压对决
  'crossout': ['2017-07-12-live-01'], // 创世战车
  'ring-fit-adventure': ['2019-10-18-live-01'], // 健身环大冒险
  'ruina': ['2018-03-20-live-01'], // 废都物语
  'world-of-warcraft': ['2020-11-27-live-01'], // 魔兽世界
  'dont-cut-your-hand': ['2017-10-11-live-01'], // Don't Cut Your Hand
  'tiny-toon-busters-hidden-treasure': ['2017-11-22-live-01'], // Tiny Toon Adventures: Buster's Hidden Treasure
  'mr-blackface': ['2018-03-31-live-01'], // 黑脸先生
  'the-lives': ['2018-04-13-live-01'], // 众生
  'comedy-night': ['2018-06-22-live-01', '2017-09-01-live-01'], // Comedy Night
  'justice-online': ['2018-07-31-live-01', '2018-07-07-live-01'], // 逆水寒
  'one-hand-clapping': ['2018-08-09-live-01'], // One Hand Clapping
  '39-days-to-mars': ['2018-09-17-live-01'], // 39 Days to Mars
  'old-school-musical': ['2018-10-08-live-01'], // Old School Musical
  'vacation-simulator': ['2019-04-10-live-01'], // Vacation Simulator
  'derail-valley': ['2019-04-10-live-01'], // Derail Valley
  'feel-the-snow': ['2019-12-20-live-01'], // Feel The Snow
  'reading-people': ['2020-04-02-live-01'], // 察言观色
  'grounded': ['2020-08-11-live-01'], // Grounded
  'art-of-rally': ['2020-10-06-live-01'], // art of rally
  'circus-charlie': ['2020-10-20-live-01'], // Circus Charlie
  'sackboy-big-adventure': ['2020-11-13-live-01'], // 麻布仔大冒险
  'yimeng-jianghu': ['2021-02-08-live-01'], // 一梦江湖
  'sudoku': ['2021-08-04-live-01'], // 数独
  'dont-scream': ['2023-11-08-live-01'], // DON'T SCREAM
  'banished': ['2016-01-04-live-02'], // 放逐之城
  'melatonin': ['2023-02-19-live-01'], // 褪黑素
  'hex-shards-of-fate': ['2016-11-23-live-01'], // 集换英雄HEX
  'snow-bros': ['2016-11-08-live-01', '2016-08-23-live-01'], // 雪人兄弟
  'pocket-clothier': ['2019-09-06-live-02'], // 口袋服装店
  'bits-and-bops': ['2025-12-17-live-01'], // 啵点节奏 Bits & Bops
  'yasuhati': ['2017-02-20-live-01'], // 不要停！八分音符酱
  'abyssal-lapidary': ['2026-12-21-live-01'], // 地渊珠宝匠
}

export function coverShowsOtherGame(gameId: string, entryId: string): boolean {
  return NOT_THIS_GAME[gameId]?.includes(entryId) ?? false
}
