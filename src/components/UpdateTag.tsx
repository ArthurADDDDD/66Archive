/**
 * Repeatable accent colors for visible update labels.
 * Keep Tailwind classes literal so production extraction includes each palette.
 */
const themeByTag: Record<string, string> = {
  游戏: 'bg-amber-400/15 text-amber-200',
  找录像: 'bg-amber-400/15 text-amber-200',
  筛选: 'bg-amber-400/15 text-amber-200',
  提醒: 'bg-rose-400/15 text-rose-200',
  通知: 'bg-rose-400/15 text-rose-200',
  开播提醒: 'bg-rose-400/15 text-rose-200',
  邮件: 'bg-rose-400/15 text-rose-200',
  手机: 'bg-sky-400/15 text-sky-200',
  搜索: 'bg-sky-400/15 text-sky-200',
  画廊: 'bg-fuchsia-400/15 text-fuchsia-200',
  纪念特辑: 'bg-fuchsia-400/15 text-fuchsia-200',
  画质: 'bg-fuchsia-400/15 text-fuchsia-200',
  大事件: 'bg-violet-400/15 text-violet-200',
  网站: 'bg-teal-400/15 text-teal-200',
  新名字: 'bg-teal-400/15 text-teal-200',
  新功能: 'bg-teal-400/15 text-teal-200',
  功能: 'bg-cyan-400/15 text-cyan-200',
  收录: 'bg-emerald-400/15 text-emerald-200',
  录像: 'bg-amber-400/15 text-amber-200',
  节目: 'bg-amber-400/15 text-amber-200',
  分类: 'bg-amber-400/15 text-amber-200',
  2015: 'bg-amber-400/15 text-amber-200',
  2019: 'bg-amber-400/15 text-amber-200',
  2020: 'bg-amber-400/15 text-amber-200',
  来源: 'bg-cyan-400/15 text-cyan-200',
  统计: 'bg-cyan-400/15 text-cyan-200',
  数据: 'bg-cyan-400/15 text-cyan-200',
  速度: 'bg-cyan-400/15 text-cyan-200',
  首页: 'bg-sky-400/15 text-sky-200',
  分享: 'bg-sky-400/15 text-sky-200',
  体验: 'bg-sky-400/15 text-sky-200',
  旧时光: 'bg-fuchsia-400/15 text-fuchsia-200',
  图片: 'bg-fuchsia-400/15 text-fuchsia-200',
  封面: 'bg-fuchsia-400/15 text-fuchsia-200',
  同人: 'bg-fuchsia-400/15 text-fuchsia-200',
  补档: 'bg-emerald-400/15 text-emerald-200',
  考古: 'bg-emerald-400/15 text-emerald-200',
  优酷: 'bg-emerald-400/15 text-emerald-200',
  斗鱼: 'bg-emerald-400/15 text-emerald-200',
  抖音: 'bg-emerald-400/15 text-emerald-200',
  资料: 'bg-emerald-400/15 text-emerald-200',
  共建: 'bg-rose-400/15 text-rose-200',
  投稿: 'bg-rose-400/15 text-rose-200',
  纠错: 'bg-rose-400/15 text-rose-200',
  时间: 'bg-violet-400/15 text-violet-200',
  故事: 'bg-violet-400/15 text-violet-200',
  高光: 'bg-violet-400/15 text-violet-200',
  精准定位: 'bg-violet-400/15 text-violet-200',
  记录: 'bg-teal-400/15 text-teal-200',
}

export function UpdateTag({ label }: { label: string }) {
  const colors = themeByTag[label] ?? 'bg-slate-400/15 text-slate-200'
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-xs leading-5 ${colors}`}>
      {label}
    </span>
  )
}
