import type { Endpoint } from 'payload'

import { sendToTeam, telegramReady } from '../telegram/team'
import { isCronRequest } from '../utilities/cron'
import { todaySummary } from './today'

/** GET /api/tasks/summary: in the morning, tells the team group what to do today. */
export const summaryCron: Endpoint = {
  path: '/summary',
  method: 'get',
  handler: async ({ headers, payload }) => {
    if (!isCronRequest(headers)) return Response.json({ error: 'unauthorized' }, { status: 401 })

    const text = telegramReady() && (await todaySummary(payload))
    if (text) await sendToTeam(payload, { text })
    return Response.json({ sent: Boolean(text) })
  },
}
