import type { Config } from 'tailwindcss'

/**
 * 颜色全部指向 globals.css 里的 `--c-*` 变量（空格分隔的 RGB 三元组），
 * 色值只写在 globals.css 的 `--c-*` 里，`/40` 这类透明度写法照常可用。
 */
const token = (name: string) => `rgb(var(--c-${name}) / <alpha-value>)`

const CJK_SANS = ['"PingFang SC"', '"Hiragino Sans GB"', '"Microsoft YaHei"', '"Noto Sans SC"', '"Noto Sans CJK SC"']

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    // text-base 是 Tailwind 的标准字号，不能同时生成深色前景。
    // 正文亮字用 text-ink；实心按钮（bg-ink）上的反色字用 text-on-light。
    // 保留 colors.base，bg-base / border-base 等原有类名不变。
    textColor: ({ theme }) => {
      const colors = { ...theme('colors') }
      delete colors.base
      return { ...colors, 'on-light': token('base'), 'on-lamp': 'rgb(22 31 66)' }
    },
    /** 没有圆角：像素画里只有直角。要「圆」的地方由 px-window / px-btn 切掉四个角上的一格。 */
    borderRadius: {
      none: '0',
      lamp: '0',
      sm: '0',
      DEFAULT: '0',
      md: '0',
      lg: '0',
      xl: '0',
      '2xl': '0',
      '3xl': '0',
      control: '0',
    },
    extend: {
      colors: {
        base: token('base'),
        surface: token('surface'),
        raised: token('raised'),
        line: token('line'),
        ink: token('ink'),
        muted: token('muted'),
        faint: token('faint'),
        // 时期色：由「这段内容属于哪个时期」决定，不是装饰
        video: token('video'), // 视频时代 · 钨丝灯黄
        live: token('live'), // 斗鱼时期 · 冰青
        douyin: token('douyin'), // 抖音时期 · 珊瑚
        today: token('today'), // 那年今日 · 品红
        violet: token('violet'), // 栏目 · 紫
        // 亮着的窗：「当前这里」的记号与每屏最多一个的主按钮，字用 text-on-lamp
        lamp: 'rgb(var(--facade-video) / <alpha-value>)',
      },
      /**
       * 字阶只有六档，用 clamp 一次覆盖手机到桌面。实际取值在 globals.css 的同名工具类里
       * （那边写在后面，覆盖这里），这里保留是为了让 `text-h2` 等类名继续由 Tailwind 识别。
       */
      fontSize: {
        hero: ['clamp(5rem, 24vw, 12rem)', { lineHeight: '1' }],
        h1: ['clamp(2.25rem, 9vw, 4.25rem)', { lineHeight: '1.12' }],
        h2: ['clamp(1.875rem, 7vw, 3rem)', { lineHeight: '1.16' }],
        h3: ['clamp(1.1875rem, 3.4vw, 1.625rem)', { lineHeight: '1.35' }],
        body: ['clamp(0.9375rem, 1.4vw, 1rem)', { lineHeight: '1.75' }],
        meta: ['0.75rem', { lineHeight: '1.5' }],
      },
      /** 浮在上面的东西只有一种影子：右下方一块平的暗色，不虚化。 */
      boxShadow: { hard: '6px 6px 0 rgb(0 0 0 / 0.32)' },
      /** 线都是 2px：一像素的发丝线和像素字放在一起像是没画完。 */
      borderWidth: { DEFAULT: '2px' },
      /**
       * 两种声音：
       * - sign：像素字。标题、导航、按钮、年份这些「游戏在说话」的地方。
       *   字形画在 12×12 的格子里，字号取 6 的倍数（18 / 24 / 30 / 36 / 48 …）边缘最干净，不用 clamp。
       * - sans / display / mono：黑体。录像标题、正文、说明这些要读的字都用它。
       *   `font-mono` 类名保留下来只表示「这里是要对齐的数字」。
       * 中文黑体必须显式写进回退链，否则 Windows 上会掉到新宋体。
       */
      fontFamily: {
        sign: ['"Nvliu Pixel"', 'var(--font-display)', ...CJK_SANS, 'sans-serif'],
        display: ['var(--font-display)', ...CJK_SANS, 'system-ui', 'sans-serif'],
        mono: ['var(--font-display)', ...CJK_SANS, 'system-ui', 'sans-serif'],
        sans: ['var(--font-display)', '-apple-system', ...CJK_SANS, 'sans-serif'],
      },
      spacing: {
        gutter: '4.5rem', // 时间轴刻度尺宽度
      },
    },
  },
  plugins: [],
}

export default config
