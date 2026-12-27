import type { Endpoint } from 'payload'

import { isCronRequest } from '../utilities/cron'
import { remindShoots } from './remind'

/** GET /api/shoots/remind: in the afternoon, reminds about tomorrow's shoots. */
export const shootsCron: Endpoint = {
  path: '/remind',
  method: 'get',
  handler: async ({ headers, payload }) => {
    if (!isCronRequest(headers)) return Response.json({ error: 'unauthorized' }, { status: 401 })
    return Response.json({ reminded: await remindShoots(payload) })
  },
}
