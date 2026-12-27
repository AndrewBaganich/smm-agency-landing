import config from '@payload-config'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'
import { cache } from 'react'

import { isOffice } from '@/access/authenticated'

/** Who is using the app. Every page asks this first, because pages load their data without access checks. */
export const appSession = cache(async () => {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  if (!user) redirect('/app/login')
  return { payload, user }
})

/** The same for pages with requests and payments. */
export const officeSession = async () => {
  const session = await appSession()
  if (!isOffice(session.user)) redirect('/app')
  return session
}
