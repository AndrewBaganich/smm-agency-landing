import type { Endpoint } from 'payload'

import type { Client } from '@/payload-types'

import { isOffice } from '../access/authenticated'
import { sendToTeam, telegramReady } from '../telegram/team'
import { kyivDay } from './dates'
import { reminderText } from './reminders'

const error = (message: string, status: number) => Response.json({ error: message }, { status })

/** POST /api/payments/:id/test: shows the reminder in the team group, and never to the client. */
export const sendTest: Endpoint = {
  path: '/:id/test',
  method: 'post',
  handler: async ({ payload, routeParams, user }) => {
    if (!isOffice(user)) return error('Потрібні права менеджера', 401)
    if (!telegramReady()) return error('Групу команди або бота ще не налаштовано', 503)

    const id = Number(routeParams?.id)
    const payment = Number.isInteger(id)
      ? await payload.findByID({ collection: 'payments', id, depth: 1, disableErrors: true })
      : null
    if (!payment) return error('Платіж не знайдено', 404)

    const daysAfterDue = kyivDay(payment.dueDate) === kyivDay() ? 0 : -1
    try {
      await sendToTeam(payload, {
        text: reminderText(payment, payment.client as Client, daysAfterDue),
      })
    } catch (err) {
      return error((err as Error).message, 502)
    }
    return Response.json({ ok: true })
  },
}
