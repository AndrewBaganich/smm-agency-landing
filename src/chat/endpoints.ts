import type { Endpoint, PayloadRequest } from 'payload'

import { sendToClient } from '../clients/groups'
import { markWaiting } from './store'

const MAX_LENGTH = 4000

const error = (message: string, status: number) => Response.json({ error: message }, { status })

const findClient = async ({ payload, routeParams }: PayloadRequest) => {
  const id = Number(routeParams?.id)
  if (!Number.isInteger(id)) return null
  return payload.findByID({ collection: 'clients', id, depth: 0, disableErrors: true })
}

/** POST /api/clients/:id/reply: the bot writes a colleague's answer in the client's group. */
export const replyToClient: Endpoint = {
  path: '/:id/reply',
  method: 'post',
  handler: async (req) => {
    const { payload, user } = req
    if (!user) return error('Увійдіть в адмінку', 401)

    const client = await findClient(req)
    if (!client) return error('Клієнта не знайдено', 404)
    if (!client.telegramChatId) return error('Групу Telegram не підключено', 400)

    const body = await req.json?.().catch(() => null)
    const text = typeof body?.text === 'string' ? body.text.trim() : ''
    if (!text || text.length > MAX_LENGTH) {
      return error(`Напишіть від 1 до ${MAX_LENGTH} символів`, 400)
    }

    const name = 'name' in user && typeof user.name === 'string' ? user.name : ''
    try {
      // Everyone in the group sees the bot as the sender, so the colleague signs the message
      await sendToClient(payload, client, { text: name ? `${text}\n\n${name}` : text })
    } catch (err) {
      return error((err as Error).message, 502)
    }
    await markWaiting(payload, client.id, null)
    return Response.json({ ok: true })
  },
}

/** POST /api/clients/:id/answered: for a last message, such as "thanks", that needs no answer. */
export const markAnswered: Endpoint = {
  path: '/:id/answered',
  method: 'post',
  handler: async (req) => {
    if (!req.user) return error('Увійдіть в адмінку', 401)

    const client = await findClient(req)
    if (!client) return error('Клієнта не знайдено', 404)

    await markWaiting(req.payload, client.id, null)
    return Response.json({ ok: true })
  },
}
