const DAY = 24 * 60 * 60 * 1000

/** Whole days from one calendar day to another, whatever the clocks do in between */
export function daysBetween(from: Date, to: Date) {
  return Math.round((Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) -
    Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) / DAY)
}

/** The same day of the month, or the month's last day if it is too short */
function addMonths(date: Date, months: number) {
  const lastDay = new Date(date.getFullYear(), date.getMonth() + months + 1, 0).getDate()
  return new Date(date.getFullYear(), date.getMonth() + months, Math.min(date.getDate(), lastDay))
}

export function count(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

/** How long it has been since `since` (like 2020-01-31), and how far off the next year is */
export function togetherFor(since: string, today: Date) {
  const start = new Date(`${since}T00:00`)
  let months = (today.getFullYear() - start.getFullYear()) * 12 + today.getMonth() - start.getMonth()
  if (daysBetween(addMonths(start, months), today) < 0) months--
  const nextYear = Math.floor(months / 12) + 1
  return {
    years: Math.floor(months / 12),
    months: months % 12,
    days: daysBetween(addMonths(start, months), today),
    nextYear,
    daysToNextYear: daysBetween(today, addMonths(start, nextYear * 12)),
  }
}
