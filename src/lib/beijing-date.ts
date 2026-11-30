/**
 * 按北京时间取「今天」。
 *
 * 构建跑在 UTC 的机器上（CI 与发布镜像都是），直接 `new Date().getDate()` 拿到的是 UTC 日期：
 * 北京时间 0～8 点之间构建，首页「历史上的今天」就会差一天，而且一直挂到下一次部署。
 * 采集每 6 小时一轮，其中 18:30 UTC（北京时间 2:30）那轮落盘后的部署恰好落在这个时段。
 */
export function beijingToday(now: Date = new Date()): { year: number; md: string } {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now)
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  return { year: Number(get('year')), md: `${get('month')}-${get('day')}` }
}
