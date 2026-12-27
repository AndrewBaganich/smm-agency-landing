import type { Payload } from 'payload'

import { addDays, dayToISO, formatDay, kyivDay } from '@/payments/dates'

const shortDay = (day: string) => formatDay(day).slice(0, 5)

/** On a client's planning day, adds the task to prepare next week's content plan, once a week. */
export const addContentPlanTasks = async (payload: Payload) => {
  const today = kyivDay()
  const weekday = new Date(dayToISO(today)).getUTCDay()
  // Clients have a planning day from Monday to Friday
  if (weekday === 0 || weekday === 6) return 0

  const monday = addDays(today, 8 - weekday)

  const { docs } = await payload.find({
    collection: 'clients',
    where: { status: { equals: 'active' }, planDay: { equals: String(weekday) } },
    depth: 0,
    pagination: false,
  })

  let created = 0
  for (const { id, manager } of docs) {
    const autoKey = `plan:${id}:${monday}`
    const { totalDocs } = await payload.count({
      collection: 'tasks',
      where: { autoKey: { equals: autoKey } },
    })
    if (totalDocs > 0) continue

    try {
      await payload.create({
        collection: 'tasks',
        data: {
          title: `Контент-план на ${shortDay(monday)}–${shortDay(addDays(monday, 6))}`,
          client: id,
          assignee: manager,
          dueDate: dayToISO(today),
          status: 'todo',
          autoKey,
        },
      })
      created++
    } catch (err) {
      payload.logger.error({ err, msg: `No content plan task was added for client ${id}` })
    }
  }
  return created
}
