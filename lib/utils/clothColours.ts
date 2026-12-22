export const CLOTH_COLOURS = [
  { name: 'Midnight Plum', value: '#6B4A64' },
  { name: 'Sage Green',    value: '#A8B7A5' },
  { name: 'Dusty Blush',  value: '#E8CBD2' },
  { name: 'Slate Grey',   value: '#7A7A8C' },
  { name: 'Warm Ivory',   value: '#E8E0D0' },
  { name: 'Deep Teal',    value: '#3D6B6B' },
] as const

export type ClothColour = typeof CLOTH_COLOURS[number]['value']
