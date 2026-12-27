import type { Payload } from 'payload'

import type { Client } from '@/payload-types'

import { todaySummary } from '@/crm/today'
import { INQUIRY_STATUSES, OPEN_STATUSES } from '@/inquiries/statuses'
import { addDays, dayToISO, kyivDay } from '@/payments/dates'
import { paymentLine } from '@/payments/reminders'

const LIMIT = 20
const DAYS_AHEAD = 14

/** Shown in Telegram's command menu of the clients' groups. */
export const GROUP_COMMANDS = [{ command: 'task', description: 'Записати задачу для команди' }]

/** Shown in a colleague's private chat with the bot. */
export const PRIVATE_COMMANDS = [{ command: 'my', description: 'Мої задачі' }]

/** Shown in the team group. */
export const TEAM_COMMANDS = [
  { command: 'today', description: 'Що зробити сьогодні' },
  { command: 'requests', description: 'Відкриті заявки' },
  ...GROUP_COMMANDS,
  { command: 'payments', description: 'Неоплачені та найближчі платежі' },
]

const list = (title: string, lines: string[], total: number, empty: string) => {
  if (total === 0) return empty
  const rest = total > lines.length ? [`…і ще ${total - lines.length}, дивіться в адмінці`] : []
  return [`${title}: ${total}`, '', ...lines, ...rest].join('\n')
}

const requests = async (payload: Payload) => {
  const { docs, totalDocs } = await payload.find({
    collection: 'inquiries',
    where: { status: { in: [...OPEN_STATUSES] } },
    sort: 'createdAt',
    limit: LIMIT,
  })
  const lines = docs.map(({ id, name, phone, contact, status, owner }) =>
    [`№${id} ${name}`, phone || contact, INQUIRY_STATUSES[status], owner]
      .filter(Boolean)
      .join(' · '),
  )
  return list('Відкриті заявки', lines, totalDocs, 'Відкритих заявок немає.')
}

const payments = async (payload: Payload) => {
  const today = kyivDay()
  const { docs, totalDocs } = await payload.find({
    collection: 'payments',
    where: {
      status: { equals: 'unpaid' },
      dueDate: { less_than_equal: dayToISO(addDays(today, DAYS_AHEAD)) },
    },
    sort: 'dueDate',
    depth: 1,
    limit: LIMIT,
  })
  const lines = docs.map((payment) => {
    const client = payment.client as Client
    return [
      `${client.name}: ${paymentLine(payment, client)}`,
      kyivDay(payment.dueDate) < today && 'прострочено',
      !client.telegramChatId && 'групу не підключено',
    ]
      .filter(Boolean)
      .join(' · ')
  })
  return list(
    `Неоплачені платежі, включно з наступними ${DAYS_AHEAD} днями`,
    lines,
    totalDocs,
    'Неоплачених платежів немає.',
  )
}

/** Answers a team command from the site's own records, or returns null for any other text. */
export const answerCommand = async (payload: Payload, text: string) => {
  const command = text.match(/^\/(today|requests|payments)(@\w+)?$/)?.[1]
  if (command === 'today') return (await todaySummary(payload)) || 'На сьогодні справ немає.'
  if (command === 'requests') return requests(payload)
  if (command === 'payments') return payments(payload)
  return null
}
