import type { Rect, WalkArt } from './walk-art'

/** 《风之旅人》沙丘上的石柱：半埋在沙里，顶上飘着红布，一短一长。 */
const pillar = (h: number): Rect[] => [[2, 4, 5, h - 4, '#6b4a3a'], [1, 2, 7, 3, '#8a6450'], [2, 4, 1, h - 4, '#8a6450'], [4, 8, 1, 5, LAMP], [3, h - 2, 6, 2, '#c98a3f']]
const LAMP = '#ffc22e'
const cloth = (dy: number): Rect[] => [[8, 3 + dy, 4, 3, '#c73d45'], [12, 4 - dy, 4, 3, '#c73d45'], [16, 3 + dy, 3, 2, '#ff6b6b'], [8, 5 + dy, 4, 1, '#8f2b30'], [18, 3 + dy, 1, 2, LAMP]]
export const CLOTHS: readonly WalkArt[] = [24, 15].map((h) => ({ w: 20, h, rects: pillar(h), flicker: [cloth(0), cloth(1)] }))
