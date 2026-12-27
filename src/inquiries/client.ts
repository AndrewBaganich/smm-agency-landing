import type { Endpoint, Payload } from 'payload'

import { isOffice } from '../access/authenticated'

const digits = (phone?: string | null) => (phone || '').replace(/\D/g, '').slice(-9)

/** The client made from this inquiry before, or one with the same phone number. */
const findExisting = async (payload: Payload, inquiry: number, phone?: string | null) => {
  const { docs } = await payload.find({ collection: 'clients', depth: 0, pagination: false })
  return (
    docs.find((client) => client.inquiry === inquiry) ||
    docs.find((client) => digits(phone).length === 9 && digits(client.phone) === digits(phone))
  )
}

/** POST /api/inquiries/:id/client: turns an inquiry into a client. */
export const createClient: Endpoint = {
  path: '/:id/client',
  method: 'post',
  handler: async ({ payload, routeParams, user }) => {
    if (!isOffice(user)) {
      return Response.json({ error: 'Потрібні права менеджера' }, { status: 401 })
    }

    const id = Number(routeParams?.id)
    const inquiry = Number.isInteger(id)
      ? await payload.findByID({ collection: 'inquiries', id, disableErrors: true })
      : null
    if (!inquiry) return Response.json({ error: 'Заявку не знайдено' }, { status: 404 })

    const { name, phone, contact, message, notes } = inquiry
    const client =
      (await findExisting(payload, id, phone)) ||
      (await payload.create({
        collection: 'clients',
        data: {
          name,
          contact: name,
          phone,
          links: contact,
          notes: [message, notes].filter(Boolean).join('\n\n') || undefined,
          inquiry: id,
          status: 'active',
        },
      }))

    await payload.update({
      collection: 'inquiries',
      id,
      data: { status: 'won', nextStep: null, nextStepAt: null },
    })
    return Response.json({ id: client.id })
  },
}
