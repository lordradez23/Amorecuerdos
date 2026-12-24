import type { PageData } from './types'

export const SLOT_COUNTS: Record<PageData['layout'], number> = { single: 1, two: 2, three: 3, four: 4 }

const BY_COUNT: PageData['layout'][] = ['single', 'two', 'three', 'four']

/** Page layouts that hold exactly `count` photos, fullest pages first */
export function layoutsFor(count: number): PageData['layout'][] {
  const layouts: PageData['layout'][] = []
  for (let left = count; left > 0; left -= 4) layouts.push(BY_COUNT[Math.min(left, 4) - 1])
  return layouts
}
