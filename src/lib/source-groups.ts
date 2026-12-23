import { detectPlatform } from './platforms'

type GroupableSource = { url: string; kind: string; accountName?: string; label?: string; entryTitle: string }

/** 一个录播号在这一场里的全部投稿；`indexes` 指回原来的 sources 下标，选中状态与锚点都不变。 */
export type SourceGroup = { key: string; indexes: number[] }

/**
 * 同一个录播号常把一场录像发成几个投稿（纯净版 / 弹幕版、前半 / 后半、逐 P 登记），
 * 平铺出来像是有很多个源头。这里按「平台 + 账号 + 类型」收成一组，界面上一组一张卡。
 *
 * 只合并显示，不删来源。没登记账号的来源各自成组——认不出是谁发的，就不能说它们同源；
 * 完整录像和切片也分开，免得把切片说成录像的另一个版本。
 */
export function groupSources(sources: GroupableSource[]): SourceGroup[] {
  const groups = new Map<string, SourceGroup>()
  sources.forEach((source, index) => {
    const key = source.accountName
      ? `${detectPlatform(source.url) ?? ''}|${source.accountName}|${source.kind}`
      : `#${index}`
    const group = groups.get(key)
    if (group) group.indexes.push(index)
    else groups.set(key, { key, indexes: [index] })
  })
  return [...groups.values()]
}

/** 组内每个版本按钮上的字：说明 → 链接指向的分 P → 原条目标题 → 「第 N 份」；重名时补序号。 */
export function sourceVersionNames(versions: GroupableSource[], pageTitle: string): string[] {
  const names = versions.map((source, index) => {
    if (source.label) return source.label
    const page = /[?&]p=(\d+)/.exec(source.url)
    if (page) return `P${page[1]}`
    return source.entryTitle !== pageTitle ? source.entryTitle : `第 ${index + 1} 份`
  })
  return names.map((name, index) =>
    names.indexOf(name) === names.lastIndexOf(name) ? name : `${name} · ${names.slice(0, index + 1).filter((n) => n === name).length}`,
  )
}
