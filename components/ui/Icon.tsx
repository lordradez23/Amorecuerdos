export default function Icon({ d, filled = false, className = 'w-5 h-5' }: { d: string; filled?: boolean; className?: string }) {
  return (
    <svg className={`${className} flex-shrink-0`} fill={filled ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={d} />
    </svg>
  )
}
