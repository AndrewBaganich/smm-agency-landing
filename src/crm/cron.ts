import type { Endpoint } from 'payload'

import { addContentPlanTasks } from '../tasks/contentPlans'
import { remindMembers, remindPayments } from '../specialists/reminders'
import { sendToTeam, telegramReady } from '../telegram/team'
import { isCronRequest } from '../utilities/cron'
import { todaySummary } from './today'

/** GET /api/tasks/summary: in the morning, adds the weekly content plan tasks and tells the team what to do. */
export const summaryCron: Endpoint = {
  path: '/summary',
  method: 'get',
  handler: async ({ headers, payload }) => {
    if (!isCronRequest(headers)) return Response.json({ error: 'unauthorized' }, { status: 401 })

    await addContentPlanTasks(payload)
    const reminded = await remindMembers(payload)
    await remindPayments(payload)
    const text = telegramReady() && (await todaySummary(payload))
    if (text) await sendToTeam(payload, { text })
    return Response.json({ sent: Boolean(text), reminded })
  },
}
