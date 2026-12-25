/**
 * 左下角的双卡录音机：老游戏里音乐不是一条进度条，而是场景里的一件东西。
 * 一格一个像素；磁带轮有两帧，喇叭有两帧，开着才动（见 globals.css 的 .boombox）。
 */
const BODY = [
  '......hhhhhhhhhhhh......',
  '.....hh..........hh.....',
  '.....h............h.....',
  '.bbbbbbbbbbbbbbbbbbbbbb.',
  'bbkkbkkbkkbbbbbbbbbbllbb',
  'bbbbbbbbbbbbbbbbbbbbbbbb',
  'bssssssbbbbbbbbbbssssssb',
  'bssssssbwwwwwwwwbssssssb',
  'bssssssbwwwwwwwwbssssssb',
  'bssssssbwwwwwwwwbssssssb',
  'bssssssbwwwwwwwwbssssssb',
  'bssssssbbbbbbbbbbssssssb',
  'dddddddddddddddddddddddd',
  '.dddddddddddddddddddddd.',
]

type Cell = readonly [x: number, y: number, w: number, h: number]

/** 同一行里连着的同色格子并成一条，少画一些矩形 */
function runs(): { kind: string; cell: Cell }[] {
  return BODY.flatMap((row, y) =>
    [...row.matchAll(/([a-z])\1*/g)].map((m) => ({ kind: m[1], cell: [m.index, y, m[0].length, 1] as const })),
  )
}

const REELS: Cell[][] = [
  [[9, 8, 1, 1], [10, 9, 1, 1], [13, 8, 1, 1], [14, 9, 1, 1]],
  [[10, 8, 1, 1], [9, 9, 1, 1], [14, 8, 1, 1], [13, 9, 1, 1]],
]
const CONES: Cell[][] = [
  [[3, 8, 2, 2], [19, 8, 2, 2]],
  [[2, 8, 4, 2], [3, 7, 2, 4], [18, 8, 4, 2], [19, 7, 2, 4]],
]

const rect = ([x, y, width, height]: Cell, className: string) => (
  <rect key={`${className}-${x}-${y}`} x={x} y={y} width={width} height={height} className={className} />
)

export function Boombox({ playing, loading, broken = false }: { playing: boolean; loading: boolean; /** 被按坏了：歪着、冒烟 */ broken?: boolean }) {
  return (
    <span className="boombox" data-playing={playing} data-loading={loading} data-broken={broken || undefined} aria-hidden="true">
      <svg viewBox="0 0 24 14" shapeRendering="crispEdges">
        {runs().map(({ kind, cell }) => rect(cell, `bb-${kind}`))}
        <g className="bb-frame-a">{[...REELS[0].map((c) => rect(c, 'bb-reel')), ...CONES[0].map((c) => rect(c, 'bb-cone'))]}</g>
        <g className="bb-frame-b">{[...REELS[1].map((c) => rect(c, 'bb-reel')), ...CONES[1].map((c) => rect(c, 'bb-cone'))]}</g>
      </svg>
      {/* 开着的时候冒音符 */}
      <i />
      <i />
    </span>
  )
}
