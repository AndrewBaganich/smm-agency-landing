import type { Payload } from 'payload'

import { sql } from '@payloadcms/db-postgres'

import { dayToISO, kyivDay, nextMonth } from './dates'

/** Creates next month's payment for each monthly payment whose date has come. */
export const repeatPayments = async (payload: Payload) => {
  const today = kyivDay()
  const { docs } = await payload.find({
    collection: 'payments',
    where: {
      repeat: { equals: true },
      repeatedAt: { exists: false },
      status: { not_equals: 'cancelled' },
      dueDate: { less_than_equal: dayToISO(today) },
      'client.status': { equals: 'active' },
    },
    depth: 0,
    pagination: false,
  })

  let created = 0
  for (const { id, client, service, amount, dueDate, repeatDay } of docs) {
    const { rows } = await payload.db.drizzle.execute(sql`
      UPDATE "payments" SET "repeated_at" = now()
      WHERE "id" = ${id} AND "repeated_at" IS NULL RETURNING "id"`)
    if (rows.length === 0) continue

    const dayOfMonth = repeatDay || Number(kyivDay(dueDate).slice(8))
    let next = nextMonth(kyivDay(dueDate), dayOfMonth)
    // After a pause, continue from now instead of billing the months in between
    while (next <= today) next = nextMonth(next, dayOfMonth)

    try {
      await payload.create({
        collection: 'payments',
        data: {
          client,
          service,
          amount,
          dueDate: dayToISO(next),
          repeat: true,
          repeatDay: dayOfMonth,
          status: 'unpaid',
        },
      })
      created++
    } catch (err) {
      payload.logger.error({ err, msg: `Payment ${id} was not repeated` })
      await payload.update({ collection: 'payments', id, data: { repeatedAt: null } })
    }
  }
  return created
}
