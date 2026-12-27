import type { Payload } from 'payload'

import { sql } from '@payloadcms/db-postgres'

import type { Client, Shoot } from '@/payload-types'

import { sendToClient } from '@/clients/groups'
import { addDays, kyivDay } from '@/payments/dates'
import { notifyMember } from '@/push/send'
import { sendToTeam, telegramReady } from '@/telegram/team'
import { formatShootTime } from './format'

const DAY_MS = 24 * 60 * 60 * 1000

const describe = ({ startsAt, place }: Shoot) =>
  [formatShootTime(startsAt), place].filter(Boolean).join(', ')

/** Tells the people on a shoot that they were added, or that it moved. */
export const announceShoot = (payload: Payload, shoot: Shoot, people: number[]) =>
  Promise.all(
    people.map((person) =>
      notifyMember(payload, person, {
        title: `Зйомка: ${shoot.title}`,
        body: describe(shoot),
        url: '/app/shoots',
      }),
    ),
  )

/** The day before each shoot, reminds the client's group and the people who take part. */
export const remindShoots = async (payload: Payload) => {
  const tomorrow = addDays(kyivDay(), 1)
  const { docs } = await payload.find({
    collection: 'shoots',
    where: {
      status: { equals: 'planned' },
      startsAt: {
        greater_than: new Date().toISOString(),
        less_than: new Date(Date.now() + 2 * DAY_MS).toISOString(),
      },
    },
    depth: 1,
    pagination: false,
  })

  let reminded = 0
  for (const shoot of docs.filter(({ startsAt }) => kyivDay(startsAt) === tomorrow)) {
    const { rows } = await payload.db.drizzle.execute(sql`
      UPDATE "shoots" SET "reminded_for" = "starts_at"
      WHERE "id" = ${shoot.id} AND "reminded_for" IS DISTINCT FROM "starts_at" RETURNING "id"`)
    if (rows.length === 0) continue
    reminded++

    await announceShoot(
      payload,
      { ...shoot, title: `завтра, ${shoot.title}` },
      (shoot.people || []).map((person) => (typeof person === 'object' ? person.id : person)),
    )

    const client = shoot.client as Client
    if (!shoot.remindClient || client.status !== 'active' || !client.telegramChatId) continue
    if (!telegramReady()) continue
    try {
      await sendToClient(payload, client, {
        text: `Добрий день! Нагадуємо, що завтра зйомка: ${shoot.title}. ${describe(shoot)}. До зустрічі!`,
      })
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err)
      await sendToTeam(payload, {
        text: `Нагадування про зйомку для клієнта «${client.name}» не надіслано. Напишіть клієнту самі.\nПомилка: ${reason}`,
      }).catch((alertError) =>
        payload.logger.error({ err: alertError, msg: `Shoot ${shoot.id} failed: ${reason}` }),
      )
    }
  }
  return reminded
}
