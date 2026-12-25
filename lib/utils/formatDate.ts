/** 25 December 2026, from a stored date (2026-12-25) or a moment in time */
export function formatDate(date: string) {
  // A bare date is read as UTC, which can be the day before where you are
  return new Date(date.length === 10 ? `${date}T00:00` : date)
    .toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
}
