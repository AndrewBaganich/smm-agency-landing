/** Vercel Cron sends CRON_SECRET with every call. */
export const isCronRequest = (headers: Headers): boolean => {
  const secret = process.env.CRON_SECRET
  return Boolean(secret) && headers.get('authorization') === `Bearer ${secret}`
}
