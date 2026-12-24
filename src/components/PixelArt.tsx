import { memo, type CSSProperties } from 'react'
import { artPaths, WALK_ART, type WalkArt, type WalkArtName } from '@/lib/walk-art'

/** 一件像素摆设。一格的大小由外面的 `--u` 决定，所以整条路用同一把尺子。 */
export function PixelArt({ name, art: given, className = '', style, ...rest }: ({ name: WalkArtName; art?: undefined } | { name?: undefined; art: WalkArt }) & { className?: string; style?: CSSProperties; [data: `data-${string}`]: string | number | undefined }) {
  const art: WalkArt = given ?? WALK_ART[name]
  return (
    <svg
      {...rest}
      viewBox={`0 0 ${art.w} ${art.h}`}
      aria-hidden
      shapeRendering="crispEdges"
      className={`block ${className}`}
      style={{ width: `calc(var(--u) * ${art.w})`, height: `calc(var(--u) * ${art.h})`, ...style }}
    >
      <Paths art={art} />
    </svg>
  )
}

/** 画没换就不重画：走到一站，路上几百件东西里通常只有一两件变样 */
const Paths = memo(function Paths({ art }: { art: WalkArt }) {
  return (
    <>
      {artPaths(art.rects).map((path, i) => <path key={i} d={path.d} fill={path.color} />)}
      {art.flicker?.map((rects, frame) => (
        <g key={frame} className={`px-frame px-frame--${frame}`}>
          {artPaths(rects).map((path, i) => <path key={i} d={path.d} fill={path.color} />)}
        </g>
      ))}
    </>
  )
})
