/* flex 里的 gap：只有 Chromium 84、iOS 14.5 以前的浏览器才会来取这一份（见 src/lib/old-browser.ts），用外边距补上。 */
(function (d) {
  var seen = new WeakSet()
  function fix(box) {
    var style = getComputedStyle(box)
    if (style.display !== 'flex' && style.display !== 'inline-flex') return
    var across = parseFloat(style.columnGap) || 0
    var down = parseFloat(style.rowGap) || 0
    if (!across && !down) return
    var column = style.flexDirection.indexOf('column') === 0
    var wraps = style.flexWrap !== 'nowrap'
    var first = true
    for (var i = 0; i < box.children.length; i++) {
      var child = box.children[i]
      var own = getComputedStyle(child)
      if (own.display === 'none' || own.position === 'absolute' || own.position === 'fixed') continue
      if (!seen.has(child)) {
        seen.add(child)
        if (column) { if (!first && !child.style.marginTop) child.style.marginTop = (parseFloat(own.marginTop) || 0) + down + 'px' }
        // 会换行的那种：右边和下面留，换到哪一行都隔得开
        else if (wraps) { if (!child.style.marginRight) child.style.marginRight = (parseFloat(own.marginRight) || 0) + across + 'px'; if (!child.style.marginBottom) child.style.marginBottom = (parseFloat(own.marginBottom) || 0) + down + 'px' }
        // `ml-auto` 靠右站的不动
        else if (!first && !child.style.marginLeft && !/(^|\s)m[lx]-auto/.test(child.className)) child.style.marginLeft = (parseFloat(own.marginLeft) || 0) + across + 'px'
      }
      // 后面直接跟着字的（小色块 + 文字）
      var after = child.nextSibling
      if (!column && !wraps && after && after.nodeType === 3 && after.data.trim() && !child.style.marginRight) child.style.marginRight = (parseFloat(own.marginRight) || 0) + across + 'px'
      first = false
    }
  }
  function walk(node) {
    if (node.nodeType !== 1 || node.namespaceURI !== 'http://www.w3.org/1999/xhtml' || (node.classList && node.classList.contains('walk__world'))) return
    fix(node)
    for (var i = 0; i < node.children.length; i++) walk(node.children[i])
  }
  var fresh = []
  function later(changes) {
    if (!fresh.length) setTimeout(function () {
      var list = fresh
      fresh = []
      list.forEach(function (node) { if (node.isConnected) walk(node) })
    }, 60)
    changes.forEach(function (change) { if (change.addedNodes.length && fresh.indexOf(change.target) < 0) fresh.push(change.target) })
  }
  function start() { walk(d.body); new MutationObserver(later).observe(d.body, { childList: true, subtree: true }) }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start()
})(document)
