/**
 * 条目页 404 的「看这一天的录像」。
 *
 * 读者点到一个不存在的 `/e/2017-07-18-live-99/`（条目被合并、或链接抄错）时，
 * 条目 id 开头的日期还是可信的：带他去录播室看那一天。录播室的搜索框认
 * `YYYY-MM-DD`（见 `archive-search.ts`），所以链接是 `/archive/?q=2017-07-18`。
 *
 * 静态导出下 404 页拿不到请求路径，只能在浏览器里读 `location.pathname`。
 * 为了不给全站每页的载荷加客户端组件，页面里放的是一段内联脚本
 * （`ENTRY_DAY_LINK_SCRIPT`）；它必须和这里的纯函数行为一致，测试里逐例对拍。
 *
 * 日期写进占位 `<span>` 的 `data-d` 属性、由 CSS 的 `attr()` 显示，而不是往 span 里塞文字节点：
 * 水合时 React 容忍属性不一致，但服务端为空的元素里凭空多出一个文字节点会触发水合失败，
 * 整棵树被重建，脚本做的修改全部丢失。
 */

/** `/e/2017-07-18-live-01/`、`/e/2017-07-18/` 取出 `2017-07-18`；其余（含不存在的日历日）返回 null。 */
export function entryDayFromPath(pathname: string): string | null {
  const match = /^\/e\/(20\d\d)-(\d\d)-(\d\d)(?:-[^/]*)?\/?$/.exec(pathname)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const probe = new Date(Date.UTC(year, month - 1, day))
  if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) return null
  return `${match[1]}-${match[2]}-${match[3]}`
}

/** 录播室里列出这一天的地址。 */
export function entryDayHref(date: string): string {
  return `/archive/?q=${date}`
}

/** 404 页里链接和日期占位的元素 id（脚本按它们找位置）。 */
export const ENTRY_DAY_LINK_ID = 'entry-day-link'
export const ENTRY_DAY_DATE_ID = 'entry-day-date'

/** 内联脚本：逻辑同 `entryDayFromPath` + `entryDayHref`，没匹配就什么都不做。 */
export const ENTRY_DAY_LINK_SCRIPT =
  "(function(){var m=/^\\/e\\/(20\\d\\d)-(\\d\\d)-(\\d\\d)(?:-[^/]*)?\\/?$/.exec(location.pathname);if(!m)return;" +
  "var y=+m[1],o=+m[2],d=+m[3],t=new Date(Date.UTC(y,o-1,d));" +
  "if(t.getUTCFullYear()!==y||t.getUTCMonth()!==o-1||t.getUTCDate()!==d)return;" +
  "var k=m[1]+'-'+m[2]+'-'+m[3],a=document.getElementById('" + ENTRY_DAY_LINK_ID + "');if(!a)return;" +
  "var s=document.getElementById('" + ENTRY_DAY_DATE_ID + "');if(s)s.setAttribute('data-d',k);" +
  "a.href='/archive/?q='+k;a.hidden=false})()"
