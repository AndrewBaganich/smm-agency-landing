import { timingSafeEqual } from 'crypto'

/** Vercel Cron sends CRON_SECRET with every call. */
export const isCronRequest = (headers: Headers): boolean => {
  const secret = process.env.CRON_SECRET
  if (!secret) return false

  const expected = Buffer.from(`Bearer ${secret}`)
  const received = Buffer.from(headers.get('authorization') || '')
  return expected.length === received.length && timingSafeEqual(expected, received)
}
