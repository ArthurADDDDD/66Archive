'use client'

import { LAND, LAND_LIGHTS } from '@/lib/dazhou-land'
import { artPaths } from '@/lib/walk-art'
import { LAND_PARTS } from '@/lib/walk-dazhou'

/** 路后面那片一年比一年大的大周：2015 年的场地、2016 年的小房子、2017 年的城。摆在哪由 HomeWalk 量好（--land-*），见 walk-dazhou */
export function WalkLand() {
  return LAND_PARTS.map(({ from, w }, i) => {
    const within = ([x, , wide]: readonly [number, number, number, ...unknown[]]) => x + wide > from && x < from + w
    return (
      <svg key={from} aria-hidden data-land={i} shapeRendering="crispEdges" className="walk__land" viewBox={`${from} 0 ${w} ${LAND.h}`} style={{ left: `var(--land-${i})`, width: `calc(var(--u) * ${w})`, height: `calc(var(--u) * ${LAND.h})` }}>
        {artPaths(LAND.rects.filter(within)).map((path, n) => <path key={n} d={path.d} fill={path.color} />)}
        {LAND_LIGHTS.filter((light) => light.x >= from && light.x < from + w).map((light, n) => <rect key={n} x={light.x} y={light.y} width={light.w} height={light.h} fill={light.color} className={light.flicker ? 'walk__torch' : undefined} style={light.flicker ? { animationDelay: `${(n * 0.13) % 0.9}s` } : undefined} />)}
      </svg>
    )
  })
}
