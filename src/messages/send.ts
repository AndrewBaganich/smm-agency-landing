import type { Endpoint } from 'payload'

import { sql } from '@payloadcms/db-postgres'

import type { Client } from '@/payload-types'

import { isAdmin } from '../access/admin'
import { sendToClient } from '../clients/groups'

const error = (message: string, status: number) => Response.json({ error: message }, { status })

/** POST /api/messages/:id/send: sends a saved message to the chosen clients' groups, once. */
export const sendMessage: Endpoint = {
  path: '/:id/send',
  method: 'post',
  handler: async ({ payload, routeParams, user }) => {
    if (!isAdmin(user)) return error('Потрібні права адміністратора', 401)

    const id = Number(routeParams?.id)
    const message = Number.isInteger(id)
      ? await payload.findByID({ collection: 'messages', id, depth: 1, disableErrors: true })
      : null
    if (!message) return error('Повідомлення не знайдено', 404)

    const clients = message.toAll
      ? (
          await payload.find({
            collection: 'clients',
            where: { status: { equals: 'active' } },
            sort: 'name',
            pagination: false,
          })
        ).docs
      : ((message.clients || []) as Client[])
    if (clients.length === 0) return error('Виберіть клієнтів', 400)

    // Marked as sent first: a second press must never write to the clients again
    const { rows } = await payload.db.drizzle.execute(sql`
      UPDATE "messages" SET "status" = 'sent', "sent_at" = now()
      WHERE "id" = ${id} AND "status" = 'draft' RETURNING "id"`)
    if (rows.length === 0) return error('Це повідомлення вже надіслано', 409)

    const report: string[] = []
    let sent = 0
    for (const client of clients) {
      try {
        if (!client.telegramChatId) throw new Error('групу не підключено')
        await sendToClient(payload, client, { text: message.text })
        report.push(`${client.name}: надіслано`)
        sent++
      } catch (err) {
        report.push(`${client.name}: не надіслано, ${(err as Error).message}`)
      }
    }
    await payload.update({ collection: 'messages', id, data: { report: report.join('\n') } })

    return Response.json({ sent, failed: clients.length - sent })
  },
}
