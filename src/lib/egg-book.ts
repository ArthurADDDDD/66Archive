import { getLiveStage } from './live-stage'

/**
 * 彩蛋手册：路上、时光机里、最后一幕藏了哪些小东西，这台浏览器找到过哪几样。
 * 哪儿碰到了就在哪儿 `markEgg` 一笔；手册（WalkTools）自己来看。字在 SITE_COPY.texts 里，第一行是名字，第二行是怎么找。
 * 维护者 2026.12.25 定的：希望大家全探到，所以手册里直接写在哪儿、怎么弄，没找到的只遮住名字。
 * 有几个特别难的例外：没找到之前名字和找法都是「？？？」，单放在手册最后，见 `SECRETS`。
 * 平常的全找齐以后，手册会说去网站最底下点五下维护者的名字，点了就全揭开（见 FooterMaker）。
 */
export type EggPlace = 'road' | 'tunnel' | 'night' | 'site'
export const EGGS = [
  { id: 'letter', place: 'road', text: 'home-egg-letter' },
  { id: 'eric', place: 'road', text: 'home-egg-eric' },
  { id: 'ore', place: 'road', text: 'home-egg-ore' },
  { id: 'newton', place: 'road', text: 'home-egg-newton' },
  { id: 'wreck', place: 'road', text: 'home-egg-wreck' },
  { id: 'moga', place: 'road', text: 'home-egg-moga' },
  { id: 'quiz', place: 'road', text: 'home-egg-quiz' },
  { id: 'ball', place: 'road', text: 'home-egg-ball' },
  { id: 'empress', place: 'road', text: 'home-egg-empress' },
  { id: 'flag', place: 'road', text: 'home-egg-flag' },
  { id: 'pool', place: 'road', text: 'home-egg-pool' },
  { id: 'star', place: 'road', text: 'home-egg-star' },
  { id: 'lamp', place: 'road', text: 'home-egg-lamp-step' },
  { id: 'orange', place: 'road', text: 'home-egg-orange' },
  { id: 'stone', place: 'road', text: 'home-egg-stone' },
  { id: 'yarn', place: 'road', text: 'home-egg-yarn' },
  { id: 'balloon', place: 'road', text: 'home-egg-balloon' },
  { id: 'pear', place: 'road', text: 'home-egg-pear' },
  { id: 'swing', place: 'road', text: 'home-egg-swing' },
  { id: 'big', place: 'road', text: 'home-egg-big-letters' },
  { id: 'cartop', place: 'road', text: 'home-egg-own-car' },
  { id: 'ramp', place: 'road', text: 'home-egg-ramp' },
  { id: 'limo', place: 'road', text: 'home-egg-limo' },
  { id: 'heart', place: 'road', text: 'home-egg-heart' },
  { id: 'skins', place: 'road', text: 'home-egg-skins' },
  { id: 'leaf', place: 'road', text: 'home-egg-leaf' },
  { id: 'cloud', place: 'road', text: 'home-egg-cloud' },
  { id: 'raid', place: 'road', text: 'home-egg-raid' },
  { id: 'photo', place: 'road', text: 'home-egg-photo' },
  { id: 'platinum', place: 'road', text: 'home-egg-platinum' },
  { id: 'slime', place: 'tunnel', text: 'home-egg-slime' },
  { id: 'petals', place: 'tunnel', text: 'home-egg-petals' },
  { id: 'blow', place: 'tunnel', text: 'home-egg-blow' },
  { id: 'notes', place: 'tunnel', text: 'home-egg-notes' },
  { id: 'hook', place: 'tunnel', text: 'home-egg-hook' },
  { id: 'moon', place: 'night', text: 'home-egg-moon' },
  { id: 'city', place: 'night', text: 'home-egg-city' },
  { id: 'glow', place: 'night', text: 'home-egg-glow' },
  { id: 'rack', place: 'night', text: 'home-egg-rack' },
  { id: 'head', place: 'night', text: 'home-egg-head' },
  { id: 'brush', place: 'night', text: 'home-egg-brush' },
  { id: 'loop', place: 'night', text: 'home-egg-loop' },
  { id: 'radio', place: 'site', text: 'home-egg-radio' },
  { id: 'name', place: 'site', text: 'home-egg-name' },
] as const satisfies readonly { id: string; place: EggPlace; text: string }[]
export type EggId = (typeof EGGS)[number]['id']
/** 隐藏成就：要走完全程、连着做好几步才拿得到的。拿到之前手册里什么都不透露 */
export const SECRETS: readonly EggId[] = ['eric', 'quiz', 'star', 'limo', 'swing', 'platinum', 'loop', 'radio', 'name']
/** 平常那些全找齐了：手册里告诉他去页脚点名字 */
export const foundAllPlain = (list: readonly string[]) => EGGS.every((egg) => SECRETS.includes(egg.id) || list.includes(egg.id))
/** 在页脚点过五下名字：隐藏成就的名字和找法全揭开 */
export const secretsShown = (list: readonly string[]) => list.includes('name')

const KEY = 'chronicle-66-eggs'
const NONE: readonly EggId[] = []
let found: readonly EggId[] | null = null
const watchers = new Set<() => void>()

export function foundEggs(): readonly EggId[] {
  if (typeof window === 'undefined') return NONE
  if (found) return found
  try {
    const kept: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? '[]')
    found = Array.isArray(kept) ? EGGS.filter((egg) => kept.includes(egg.id)).map((egg) => egg.id) : NONE
  } catch {
    // 隐私模式读不到、内容坏了：当作一个都没找到
    found = NONE
  }
  return found
}
export const noEggs = () => NONE

export function markEgg(id: EggId): void {
  // 后台摆着场改字的时候碰到的不算
  if (getLiveStage()) return
  const had = foundEggs()
  if (had.includes(id)) return
  found = [...had, id]
  try { window.localStorage.setItem(KEY, JSON.stringify(found)) } catch { /* 存不了就只记这一次 */ }
  for (const tell of watchers) tell()
}

/** 从头来过：手册清空 */
export function forgetEggs(): void {
  found = NONE
  try { window.localStorage.removeItem(KEY) } catch { /* 本来就没存下 */ }
  for (const tell of watchers) tell()
}

export function watchEggs(tell: () => void): () => void {
  watchers.add(tell)
  return () => { watchers.delete(tell) }
}
