import type { Payload } from 'payload'

import type { Client, Team } from '@/payload-types'

import { OPEN_STATUSES } from '@/inquiries/statuses'
import { dayToISO, formatDay, kyivDay } from '@/payments/dates'
import { paymentLine } from '@/payments/reminders'

const LIMIT = 15

const section = (title: string, lines: string[], total: number) =>
  total > 0
    ? [
        `${title}: ${total}`,
        ...lines.map((line) => `• ${line}`),
        ...(total > lines.length ? [`…і ще ${total - lines.length}`] : []),
        '',
      ]
    : []

/** What the team has to do today, or an empty string when there is nothing. */
export const todaySummary = async (payload: Payload) => {
  const today = kyivDay()
  const until = { less_than_equal: dayToISO(today) }
  const late = (date?: string | null) => date && kyivDay(date) < today && 'прострочено'
  const join = (...parts: unknown[]) => parts.filter(Boolean).join(' · ')

  const [waiting, fresh, steps, tasks, payments] = await Promise.all([
    payload.find({
      collection: 'clients',
      where: { waitingSince: { exists: true } },
      sort: 'waitingSince',
      depth: 1,
      limit: LIMIT,
    }),
    payload.find({
      collection: 'inquiries',
      where: { status: { equals: 'new' } },
      sort: 'createdAt',
      limit: LIMIT,
    }),
    payload.find({
      collection: 'inquiries',
      where: { status: { in: [...OPEN_STATUSES] }, nextStepAt: until },
      sort: 'nextStepAt',
      limit: LIMIT,
    }),
    payload.find({
      collection: 'tasks',
      where: { status: { not_equals: 'done' }, dueDate: until },
      sort: 'dueDate',
      depth: 1,
      limit: LIMIT,
    }),
    payload.find({
      collection: 'payments',
      where: { status: { equals: 'unpaid' }, dueDate: until },
      sort: 'dueDate',
      depth: 1,
      limit: LIMIT,
    }),
  ])

  const lines = [
    ...section(
      'Клієнти чекають на відповідь',
      waiting.docs.map(({ name, manager, waitingSince }) =>
        join(name, (manager as Team)?.name, `з ${formatDay(kyivDay(waitingSince!))}`),
      ),
      waiting.totalDocs,
    ),
    ...section(
      'Нові заявки без відповіді',
      fresh.docs.map(({ id, name, phone, contact }) => join(`№${id} ${name}`, phone || contact)),
      fresh.totalDocs,
    ),
    ...section(
      'Наступні кроки із заявками',
      steps.docs.map(({ id, name, nextStep, nextStepAt, owner }) =>
        join(`№${id} ${name}: ${nextStep || 'зв’язатися'}`, owner, late(nextStepAt)),
      ),
      steps.totalDocs,
    ),
    ...section(
      'Задачі',
      tasks.docs.map(({ title, client, assignee, dueDate }) =>
        join(title, (client as Client)?.name, (assignee as Team)?.name, late(dueDate)),
      ),
      tasks.totalDocs,
    ),
    ...section(
      'Очікуємо оплату',
      payments.docs.map((payment) => {
        const client = payment.client as Client
        return join(`${client.name}: ${paymentLine(payment, client)}`, late(payment.dueDate))
      }),
      payments.totalDocs,
    ),
  ]

  return lines.length ? [`Справи на ${formatDay(today)}`, '', ...lines].join('\n').trim() : ''
}
