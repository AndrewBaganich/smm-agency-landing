import type { Endpoint, PayloadRequest } from 'payload'

import { randomBytes } from 'crypto'

import { isAdmin } from '../access/admin'
import { callTelegram } from '../telegram/api'

const LINK_DAYS = 7

const findClient = async ({ payload, routeParams }: PayloadRequest) => {
  const id = Number(routeParams?.id)
  if (!Number.isInteger(id)) return null
  return payload.findByID({ collection: 'clients', id, depth: 0, disableErrors: true })
}

const error = (message: string, status: number) => Response.json({ error: message }, { status })

/** POST /api/clients/:id/group-link: a one-time link that adds the bot to the client's group. */
export const createGroupLink: Endpoint = {
  path: '/:id/group-link',
  method: 'post',
  handler: async (req) => {
    if (!isAdmin(req.user)) return error('Потрібні права адміністратора', 401)

    const client = await findClient(req)
    if (!client) return error('Клієнта не знайдено', 404)

    let username: string
    try {
      username = (await callTelegram<{ username: string }>('getMe')).username
    } catch (err) {
      return error((err as Error).message, 502)
    }

    const linkCode = randomBytes(24).toString('base64url')
    await req.payload.update({
      collection: 'clients',
      id: client.id,
      data: {
        linkCode,
        linkExpiresAt: new Date(Date.now() + LINK_DAYS * 24 * 60 * 60 * 1000).toISOString(),
      },
    })

    return Response.json({ url: `https://t.me/${username}?startgroup=${linkCode}` })
  },
}

/** POST /api/clients/:id/group-unlink: stops reminders to the linked group. */
export const unlinkGroup: Endpoint = {
  path: '/:id/group-unlink',
  method: 'post',
  handler: async (req) => {
    if (!isAdmin(req.user)) return error('Потрібні права адміністратора', 401)

    const client = await findClient(req)
    if (!client) return error('Клієнта не знайдено', 404)

    await req.payload.update({
      collection: 'clients',
      id: client.id,
      data: {
        telegramChatId: null,
        telegramChatTitle: null,
        linkCode: null,
        linkExpiresAt: null,
      },
    })
    return Response.json({ ok: true })
  },
}
