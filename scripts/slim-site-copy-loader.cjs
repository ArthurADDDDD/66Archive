/**
 * 打浏览器那一份包时，把 `site-copy.ts` 里每句文字的 `group` / `label` 去掉：那两项只给后台列表用，页面只认 `id` 和 `text`。
 * 八百多条加起来，全站每一页都少下八 KB（压缩后）。源码、类型、构建期读到的都还是完整的。
 */
module.exports = function slimSiteCopy(source) {
  const text = "'(?:[^'\\\\\\n]|\\\\.)*'"
  return source.replace(new RegExp(`(\\{ id: ${text}), group: ${text}, label: ${text}`, 'g'), '$1')
}
