import type { CSSProperties } from 'react'
import { RAIN_ART, type RainKind } from '@/lib/walk-secrets'
import { PixelArt } from './PixelArt'

const DROPS = 34

/** 站到高处时落下来的一阵。位置写死的伪随机，每次都一样匀。 */
export function WalkRain({ kind }: { kind: RainKind }) {
  return (
    <div aria-hidden className="walk__rain">
      {Array.from({ length: DROPS }, (_, i) => (
        <span key={i} style={{ left: `${(i * 37 + (i % 5) * 7) % 100}%`, '--late': `${((i * 173) % 2600) / 1000}s`, '--slow': `${2.2 + ((i * 91) % 140) / 100}s`, '--sway': (i % 2 ? 1 : -1) * (4 + (i % 4) * 3) } as CSSProperties}>
          <PixelArt art={RAIN_ART[kind]} />
        </span>
      ))}
    </div>
  )
}
