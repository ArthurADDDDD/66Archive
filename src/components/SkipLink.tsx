'use client'

import { SiteText } from './SiteText'

/**
 * 键盘用户的第一站：跳过导航直接到正文。平时看不见，按 Tab 才出现。
 *
 * 各页的 `<main>` 写在各自的文件里（录播室、大事件还是客户端渲染的），所以点的时候现找，
 * 不要求每一页都记得挂同一个 id。
 */
export function SkipLink() {
  return (
    <a
      href="#main"
      onClick={(event) => {
        event.preventDefault()
        const main = document.querySelector('main')
        // 多数页面的页头也写在 <main> 里：落到页头后面那一块，不然下一个 Tab 还是导航。
        const header = main?.querySelector('.site-header-container')?.closest('header')
        let next = header?.nextElementSibling
        while (next?.tagName === 'SCRIPT') next = next.nextElementSibling
        const target = (next as HTMLElement | null | undefined) ?? main
        if (!target) return
        target.tabIndex = -1
        target.focus({ preventScroll: true })
        target.scrollIntoView({ block: 'start', behavior: 'instant' })
      }}
      className="sr-only bg-raised px-4 py-3 text-control text-ink shadow-hard focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100]"
    >
      <SiteText id="site-skip-link" />
    </a>
  )
}
