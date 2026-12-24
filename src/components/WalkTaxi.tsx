import { memo } from 'react'
import { PAL_ART } from '@/lib/walk-props'
import { CAB_BACK, CAB_FRONT, MIRROR, PHONE, SPOKES } from '@/lib/walk-taxi'
import { PixelArt } from './PixelArt'

/**
 * 开着的那辆出租车：分两层，人坐在中间。和她在同一层，跟着她走才不会抖；停着的时候是路上的一件东西，见 HomeWalk。
 * 露哪一格小画面、车在不在动，都由最外面的 `data-*` 说了算。
 */
export const WalkTaxi = memo(function WalkTaxi({ pal }: { /** 她还背着艾瑞克：让他坐后备箱上 */ pal: boolean }) {
  return (
    <>
      <span aria-hidden data-cab className="walk__cab"><PixelArt art={CAB_BACK} /></span>
      <span aria-hidden data-cab className="walk__cab walk__cab--front">
        {pal && <PixelArt art={PAL_ART} className="walk__cab-pal" />}
        <PixelArt art={CAB_FRONT} />
        <PixelArt art={SPOKES} className="walk__spokes" />
        <span className="walk__mirror">{MIRROR.map((art, i) => <PixelArt key={i} art={art} data-knit={i} />)}</span>
        <span className="walk__maps">{PHONE.map((art, i) => <PixelArt key={i} art={art} />)}</span>
      </span>
    </>
  )
})
