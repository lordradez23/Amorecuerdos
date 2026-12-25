// `accent` is the same colour for buttons and text, as red green blue. It is
// darker on the pale cloths, so it stays readable on white.
export const CLOTH_COLOURS = [
  { name: 'Midnight Plum', value: '#6B4A64', accent: '107 74 100' },
  { name: 'Sage Green',    value: '#A8B7A5', accent: '78 100 74' },
  { name: 'Dusty Blush',  value: '#E8CBD2', accent: '160 76 100' },
  { name: 'Slate Grey',   value: '#7A7A8C', accent: '92 92 112' },
  { name: 'Warm Ivory',   value: '#E8E0D0', accent: '122 98 54' },
  { name: 'Deep Teal',    value: '#3D6B6B', accent: '61 107 107' },
] as const

export type ClothColour = typeof CLOTH_COLOURS[number]['value']

/** Remembers the cover's colour for the app manifest, which can't ask who is signed in */
export const CLOTH_COOKIE = 'cloth'

export function clothOf(colour: string | undefined) {
  return CLOTH_COLOURS.find(c => c.value === colour) ?? CLOTH_COLOURS[0]
}
