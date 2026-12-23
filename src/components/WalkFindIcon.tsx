import { useMemo } from 'react'
import { artPaths, type Rect } from '@/lib/walk-art'
import { findColor, FINDS, type WalkFind } from '@/lib/walk-play'

/** 一件跳出来的小东西 */
export function WalkFindIcon({ name, size, className = '' }: { name: WalkFind; size: string; className?: string }) {
  const paths = useMemo(() => {
    const cells = FINDS[name].flatMap((row, y) => [...row].flatMap((cell, x) => {
      const color = findColor(cell)
      return color ? [[x, y, 1, 1, color] as Rect] : []
    }))
    return artPaths(cells.sort((a, b) => (a[4] < b[4] ? -1 : a[4] > b[4] ? 1 : 0)))
  }, [name])
  return (
    <svg viewBox="0 0 8 8" aria-hidden shapeRendering="crispEdges" className={`block ${className}`} style={{ width: size, height: size }}>
      {paths.map((path) => <path key={path.color} d={path.d} fill={path.color} />)}
    </svg>
  )
}
