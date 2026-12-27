import type { Endpoint } from 'payload'

import { remindUnanswered, sendPendingAlerts } from './telegram'

/** GET /api/inquiries/cron: called by Vercel Cron, see vercel.json. */
export const inquiriesCron: Endpoint = {
  path: '/cron',
  method: 'get',
  handler: async ({ headers, payload }) => {
    const secret = process.env.CRON_SECRET
    if (!secret || headers.get('authorization') !== `Bearer ${secret}`) {
      return Response.json({ error: 'unauthorized' }, { status: 401 })
    }

    const sent = await sendPendingAlerts(payload)
    const reminded = await remindUnanswered(payload)

    return Response.json({ sent, reminded })
  },
}
