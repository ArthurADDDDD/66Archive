import { PAL_OVER_HELMET, PAL_PARTS } from '@/lib/walk-pal'
import { PixelArt } from './PixelArt'

const cells = (n: number) => `calc(var(--u) * ${n})`

/** 背在背上的艾瑞克的一块：身子垫在她后面，前爪和脑袋盖在前面，所以要分开放 */
export function WalkPal({ part, helmet = false }: { part: keyof typeof PAL_PARTS; helmet?: boolean }) {
  const { art, x, y } = PAL_PARTS[part]
  return <PixelArt art={art} data-pal={part} className="walk__pal" style={{ left: cells(x), top: cells(y - (helmet && part === 'face' ? PAL_OVER_HELMET : 0)) }} />
}
