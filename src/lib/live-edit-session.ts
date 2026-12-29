import { SITE_COPY } from './site-copy'
import {
  parseNarrative,
  parseSiteCopy,
  type LiveAct,
  type LiveBeat,
  type LiveContent,
  type LiveNarrative,
  type LiveSiteCopy,
} from './live-content'
import { liveScenes, SPEAKERS, spotOf } from './live-script'
import { getLiveStage, setLiveStage } from './live-stage'
import { LIVE_EDIT_SOURCE, type LiveEditDraft, type LiveEditKey, type LiveEditSession } from './live-edit'

/**
 * 现场编辑会话（按需加载，普通访客永远不会下载这个文件）。
 *
 * ## 怎么知道页面上哪句话是哪条
 *
 * 不去逐个组件加标注——几百处 `<SiteText>`、`t()`、区块标题散在几十个组件里，
 * 很多还是作为字符串属性一路传下去的。这里在**内容进入组件之前**给每一段文字
 * 末尾接一个不可见标记（Unicode 的默认可忽略字符，浏览器不绘制），标记里编着
 * 这段文字在登记表里的序号。组件照常渲染，标记跟着文字落进 DOM；之后扫一遍
 * 文本节点就知道每句话从哪来。
 *
 * 档案数据（节目简介、游戏名、条目标题）是构建期烤进 HTML 的，不经过这里，
 * 所以由后台把原文发过来，按「元素的完整文字等于这句原文」去认。
 *
 * 只有编辑会话里的内容带标记；会话结束或刷新后一切照旧。
 */

const DIGITS = [0x200b, 0x200c, 0x200d, 0x2060].map((code) => String.fromCharCode(code))
const OPEN = String.fromCharCode(0x2063)
const CLOSE = String.fromCharCode(0x2064)
const MARKER = new RegExp('\\u2063([\\u200b\\u200c\\u200d\\u2060]+)\\u2064', 'g')
const ANY_MARKER = new RegExp('\\u2063[\\u200b\\u200c\\u200d\\u2060]+\\u2064', 'g')

const ATTR = 'data-i6-edit'
/** 画廊照片（缩略图卡片、灯箱大图）带着它的 id，见 GalleryBoard。 */
const PHOTO_ATTR = 'data-gallery-photo'
const UI_ID = 'i6-live-edit-ui'
const STYLE_ID = 'i6-live-edit-style'
const MARKED_ATTRIBUTES = ['placeholder', 'aria-label', 'title', 'alt'] as const
const SKIP_TAGS = new Set(['script', 'style', 'noscript', 'template', 'svg', 'iframe', 'video', 'audio', 'canvas'])
const INVENTORY_LIMIT = 400

type Kind = 'now' | 'publish'
type Path = (string | number)[]

const kindOf = (key: LiveEditKey): Kind => (key.doc === 'copy' || key.doc === 'narrative' ? 'now' : 'publish')
const keyId = (key: LiveEditKey) => `${key.doc}:${JSON.stringify(key.path)}`
const normalize = (text: string) => text.replace(ANY_MARKER, '').replace(/\s+/g, ' ').trim()

const BASELINE_TEXT = new Map(SITE_COPY.texts.map((item) => [item.id, item.text]))

