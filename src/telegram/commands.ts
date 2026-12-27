import type { Payload } from 'payload'

import type { Client } from '@/payload-types'

import { INQUIRY_STATUSES } from '@/inquiries/statuses'
import { addDays, dayToISO, kyivDay } from '@/payments/dates'
import { paymentLine } from '@/payments/reminders'

const LIMIT = 20
const DAYS_AHEAD = 14

/** Shown in Telegram's command menu of the team group. */
export const TEAM_COMMANDS = [
  { command: 'requests', description: 'Відкриті заявки' },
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
    where: { status: { in: ['new', 'in-progress'] } },
    sort: 'createdAt',
    limit: LIMIT,
  })
  const lines = docs.map(({ id, name, phone, status, owner }) =>
    [`№${id} ${name}`, phone, INQUIRY_STATUSES[status], owner].filter(Boolean).join(' · '),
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
  const command = text.match(/^\/(requests|payments)(@\w+)?$/)?.[1]
  if (command === 'requests') return requests(payload)
  if (command === 'payments') return payments(payload)
  return null
}
