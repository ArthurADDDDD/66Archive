import { PIXEL_ICONS, type PixelIconName } from '@/lib/pixel-art'

/** 同一行里连着的格子并成一个矩形，SVG 小得多，缩放时也不会在格子之间漏出细缝。 */
function path(rows: readonly string[], cell: string): string {
  let d = ''
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== cell) continue
      let w = 1
      while (row[x + w] === cell) w++
      d += `M${x} ${y}h${w}v1h-${w}z`
      x += w - 1
    }
  })
  return d
}

/** 12×12 的像素图标，纯装饰；旁边必须有文字。尺寸用 className 给，取 12 的倍数最清楚。 */
export function PixelIcon({ name, className = 'h-6 w-6' }: { name: PixelIconName; className?: string }) {
  const rows: readonly string[] = PIXEL_ICONS[name]
  return (
    <svg viewBox="0 0 12 12" aria-hidden shapeRendering="crispEdges" className={`shrink-0 ${className}`}>
      <path d={path(rows, '#')} fill="currentColor" />
      <path d={path(rows, '-')} fill="currentColor" opacity="0.45" />
      <path d={path(rows, 'o')} fill="var(--icon-accent, rgb(var(--facade-video)))" />
    </svg>
  )
}
