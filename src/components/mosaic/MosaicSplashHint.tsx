/** 右上角的几块马赛克碎片：冰青加两种常见的封面主色（琥珀、品红），错开亮灭 */
const BITS = [
  { at: 'left-0 top-0', color: 'bg-live', delay: '0s' },
  { at: 'left-[5px] top-0', color: 'bg-video', delay: '0.8s' },
  { at: 'left-0 top-[5px]', color: 'bg-today', delay: '1.6s' },
  { at: 'left-[5px] top-[5px]', color: 'bg-live', delay: '1.2s' },
] as const

/**
 * 开屏入口上的提示：入口外缘一圈很淡的冰青描边呼吸、右上角几块马赛克碎片错落亮灭。不写字（站长 12-16 定）：闪着就知道点开有东西。
 * 放在入口按钮里面（按钮要 relative），全是绝对定位，不占位、不挤动布局；整块 aria-hidden，不进按钮的名称。
 * 动画与减弱动态的处理在 globals.css 的 .splash-hint-*。
 * align="end"：入口在一行的最右端（手机上三格平分、最右那格）时，手机上碎片贴到右上角外沿，免得压住标签的字。
 */
export function MosaicSplashHint({ align = 'center' }: { align?: 'center' | 'end' }) {
  const end = align === 'end'

  return (
    // 外层 rounded-[inherit]：描边一层层继承按钮的圆角（手机圆角矩形、桌面胶囊）
    <span aria-hidden="true" className="rounded-[inherit]">
      <span className="splash-hint-ring pointer-events-none absolute inset-0" />
      <span className={`pointer-events-none absolute h-[9px] w-[9px] sm:-right-1 sm:-top-1 ${end ? '-right-0.5 -top-1' : 'right-1.5 top-1.5'}`}>
        {BITS.map((bit) => (
          <span
            key={bit.at}
            className={`splash-hint-bit absolute h-1 w-1 rounded-[1px] ${bit.at} ${bit.color}`}
            style={{ animationDelay: bit.delay }}
          />
        ))}
      </span>
    </span>
  )
}
