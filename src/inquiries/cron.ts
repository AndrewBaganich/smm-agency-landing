import type { Endpoint } from 'payload'

import { isCronRequest } from '../utilities/cron'
import { remindUnanswered, sendPendingAlerts } from './telegram'

/** GET /api/inquiries/cron: called by Vercel Cron, see vercel.json. */
export const inquiriesCron: Endpoint = {
  path: '/cron',
  method: 'get',
  handler: async ({ headers, payload }) => {
    if (!isCronRequest(headers)) {
      return Response.json({ error: 'unauthorized' }, { status: 401 })
    }

    const sent = await sendPendingAlerts(payload)
    const reminded = await remindUnanswered(payload)

    return Response.json({ sent, reminded })
  },
}
