/**
 * 路有七千格长，手机一屏只看得见一百多格。离画面远的东西整个收起来（`data-far`，见 globals.css）：
 * 不排版、不画、它自己的小动画也不转，走近了再放出来。只看它摆在第几格，不去量页面。
 *
 * 自己会挪地方的（出租车、敞篷车、艾瑞克、那口罐子）标 `data-roams`，走着的人不写 `left`，都不归这里管。
 */
const CELLS = /\* (-?[\d.]+)\)$/
const cellsOf = (value: string | undefined) => { const found = CELLS.exec(value ?? ''); return found ? Number(found[1]) : null }

/** 画面两边各多留几格：招牌比它底下的东西宽；快走到了也要先画好 */
export const MARGIN = 70
/** 走出这么多格才重新看一遍 */
const EVERY = 12

type Item = { node: Element; from: number; to: number; shown: boolean }

export function createSight(world: Element) {
  let list: Item[] = []
  /** 上一次看的时候，眼前是第几格到第几格 */
  let last = [NaN, NaN]
  /** 路上多了、少了东西：重新认一遍 */
  const gather = () => {
    list = [...world.children].flatMap((node) => {
      const { style } = node as HTMLElement
      const from = style ? cellsOf(style.left) : null
      if (from === null || node.hasAttribute('data-roams')) return []
      const art = node instanceof SVGElement ? node : node.querySelector('svg')
      const wide = cellsOf(style.width) ?? cellsOf(art?.style.width) ?? 0
      // 救护车会往前开一段
      return [{ node, from, to: from + wide + Number(style.getPropertyValue('--drives') || 0), shown: !node.hasAttribute('data-far') }]
    })
    last = [NaN, NaN]
  }
  /** 眼前是第几格到第几格 */
  const look = (from: number, to: number) => {
    if (Math.abs(from - last[0]) < EVERY && Math.abs(to - last[1]) < EVERY) return
    last = [from, to]
    const [low, high] = [from - MARGIN, to + MARGIN]
    for (const item of list) {
      const show = item.to >= low && item.from <= high
      if (show === item.shown) continue
      item.shown = show
      item.node.toggleAttribute('data-far', !show)
    }
  }
  gather()
  return { gather, look }
}
