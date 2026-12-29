'use client'

import { useEffect, useState } from 'react'
import { useLiveStage } from '@/lib/live-stage'
import { useSiteTexts } from './LiveContentProvider'

/** 说话的人这会儿在不在画面里 */
const heard = () => [...document.querySelectorAll('.walk__say')].some((bubble) => {
  const { left, right, top, bottom } = bubble.getBoundingClientRect()
  return left > -4 && right < window.innerWidth + 4 && bottom > 0 && top < window.innerHeight
})

/** 现场编辑点中的那一句，要是没人说（屏幕上的字幕、还没轮到的招牌），或者说的人离得远看不见，就单独写在画面上。访客没有。 */
export function LiveSceneLines() {
  const stage = useLiveStage()
  const t = useSiteTexts()
  const [shown, setShown] = useState(false)
  useEffect(() => {
    if (!stage?.text) return
    // 重开以后人要一会儿才站好
    const look = () => setShown(!heard())
    const timer = window.setInterval(look, 400)
    return () => window.clearInterval(timer)
  }, [stage])
  if (!stage?.text || (stage.who && !shown)) return null
  return <p className="live-line">{t(stage.text)}</p>
}
