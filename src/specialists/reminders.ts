import type { Payload } from 'payload'

import type { Client, Task } from '@/payload-types'

import { dayToISO, kyivDay } from '@/payments/dates'
import { notifyMember, notifyOffice } from '@/push/send'

/** Tells a colleague about a task that someone has just given them. */
export const announceTask = async (payload: Payload, { id, assignee, title, notes }: Task) => {
  const member = typeof assignee === 'object' ? assignee?.id : assignee
  if (!member) return

  await notifyMember(payload, member, {
    title: `Нова задача: ${title}`,
    body: notes?.slice(0, 200),
    url: `/app/tasks/${id}`,
  })
}

/** In the morning, reminds each colleague about their tasks that are late or due today. */
export const remindMembers = async (payload: Payload) => {
  const today = dayToISO(kyivDay())
  const { docs } = await payload.find({
    collection: 'tasks',
    where: {
      status: { not_equals: 'done' },
      assignee: { exists: true },
      dueDate: { less_than_equal: today },
    },
    sort: 'dueDate',
    depth: 0,
    pagination: false,
  })

  const byMember = new Map<number, Task[]>()
  for (const task of docs) {
    const member = task.assignee as number
    byMember.set(member, [...(byMember.get(member) || []), task])
  }

  for (const [member, tasks] of byMember) {
    const late = tasks.filter(({ dueDate }) => dueDate! < today).length
    await notifyMember(payload, member, {
      title: `Задачі на сьогодні: ${tasks.length}${late ? `, прострочено: ${late}` : ''}`,
      body: tasks
        .slice(0, 3)
        .map(({ title }) => title)
        .join('\n'),
      url: '/app',
    })
  }
  return byMember.size
}

/** In the morning, tells the people who handle payments what is due today or late. */
export const remindPayments = async (payload: Payload) => {
  const today = dayToISO(kyivDay())
  const { docs } = await payload.find({
    collection: 'payments',
    where: { status: { equals: 'unpaid' }, dueDate: { less_than_equal: today } },
    sort: 'dueDate',
    depth: 1,
    pagination: false,
  })
  if (docs.length === 0) return

  const late = docs.filter(({ dueDate }) => dueDate < today).length
  await notifyOffice(payload, {
    title: `Очікуємо платежів: ${docs.length}${late ? `, прострочено: ${late}` : ''}`,
    body: docs
      .slice(0, 3)
      .map(({ client, service }) => `${(client as Client).name}: ${service}`)
      .join('\n'),
    url: '/app/payments',
  })
}
