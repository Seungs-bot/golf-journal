/** Dates in the API are calendar days, such as `2027-01-02`, with no time or time zone. */

/** Today where the phone is. */
export function today(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

export const formatDate = (day: string) =>
  // Without a time it would be read as UTC, which can be the day before.
  new Date(`${day}T00:00`).toLocaleDateString(undefined, { dateStyle: 'medium' })
