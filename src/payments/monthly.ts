import type { CollectionBeforeChangeHook, Payload } from 'payload'

import { sql } from '@payloadcms/db-postgres'

import { dayToISO, kyivDay, nextMonth } from './dates'

/** Keeps the due date, the day of month to repeat on, and when it was paid. */
export const keepDates: CollectionBeforeChangeHook = ({ data, operation, originalDoc }) => {
  if (data.dueDate) {
    const day = kyivDay(data.dueDate)
    const moved = !originalDoc?.dueDate || kyivDay(originalDoc.dueDate) !== day

    data.dueDate = dayToISO(day)
    // Remembers the 31st, so that a short February does not move all later dates
    if (moved && !(operation === 'create' && data.repeatDay)) data.repeatDay = Number(day.slice(8))
  }

  if (data.status === 'paid') {
    data.paidAt = data.paidAt || originalDoc?.paidAt || new Date().toISOString()
  } else if (data.status) {
    data.paidAt = null
  }
  return data
}

/** Creates next month's record for each monthly payment or expense whose date has come. */
export const repeatMonthly = async (payload: Payload, collection: 'expenses' | 'payments') => {
  const today = kyivDay()
  const { docs } = await payload.find({
    collection,
    where: {
      repeat: { equals: true },
      repeatedAt: { exists: false },
      status: { not_equals: 'cancelled' },
      dueDate: { less_than_equal: dayToISO(today) },
      ...(collection === 'payments' && { 'client.status': { equals: 'active' } }),
    },
    depth: 0,
    pagination: false,
  })

  let created = 0
  for (const doc of docs) {
    const { rows } = await payload.db.drizzle.execute(sql`
      UPDATE ${sql.identifier(collection)} SET "repeated_at" = now()
      WHERE "id" = ${doc.id} AND "repeated_at" IS NULL RETURNING "id"`)
    if (rows.length === 0) continue

    const repeatDay = doc.repeatDay || Number(kyivDay(doc.dueDate).slice(8))
    let next = nextMonth(kyivDay(doc.dueDate), repeatDay)
    // After a pause, continue from now instead of billing the months in between
    while (next <= today) next = nextMonth(next, repeatDay)

    const shared = {
      amount: doc.amount,
      dueDate: dayToISO(next),
      repeat: true,
      repeatDay,
      status: 'unpaid' as const,
    }
    try {
      if ('service' in doc) {
        const { client, service, partner, shareType, shareValue } = doc
        await payload.create({
          collection: 'payments',
          data: { ...shared, client, service, partner, shareType, shareValue },
        })
      } else {
        const { title, kind, employee, client } = doc
        await payload.create({
          collection: 'expenses',
          data: { ...shared, amount: doc.amount, title, kind, employee, client },
        })
      }
      created++
    } catch (err) {
      payload.logger.error({ err, msg: `${collection} ${doc.id} was not repeated` })
      await payload.update({ collection, id: doc.id, data: { repeatedAt: null } })
    }
  }
  return created
}
