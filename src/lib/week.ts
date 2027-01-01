/** "Sunday to Saturday" key for this week, so the summary opens by itself once a week. */
export function weekKey(today: string): string {
  const d = new Date(`${today}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - d.getUTCDay())
  return d.toISOString().slice(0, 10)
}