export function startLiveEditSession(
  host: Window,
  origin: string,
  onDraft: (draft: LiveEditDraft) => void,
): LiveEditSession {
  // --- 登记表：一处文字 ↔ 一个序号 -------------------------------------------
  const keys: LiveEditKey[] = []
  const indexById = new Map<string, number>()

  const markerFor = (key: LiveEditKey): string => {
    const id = keyId(key)
    let index = indexById.get(id)
    if (index === undefined) {
      index = keys.length
      keys.push(key)
      indexById.set(id, index)
    }
    let digits = ''
    let rest = index
    do {
      digits = DIGITS[rest & 3] + digits
      rest >>= 2
    } while (rest > 0)
    return OPEN + digits + CLOSE
  }

  const decode = (digits: string): LiveEditKey | undefined => {
    let index = 0
    for (const char of digits) index = index * 4 + DIGITS.indexOf(char)
    return keys[index]
  }

  /**
   * 空串不加标记：组件大量用「有字才渲染」来决定显示与否，给空串加标记会把
   * 后台刻意留空的小标重新显示出来。换行前也补一个——按行拆段的组件
   * （`SiteTextParagraphs`）每一段都要能点。
   */
  const mark = (text: string, key: LiveEditKey): string => {
    if (text === '') return text
    const marker = markerFor(key)
    return text.replace(/\n/g, `${marker}\n`) + marker
  }

  // --- 给内容接标记 ---------------------------------------------------------
  const encodeCopy = (copy: LiveSiteCopy): LiveSiteCopy => {
    const c = (text: string, path: Path) => mark(text, { doc: 'copy', path })
    const block = (scope: 'homeSections' | 'pages') => (item: LiveSiteCopy['pages'][number]) => ({
      id: item.id,
      eyebrow: c(item.eyebrow, [scope, `@${item.id}`, 'eyebrow']),
      title: c(item.title, [scope, `@${item.id}`, 'title']),
      lede: c(item.lede, [scope, `@${item.id}`, 'lede']),
      // 整块隐藏的开关要跟着草稿走：后台点「隐藏这一整块」，左边立刻压暗标注。
      ...(item.hidden ? { hidden: true } : {}),
    })
    return {
      site: copy.site,
      nav: copy.nav.map((item) => ({ id: item.id, label: c(item.label, ['nav', `@${item.id}`, 'label']) })),
      hero: {
        status: c(copy.hero.status, ['hero', 'status']),
        eyebrow: c(copy.hero.eyebrow, ['hero', 'eyebrow']),
        title: c(copy.hero.title, ['hero', 'title']),
        body: copy.hero.body.map((line, index) => c(line, ['hero', 'body', index])),
        primaryAction: c(copy.hero.primaryAction, ['hero', 'primaryAction']),
        secondaryAction: c(copy.hero.secondaryAction, ['hero', 'secondaryAction']),
      },
      homeSections: copy.homeSections.map(block('homeSections')),
      rooms: copy.rooms.map((room) => ({
        id: room.id,
        kicker: c(room.kicker, ['rooms', `@${room.id}`, 'kicker']),
        title: c(room.title, ['rooms', `@${room.id}`, 'title']),
        body: c(room.body, ['rooms', `@${room.id}`, 'body']),
      })),
      pages: copy.pages.map(block('pages')),
      maintainers: copy.maintainers.map((person) => ({
        id: person.id,
        name: c(person.name, ['maintainers', `@${person.id}`, 'name']),
        role: c(person.role, ['maintainers', `@${person.id}`, 'role']),
      })),
      // 后台留空的句子在页面上显示默认文字，也得能点——把默认文字接上标记放进来。
      texts: copy.texts.map((item) => ({
        id: item.id,
        text: c(item.text.trim() !== '' ? item.text : (BASELINE_TEXT.get(item.id) ?? ''), ['texts', `@${item.id}`, 'text']),
      })),
    }
  }

  /**
   * 叙事里只标纯展示文字。`date`（编年史按它归年）、`chips`（蒙太奇按它取素材）、
   * `emphasis`（含构建期占位符）、颜色和规格都参与逻辑，不能碰。
   */
  const encodeNarrative = (narrative: LiveNarrative): LiveNarrative => {
    const n = (text: string, path: Path) => mark(text, { doc: 'narrative', path })
    const beat = (base: Path) => (item: LiveBeat): LiveBeat => {
      const at = [...base, 'beats', `@${item.id}`]
      return {
        ...item,
        kicker: n(item.kicker, [...at, 'kicker']),
        title: n(item.title, [...at, 'title']),
        body: n(item.body, [...at, 'body']),
        tail: n(item.tail, [...at, 'tail']),
        footnote: { ...item.footnote, text: n(item.footnote.text, [...at, 'footnote', 'text']) },
      }
    }
    const act = (scope: 'homeActs' | 'storyActs') => (item: LiveAct): LiveAct => {
      const at: Path = [scope, `@${item.id}`]
      return {
        ...item,
        kicker: n(item.kicker, [...at, 'kicker']),
        title: n(item.title, [...at, 'title']),
        body: item.body.map((line, index) => n(line, [...at, 'body', index])),
        label: n(item.label, [...at, 'label']),
        years: n(item.years, [...at, 'years']),
        closer: { line: n(item.closer.line, [...at, 'closer', 'line']), tail: n(item.closer.tail, [...at, 'closer', 'tail']) },
        beats: item.beats.map(beat(at)),
      }
    }
    return {
      homeActs: narrative.homeActs.map(act('homeActs')),
      storyActs: narrative.storyActs.map(act('storyActs')),
      highlights: narrative.highlights.map((item) => ({
        ...item,
        kicker: n(item.kicker, ['highlights', `@${item.id}`, 'kicker']),
        title: n(item.title, ['highlights', `@${item.id}`, 'title']),
        body: n(item.body, ['highlights', `@${item.id}`, 'body']),
      })),
      deletedIds: narrative.deletedIds,
    }
  }

  /**
   * 锚定条目的封面是公开接口按档案现算的，后台文档里没有。后台对新选的锚点会自己带上，
   * 其余的从线上那份补过来。
   */
  const withLiveCovers = (draft: LiveNarrative, live: LiveNarrative | null): LiveNarrative => {
    if (!live) return draft
    const merge = (acts: LiveAct[], liveActs: LiveAct[]): LiveAct[] =>
      acts.map((act) => {
        const liveAct = liveActs.find((candidate) => candidate.id === act.id)
        if (!liveAct) return act
        return {
          ...act,
          beats: act.beats.map((beat) => {
            if (beat.entryCover !== undefined) return beat
            const liveBeat = liveAct.beats.find((candidate) => candidate.id === beat.id)
            return liveBeat && liveBeat.entryId === beat.entryId ? { ...beat, entryCover: liveBeat.entryCover } : beat
          }),
        }
      })
    return { ...draft, homeActs: merge(draft.homeActs, live.homeActs), storyActs: merge(draft.storyActs, live.storyActs) }
  }

  const apply = (content: LiveContent, draft: LiveEditDraft | null): LiveContent => {
    const copy = draft?.copy ?? content.copy
    const narrative = draft?.narrative ? withLiveCovers(draft.narrative, content.narrative) : content.narrative
    scheduleScan()
    return {
      copy: copy ? encodeCopy(copy) : null,
      narrative: narrative ? encodeNarrative(narrative) : null,
      editorial: content.editorial,
    }
  }

  // --- 页面上的描边与点选 ---------------------------------------------------
  let editing = true
  let elementKeys = new Map<Element, LiveEditKey[]>()
  let publishIndex = new Map<string, LiveEditKey[]>()
  let frames = new Set<Element>()
  let selected = new Set<string>()
  let hovered: Element | null = null
  /** 后台暂存了「隐藏」/「移出精选」的照片 id，由后台推来（'gallery-marks'）。 */
  let photoMarks = { hidden: new Set<string>(), unfeatured: new Set<string>() }
  let selectedPhoto: string | null = null
  let lastInventory = ''
  let lastPath = ''
  let scanTimer: number | null = null

  const post = (message: Record<string, unknown>) => host.postMessage({ source: LIVE_EDIT_SOURCE, ...message }, origin)

  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent = `
html.i6-edit-outlines [${ATTR}~="now"]{outline:1px solid rgba(52,211,153,.55);outline-offset:2px}
html.i6-edit-outlines [${ATTR}~="publish"]{outline:1px dashed rgba(245,158,11,.8);outline-offset:2px}
html.i6-editing [${ATTR}]{cursor:pointer}
[${ATTR}].i6-edit-hover{outline:2px solid rgba(52,211,153,.95)!important;outline-offset:2px;background-color:rgba(52,211,153,.1)}
[${ATTR}~="publish"].i6-edit-hover{outline:2px dashed #f59e0b!important;background-color:rgba(245,158,11,.1)}
[${ATTR}].i6-edit-selected{outline:2px solid #34d399!important;outline-offset:2px;background-color:rgba(52,211,153,.16)}
[${ATTR}~="publish"].i6-edit-selected{outline:2px solid #f59e0b!important;background-color:rgba(245,158,11,.16)}
html.i6-editing .walk__say[${ATTR}]{background-color:rgb(var(--c-ink))}
[${ATTR}].i6-edit-flash{animation:i6-edit-flash 1.4s ease-out}
html.i6-editing [${PHOTO_ATTR}]{cursor:pointer}
html.i6-editing .walk__say{pointer-events:auto!important;z-index:40}
[${PHOTO_ATTR}].i6-photo-hover{outline:2px solid #60a5fa!important;outline-offset:2px}
[${PHOTO_ATTR}].i6-photo-selected{outline:3px solid #60a5fa!important;outline-offset:2px}
[${PHOTO_ATTR}].i6-photo-hidden,[${PHOTO_ATTR}].i6-photo-unfeatured{opacity:.35;filter:grayscale(1)}
div[${PHOTO_ATTR}].i6-photo-hidden,article[${PHOTO_ATTR}].i6-photo-hidden,article[${PHOTO_ATTR}].i6-photo-unfeatured{position:relative}
div[${PHOTO_ATTR}].i6-photo-hidden::after,article[${PHOTO_ATTR}].i6-photo-hidden::after,article[${PHOTO_ATTR}].i6-photo-unfeatured::after{position:absolute;left:6px;top:6px;z-index:5;padding:1px 6px;border-radius:4px;background:#f87171;color:#0b0d12;font:600 11px/1.5 system-ui,-apple-system,"PingFang SC",sans-serif;pointer-events:none}
div[${PHOTO_ATTR}].i6-photo-hidden::after,article[${PHOTO_ATTR}].i6-photo-hidden::after{content:"已隐藏 · 待发布"}
article[${PHOTO_ATTR}].i6-photo-unfeatured::after{content:"已移出精选 · 待发布";background:#fbbf24}
[data-i6-hidden]{opacity:.45;outline:2px dashed #f87171;outline-offset:4px;position:relative}
[data-i6-hidden]::before{content:"已隐藏 · 访客看不到";position:absolute;right:12px;top:12px;z-index:5;padding:1px 8px;border-radius:4px;background:#f87171;color:#0b0d12;font:600 12px/1.6 system-ui,-apple-system,"PingFang SC",sans-serif}
@keyframes i6-edit-flash{0%{box-shadow:0 0 0 8px rgba(255,255,255,.4)}100%{box-shadow:0 0 0 0 rgba(255,255,255,0)}}
#${UI_ID}{position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;padding:2px 7px;border-radius:4px;font:600 12px/1.5 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;color:#0b0d12;white-space:nowrap;display:none}
`
  document.head.appendChild(style)
  const tip = document.createElement('div')
  tip.id = UI_ID
  document.body.appendChild(tip)
  document.documentElement.classList.add('i6-editing', 'i6-edit-outlines')

  const textPreview = (element: Element) => normalize(element.textContent ?? '').slice(0, 80)

  /** 只有读屏名字能改的大容器（时光机整个弹层之类）：点里面的空处不算点它，不然里面什么都点不到。它的名字在清单里改。 */
  const isFrame = (element: Element) => element.matches('dialog, section, nav, main, article, aside, div, ul, ol, form, figure, fieldset')

  const scan = () => {
    scanTimer = null
    const written = new Set<Element>()
    const next = new Map<Element, Map<string, LiveEditKey>>()
    const add = (element: Element, key: LiveEditKey) => {
      let entry = next.get(element)
      if (!entry) {
        entry = new Map()
        next.set(element, entry)
      }
      entry.set(keyId(key), key)
    }

    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node = texts.nextNode(); node; node = texts.nextNode()) {
      const value = node.nodeValue
      if (!value || !value.includes(OPEN)) continue
      const element = node.parentElement
      if (!element || element.id === UI_ID) continue
      MARKER.lastIndex = 0
      for (let match = MARKER.exec(value); match; match = MARKER.exec(value)) {
        const key = decode(match[1]!)
        if (key) { add(element, key); written.add(element) }
      }
    }

    const selector = MARKED_ATTRIBUTES.map((name) => `[${name}]`).join(',')
    for (const element of document.body.querySelectorAll(selector)) {
      for (const name of MARKED_ATTRIBUTES) {
        const value = element.getAttribute(name)
        if (!value || !value.includes(OPEN)) continue
        MARKER.lastIndex = 0
        for (let match = MARKER.exec(value); match; match = MARKER.exec(value)) {
          const key = decode(match[1]!)
          if (key) add(element, key)
        }
      }
    }

    // 档案数据：元素的完整文字等于某条原文。取最里层——外面那层只包着它时文字也一样。
    if (publishIndex.size > 0) {
      const candidates = new Map<Element, string>()
      const elements = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT, {
        acceptNode: (node) =>
          SKIP_TAGS.has((node as Element).tagName.toLowerCase()) || (node as Element).id === UI_ID
            ? NodeFilter.FILTER_REJECT
            : NodeFilter.FILTER_ACCEPT,
      })
      for (let node = elements.nextNode(); node; node = elements.nextNode()) {
        const element = node as Element
        if (element.childElementCount > 12) continue
        const raw = element.textContent ?? ''
        if (raw.length < 2 || raw.length > 2400) continue
        const text = normalize(raw)
        if (publishIndex.has(text)) candidates.set(element, text)
      }
      for (const [element, text] of candidates) {
        let parent = element.parentElement
        while (parent && candidates.get(parent) === text) {
          candidates.delete(parent)
          parent = parent.parentElement
        }
      }
      for (const [element, text] of candidates) for (const key of publishIndex.get(text) ?? []) { add(element, key); written.add(element) }
    }
    frames = new Set([...next.keys()].filter((element) => !written.has(element) && isFrame(element)))

    for (const element of elementKeys.keys()) {
      if (!next.has(element)) element.removeAttribute(ATTR)
    }
    elementKeys = new Map()
    for (const [element, entry] of next) {
      const list = [...entry.values()]
      elementKeys.set(element, list)
      const kinds = [...new Set(list.map(kindOf))].sort().join(' ')
      if (element.getAttribute(ATTR) !== kinds) element.setAttribute(ATTR, kinds)
    }
    paintSelection()
    paintPhotos()
    report()
  }

  const paintPhotos = () => {
    for (const element of document.body.querySelectorAll(`[${PHOTO_ATTR}]`)) {
      const id = element.getAttribute(PHOTO_ATTR) ?? ''
      element.classList.toggle('i6-photo-hidden', photoMarks.hidden.has(id))
      // 「移出精选」只在纪念版的卡片上标：全量里它本来就该在。
      element.classList.toggle('i6-photo-unfeatured', element.hasAttribute('data-gallery-featured') && photoMarks.unfeatured.has(id))
      element.classList.toggle('i6-photo-selected', id === selectedPhoto)
    }
  }

  const scenes = liveScenes()
  /** 摆哪一场、停住哪一句。`text` 不给，或者换了一场、换了站的地方，小游戏就重开；同一场里换一句只换停住的那句。`text` 是 null：停住的那句放下，别的不动。 */
  const setScene = (id: unknown, text: unknown) => {
    const scene = scenes.find((one) => one.id === id)
    if (!scene) { setLiveStage(null); return }
    const now = getLiveStage()
    if (text === null) { if (now) setLiveStage({ ...now, text: null, who: null }); return }
    const line = typeof text === 'string' && scene.texts.includes(text) ? text : null
    const spot = spotOf(scene, line)
    const same = line !== null && now?.texts === scene.texts && JSON.stringify(now.spot) === JSON.stringify(spot)
    setLiveStage({ n: same ? now.n : (now?.n ?? 0) + 1, title: scene.title, spot, texts: scene.texts, text: line, who: line ? SPEAKERS[line] ?? null : null })
    // 手机上改字时预览是藏着的，那时滚不动：再点「在画面里看」还是同一句，也要滚过去
    document.getElementById('home-top')?.scrollIntoView({ block: 'start' })
    scheduleScan()
  }

  const scheduleScan = () => {
    if (scanTimer !== null) return
    scanTimer = window.setTimeout(scan, 160)
  }

  const report = () => {
    const path = window.location.pathname
    if (path !== lastPath) {
      lastPath = path
      post({ type: 'location', path, title: document.title })
      // 小游戏的剧本只在首页有；离开首页就收掉
      if (path === '/') post({ type: 'script', scenes })
      else { setLiveStage(null); post({ type: 'script', scenes: [] }) }
    }
    const seen = new Set<string>()
    const items: { key: LiveEditKey; text: string }[] = []
    let total = 0
    for (const [element, list] of elementKeys) {
      for (const key of list) {
        const id = keyId(key)
        if (seen.has(id)) continue
        seen.add(id)
        total += 1
        if (items.length < INVENTORY_LIMIT) items.push({ key, text: textPreview(element) })
      }
    }
    const serialized = JSON.stringify([path, total, items])
    if (serialized === lastInventory) return
    lastInventory = serialized
    post({ type: 'inventory', path, total, items })
  }

  const paintSelection = () => {
    for (const [element, list] of elementKeys) {
      element.classList.toggle('i6-edit-selected', list.some((key) => selected.has(keyId(key))))
    }
  }

  const editableFrom = (target: EventTarget | null): Element | null => {
    if (!editing || !(target instanceof Element)) return null
    // 小游戏的方向键、跳、往前走照常按：拦下来的话，改字的时候就哪儿也去不了。上面的字在剧本里改。
    if (target.closest('[data-i6-play] button')) return null
    const element = target.closest(`[${ATTR}]`)
    return element && elementKeys.has(element) && !frames.has(element) ? element : null
  }

  /** 文字优先：照片卡片里如果有可改的字，点字就是改字；点在别处才算选中照片。 */
  const photoFrom = (target: EventTarget | null): Element | null => {
    if (!editing || !(target instanceof Element) || editableFrom(target)) return null
    return target.closest(`[${PHOTO_ATTR}]`)
  }

  /**
   * 页内切换控件：画廊的「纪念版 / 全量版 / 超级大合集」这类标签、展开收起、开关按钮。
   * 它们的字可以改，但它们同时是进入另一块内容的唯一入口——以前点上去只会选中字，
   * 切不过去，那一栏里的说明文字就永远点不到。所以这类控件：照常切换，同时选中它的字。
   * 链接不在此列：点链接会整页跳走，仍然只选中。
   */
  const pageControlFrom = (target: EventTarget | null): Element | null =>
    target instanceof Element
      ? target.closest('[role="tab"], button[aria-pressed], button[aria-expanded], summary')
      : null

  const setHover = (element: Element | null) => {
    if (hovered === element) return
    hovered?.classList.remove('i6-edit-hover', 'i6-photo-hover')
    hovered = element
    if (!element) {
      tip.style.display = 'none'
      return
    }
    if (!elementKeys.has(element)) {
      element.classList.add('i6-photo-hover')
      tip.textContent = '照片 · 点选可隐藏或移出精选'
      tip.style.background = '#60a5fa'
    } else {
      element.classList.add('i6-edit-hover')
      const kinds = new Set((elementKeys.get(element) ?? []).map(kindOf))
      const kind = kinds.has('now') && kinds.has('publish') ? '立即生效 · 需发布' : kinds.has('publish') ? '需发布' : '立即生效'
      tip.textContent = pageControlFrom(element) ? `${kind} · 点击同时切换` : kind
      tip.style.background = kinds.has('publish') && !kinds.has('now') ? '#f59e0b' : '#34d399'
    }
    const rect = element.getBoundingClientRect()
    tip.style.display = 'block'
    tip.style.transform = `translate(${Math.max(0, Math.round(rect.left))}px, ${Math.max(0, Math.round(rect.top - 24))}px)`
  }

  const onOver = (event: Event) => setHover(editableFrom(event.target) ?? photoFrom(event.target))
  const onScroll = () => setHover(null)

  /** 编辑状态下点到可改的字：拦下链接跳转和翻页，改成选中。按住 Alt / Option 点照常跳转。 */
  const onPress = (event: Event) => {
    if ((event as MouseEvent).altKey) return
    if (pageControlFrom(event.target)) return
    if (editableFrom(event.target) || photoFrom(event.target)) event.stopPropagation()
  }
  const onClick = (event: MouseEvent) => {
    if (event.altKey) return
    const element = editableFrom(event.target)
    if (!element) {
      const photo = photoFrom(event.target)
      if (!photo) return
      event.preventDefault()
      event.stopPropagation()
      selectedPhoto = photo.getAttribute(PHOTO_ATTR)
      selected = new Set()
      paintSelection()
      paintPhotos()
      post({ type: 'select-photo', id: selectedPhoto, featured: photo.hasAttribute('data-gallery-featured') })
      return
    }
    if (!pageControlFrom(event.target)) {
      event.preventDefault()
      event.stopPropagation()
    }
    const list = elementKeys.get(element) ?? []
    selected = new Set(list.map(keyId))
    selectedPhoto = null
    paintSelection()
    paintPhotos()
    post({ type: 'select', items: list.map((key) => ({ key, text: textPreview(element) })) })
  }
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || (selected.size === 0 && selectedPhoto === null)) return
    selected = new Set()
    selectedPhoto = null
    paintSelection()
    paintPhotos()
    post({ type: 'select', items: [] })
  }

  const isKey = (value: unknown): value is LiveEditKey =>
    typeof value === 'object' &&
    value !== null &&
    ['copy', 'narrative', 'catalog', 'entry'].includes((value as LiveEditKey).doc) &&
    Array.isArray((value as LiveEditKey).path)

  const onMessage = (event: MessageEvent) => {
    if (event.source !== host || event.origin !== origin) return
    const data = event.data as Record<string, unknown> | null
    if (!data || data.source !== LIVE_EDIT_SOURCE) return
    switch (data.type) {
      case 'draft': {
        onDraft({
          copy: data.copy === undefined ? null : parseSiteCopy({ copy: data.copy }),
          narrative: data.narrative === undefined ? null : parseNarrative({ narrative: data.narrative }),
        })
        break
      }
      case 'publish-items': {
        const next = new Map<string, LiveEditKey[]>()
        const items = Array.isArray(data.items) ? data.items : []
        for (const item of items as { key?: unknown; text?: unknown }[]) {
          if (!isKey(item?.key) || typeof item.text !== 'string') continue
          const text = normalize(item.text)
          if (text.length < 2) continue
          next.set(text, [...(next.get(text) ?? []), item.key])
        }
        publishIndex = next
        scheduleScan()
        break
      }
      case 'options': {
        editing = data.editing !== false
        document.documentElement.classList.toggle('i6-editing', editing)
        document.documentElement.classList.toggle('i6-edit-outlines', data.outlines !== false)
        if (!editing) setHover(null)
        break
      }
      case 'stage': {
        setScene(data.scene, data.text)
        break
      }
      case 'selected': {
        const list = Array.isArray(data.keys) ? data.keys.filter(isKey) : []
        selected = new Set(list.map(keyId))
        selectedPhoto = typeof data.photo === 'string' ? data.photo : null
        paintSelection()
        paintPhotos()
        break
      }
      case 'gallery-marks': {
        const ids = (value: unknown) => new Set((Array.isArray(value) ? value : []).filter((id): id is string => typeof id === 'string'))
        photoMarks = { hidden: ids(data.hidden), unfeatured: ids(data.unfeatured) }
        paintPhotos()
        break
      }
      case 'reveal': {
        if (!isKey(data.key)) break
        const id = keyId(data.key)
        for (const [element, list] of elementKeys) {
          if (!list.some((key) => keyId(key) === id)) continue
          element.scrollIntoView({ block: 'center', behavior: 'smooth' })
          element.classList.remove('i6-edit-flash')
          void (element as HTMLElement).offsetWidth
          element.classList.add('i6-edit-flash')
          break
        }
        break
      }
    }
  }

  // 自己往 DOM 里写的属性和提示框不算页面变化，只看节点增删与文字变动。
  const observer = new MutationObserver((mutations) => {
    if (mutations.every((mutation) => mutation.target === tip || tip.contains(mutation.target))) return
    scheduleScan()
  })
  observer.observe(document.body, { childList: true, subtree: true, characterData: true })

  window.addEventListener('message', onMessage)
  document.addEventListener('mouseover', onOver, true)
  window.addEventListener('scroll', onScroll, true)
  window.addEventListener('pointerdown', onPress, true)
  window.addEventListener('mousedown', onPress, true)
  window.addEventListener('click', onClick, true)
  window.addEventListener('keydown', onKey)
  window.addEventListener('popstate', scheduleScan)

  post({ type: 'active', path: window.location.pathname })
  scheduleScan()

  return {
    apply,
    dispose: () => {
      setLiveStage(null)
      observer.disconnect()
      if (scanTimer !== null) window.clearTimeout(scanTimer)
      window.removeEventListener('message', onMessage)
      document.removeEventListener('mouseover', onOver, true)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('pointerdown', onPress, true)
      window.removeEventListener('mousedown', onPress, true)
      window.removeEventListener('click', onClick, true)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('popstate', scheduleScan)
      for (const element of elementKeys.keys()) {
        element.removeAttribute(ATTR)
        element.classList.remove('i6-edit-hover', 'i6-edit-selected', 'i6-edit-flash')
      }
      for (const element of document.body.querySelectorAll(`[${PHOTO_ATTR}]`)) {
        element.classList.remove('i6-photo-hover', 'i6-photo-selected', 'i6-photo-hidden', 'i6-photo-unfeatured')
      }
      document.documentElement.classList.remove('i6-editing', 'i6-edit-outlines')
      style.remove()
      tip.remove()
    },
  }
}
