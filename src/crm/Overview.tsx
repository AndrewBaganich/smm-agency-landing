import type { Payload, Where } from 'payload'

import Link from 'next/link'
import React from 'react'

import type { User } from '@/payload-types'

import { isAdmin } from '@/access/admin'
import { OPEN_STATUSES } from '@/inquiries/statuses'
import { dayToISO, kyivDay, nextMonth } from '@/payments/dates'
import './Overview.scss'

type Card = { title: string; value: string | number; note?: string; href: string; alert?: boolean }

const money = (amount: number) => `${amount.toLocaleString('uk-UA')} грн`

/** An admin list address with the same filter that a card counts by. */
const listURL = (collection: string, filters: [field: string, operator: string, value: string][]) =>
  `/admin/collections/${collection}?` +
  new URLSearchParams(
    filters.map(([field, operator, value], i) => [
      `where[or][0][and][${i}][${field}][${operator}]`,
      value,
    ]),
  )

const loadPayments = async (payload: Payload, where: Where) => {
  const { docs } = await payload.find({
    collection: 'payments',
    where,
    depth: 0,
    pagination: false,
    select: { amount: true, status: true },
  })
  const sum = (list: typeof docs) => list.reduce((total, { amount }) => total + (amount || 0), 0)
  return {
    count: docs.length,
    total: sum(docs),
    paid: sum(docs.filter((p) => p.status === 'paid')),
  }
}

const moneyCards = async (payload: Payload, today: string): Promise<Card[]> => {
  const start = dayToISO(`${today.slice(0, 8)}01`)
  const end = dayToISO(nextMonth(today, 1))
  const [month, overdue] = await Promise.all([
    loadPayments(payload, {
      status: { not_equals: 'cancelled' },
      dueDate: { greater_than_equal: start, less_than: end },
    }),
    loadPayments(payload, {
      status: { equals: 'unpaid' },
      dueDate: { less_than: dayToISO(today) },
    }),
  ])

  return [
    {
      title: 'Оплачено цього місяця',
      value: money(month.paid),
      note: `із запланованих ${money(month.total)}`,
      href: listURL('payments', [
        ['dueDate', 'greater_than_equal', start],
        ['dueDate', 'less_than', end],
      ]),
    },
    {
      title: 'Прострочені платежі',
      value: money(overdue.total),
      note: `платежів: ${overdue.count}`,
      href: listURL('payments', [
        ['status', 'equals', 'unpaid'],
        ['dueDate', 'less_than', dayToISO(today)],
      ]),
      alert: overdue.count > 0,
    },
  ]
}

/** The first thing on the admin's home page: what needs attention now. */
export const Overview = async ({ payload, user }: { payload: Payload; user?: User }) => {
  if (!user) return null

  const today = kyivDay()
  const count = async (collection: 'clients' | 'inquiries' | 'tasks', where: Where) =>
    (await payload.count({ collection, where })).totalDocs

  const [waiting, fresh, open, tasks, late, clients, moneyList] = await Promise.all([
    count('clients', { waitingSince: { exists: true } }),
    count('inquiries', { status: { equals: 'new' } }),
    count('inquiries', { status: { in: [...OPEN_STATUSES] } }),
    count('tasks', { status: { not_equals: 'done' } }),
    count('tasks', { status: { not_equals: 'done' }, dueDate: { less_than: dayToISO(today) } }),
    count('clients', { status: { equals: 'active' } }),
    isAdmin(user) ? moneyCards(payload, today) : [],
  ])

  const cards: Card[] = [
    {
      title: 'Чекають на відповідь',
      value: waiting,
      note: 'клієнти в Telegram',
      href: listURL('clients', [['waitingSince', 'exists', 'true']]),
      alert: waiting > 0,
    },
    {
      title: 'Нові заявки',
      value: fresh,
      note: `усього відкритих: ${open}`,
      href: listURL('inquiries', [['status', 'equals', 'new']]),
      alert: fresh > 0,
    },
    {
      title: 'Незавершені задачі',
      value: tasks,
      note: `прострочених: ${late}`,
      href: listURL('tasks', [['status', 'not_equals', 'done']]),
      alert: late > 0,
    },
    {
      title: 'Активні клієнти',
      value: clients,
      href: listURL('clients', [['status', 'equals', 'active']]),
    },
    ...moneyList,
  ]

  return (
    <section aria-label="Огляд" className="crm-overview">
      <h2>Огляд</h2>
      <div className="crm-overview__grid">
        {cards.map(({ title, value, note, href, alert }) => (
          <Link
            className={`crm-overview__card${alert ? ' crm-overview__card--alert' : ''}`}
            href={href}
            key={title}
          >
            <span>{title}</span>
            <strong>{value}</strong>
            {note && <small>{note}</small>}
          </Link>
        ))}
      </div>
    </section>
  )
}
