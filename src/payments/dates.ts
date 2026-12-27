/** Payment dates are calendar days in Kyiv, written as YYYY-MM-DD. */
export const kyivDay = (date: Date | string = new Date()) =>
  new Date(date).toLocaleDateString('en-CA', { timeZone: 'Europe/Kyiv' })

/** The admin's day picker stores noon UTC, which is the same day in Kyiv. */
export const dayToISO = (day: string) => `${day}T12:00:00.000Z`

export const addDays = (day: string, days: number) => {
  const date = new Date(dayToISO(day))
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** The same day next month, or that month's last day when it is shorter. */
export const nextMonth = (day: string, dayOfMonth: number) => {
  const [year, month] = day.split('-').map(Number)
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return new Date(Date.UTC(year, month, Math.min(dayOfMonth, lastDay))).toISOString().slice(0, 10)
}

export const formatDay = (day: string) => day.split('-').reverse().join('.')

/** A date and time in Kyiv, such as 2026-12-28T14:30, as the moment it stands for. */
export const kyivTime = (local: string) => {
  const asUTC = new Date(`${local}:00.000Z`)
  const shown = asUTC.toLocaleString('sv-SE', { timeZone: 'Europe/Kyiv' }).replace(' ', 'T')
  const offset = new Date(`${shown}.000Z`).getTime() - asUTC.getTime()
  return new Date(asUTC.getTime() - offset).toISOString()
}
