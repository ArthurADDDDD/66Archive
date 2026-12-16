'use client'

import { useSyncExternalStore } from 'react'
import { readMosaicOpened, subscribeMosaicOpened } from './opened'

/** 3×3 个小方块：冰青、琥珀、品红三种常见封面主色，夹两块底色，错开亮灭 */
const BITS = [
  { color: 'bg-live', delay: '0s' },
  { color: 'bg-video', delay: '0.9s' },
  { color: 'bg-today', delay: '1.7s' },
  { color: 'bg-today', delay: '1.2s' },
  { color: 'bg-ink/70', delay: '0.3s' },
  { color: 'bg-live', delay: '2s' },
  { color: 'bg-video', delay: '1.5s' },
  { color: 'bg-live', delay: '0.6s' },
  { color: 'bg-video', delay: '2.2s' },
] as const

/**
 * 画廊「拼图」入口里的图标（不写字，按钮自己带无障碍名称）。
 * 读者还没打开过拼图：外缘描边呼吸、方块整体慢慢转、各块错落亮灭（样式见 globals.css 的 .mosaic-entry-*）；
 * 打开过就静止。服务端与水合那一刻按「打开过」出静态图标，挂载后再按本机记录决定动不动。
 */
export function MosaicEntryIcon() {
  const opened = useSyncExternalStore(subscribeMosaicOpened, readMosaicOpened, () => true)
  return (
    <>
      {!opened && <span aria-hidden="true" className="mosaic-entry-ring pointer-events-none absolute inset-0" />}
      <span
        aria-hidden="true"
        className={`grid h-[14px] w-[14px] grid-cols-3 gap-[1px] ${opened ? '' : 'mosaic-entry-spin'}`}
      >
        {BITS.map((bit, index) => (
          <span
            key={index}
            className={`mosaic-entry-bit rounded-[1px] ${bit.color}`}
            style={opened ? undefined : { animationDelay: bit.delay }}
          />
        ))}
      </span>
    </>
  )
}
