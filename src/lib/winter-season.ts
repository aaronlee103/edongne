// Use the magazine's local time, not the visitor's browser time zone.
export function isWinterSeason(date = new Date()): boolean {
  const month = Number(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', month: 'numeric',
  }).format(date))
  return month === 12 || month === 1 || month === 2
}
