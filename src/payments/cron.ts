import type { Endpoint } from 'payload'

import { isCronRequest } from '../utilities/cron'
import { repeatMonthly } from './monthly'
import { previewReminders, sendReminders } from './reminders'

const unauthorized = () => Response.json({ error: 'unauthorized' }, { status: 401 })

/** GET /api/payments/preview: in the afternoon, shows the team what clients will get tomorrow. */
export const paymentsPreviewCron: Endpoint = {
  path: '/preview',
  method: 'get',
  handler: async ({ headers, payload }) => {
    if (!isCronRequest(headers)) return unauthorized()

    const created =
      (await repeatMonthly(payload, 'payments')) + (await repeatMonthly(payload, 'expenses'))
    const previewed = await previewReminders(payload)
    return Response.json({ created, previewed })
  },
}

/** GET /api/payments/send: in the morning, sends what the team has seen and not skipped. */
export const paymentsSendCron: Endpoint = {
  path: '/send',
  method: 'get',
  handler: async ({ headers, payload }) => {
    if (!isCronRequest(headers)) return unauthorized()

    return Response.json({ sent: await sendReminders(payload) })
  },
}
