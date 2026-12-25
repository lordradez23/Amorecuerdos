'use client'

import { useEffect, useState } from 'react'
import { count, togetherFor } from '@/lib/utils/together'

/** How long the two of you have been together, kept up to date on the cover */
export default function TogetherCounter({ since }: { since: string }) {
  // Only once in the browser, because the server's date can be a day out
  const [today, setToday] = useState<Date | null>(null)
  useEffect(() => {
    const update = () => setToday(new Date())
    update()
    const timer = setInterval(update, 60_000)
    return () => clearInterval(timer)
  }, [])

  const t = today && togetherFor(since, today)
  if (!t || t.years < 0) return <div className="h-14" /> // the same room, so nothing jumps
  const parts = [t.years && count(t.years, 'year'), t.months && count(t.months, 'month'), t.days && count(t.days, 'day')].filter(Boolean)
  const markedToday = t.days === 0 && parts.length > 0
  return (
    <div className="min-h-14 flex flex-col gap-0.5">
      <p className="font-newsreader text-xl">
        {parts.length === 0 ? 'Together from today' : `${parts.join(', ')} ${markedToday ? 'today' : 'together'}`}
      </p>
      <p className="font-nunito text-sm">
        {markedToday && t.months === 0 ? 'Happy anniversary' : `${count(t.daysToNextYear, 'day')} until ${count(t.nextYear, 'year')}`}
      </p>
    </div>
  )
}
