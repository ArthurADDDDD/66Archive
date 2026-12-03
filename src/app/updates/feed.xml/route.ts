import { fetchBakedPageCopy } from '@/lib/baked-content'
import { SITE_COPY } from '@/lib/site-copy'
import { getUpdateHistory } from '@/lib/update-notice'
import { buildUpdatesFeed } from '@/lib/updates-feed'
import { BUILD_SITE_NAME } from '@/lib/site-name-build'
import { siteOrigin } from '@/lib/site-url'

export const dynamic = 'force-static'

/**
 * `/updates/feed.xml`：更新记录的 Atom 订阅源，构建期生成静态文件。
 *
 * 数据与 `/updates/` 页同源。站名取构建期冻结的后台站点标题（与 `<title>` 同一来源），
 * 每条更新的标题与说明取构建期烤入的后台文案、没改过的退回代码里的基线——
 * 订阅源因此与发布时页面上读到的一致，后台改字后下一次部署跟着变。
 */
export async function GET() {
  const baked = await fetchBakedPageCopy([], { texts: ['updates-'] })
  const overrides = new Map((baked?.texts ?? []).map((item) => [item.id, item.text]))
  const baseline = (id: string) => SITE_COPY.texts.find((item) => item.id === id)?.text ?? ''
  const pick = (id: string) => overrides.get(id) ?? baseline(id)

  const body = buildUpdatesFeed({
    siteName: BUILD_SITE_NAME,
    title: pick('updates-title'),
    subtitle: pick('updates-lede'),
    origin: siteOrigin(),
    items: getUpdateHistory(),
    overrides,
  })
  return new Response(body, {
    headers: { 'content-type': 'application/atom+xml; charset=utf-8' },
  })
}
