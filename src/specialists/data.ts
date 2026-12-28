import type { Payload, Where } from 'payload'

import type { Client, Payment, Reference, Shoot, Task, Team, User } from '@/payload-types'

import { isAdmin } from '../access/admin'
import { canOpenAdmin, isOffice } from '../access/authenticated'
import { CHANNELS } from '../inquiries/statuses'
import { addDays, dayToISO, kyivDay } from '../payments/dates'
import { partnerShare } from '../payments/share'
import { loadChoices } from './choices'
import { memberOf, ownOnly, ownShoots } from './scope'

const HOUR_MS = 60 * 60 * 1000

/** A related document, or null if it was deleted. */
const related = <T extends object>(value: number | T | null | undefined) =>
  value && typeof value === 'object' ? value : null

const toTask = ({ id, title, status, dueDate, notes, clientText, link, client }: Task) => ({
  id,
  title,
  status,
  day: dueDate ? kyivDay(dueDate) : null,
  notes: notes || '',
  clientText: clientText || '',
  link: link || '',
  client: related<Client>(client)?.name || '',
  clientId: related<Client>(client)?.id ?? null,
  canAskClient: Boolean(related<Client>(client)?.telegramChatId),
})

const toShoot = (user: User) => (shoot: Shoot) => {
  const people = (shoot.people || [])
    .map((person) => related<Team>(person))
    .filter((p) => p !== null)
  const member = memberOf(user)
  const references = (shoot.references || []).map((item) => related<Reference>(item))
  return {
    id: shoot.id,
    title: shoot.title,
    startsAt: shoot.startsAt,
    place: shoot.place || '',
    notes: shoot.notes || '',
    client: related<Client>(shoot.client)?.name || '',
    clientId: related<Client>(shoot.client)?.id ?? null,
    people: people.map(({ name }) => name),
    // People also get the shoots of their own clients, which aren't theirs to do
    mine: member ? people.some(({ id }) => id === member) : isAdmin(user),
    props: (shoot.props || []).map(({ id, name, ready }) => ({ id, name, ready: Boolean(ready) })),
    references: references.flatMap((item) =>
      item?.url
        ? [{ id: item.id, url: item.url, type: item.mimeType || '', caption: item.caption || '' }]
        : [],
    ),
  }
}

const toPayment = (payment: Payment) => ({
  id: payment.id,
  client: related<Client>(payment.client)?.name || '',
  service: payment.service,
  amount: payment.amount ?? null,
  day: kyivDay(payment.dueDate),
  paid: payment.status === 'paid',
  partner: related<Team>(payment.partner)?.name || '',
  share: partnerShare(payment),
})

/** Requests and payments, for the people who handle them. */
const loadOffice = async (payload: Payload, user: User) => {
  const since = dayToISO(addDays(kyivDay(), -7))
  const [inquiries, payments] = await Promise.all([
    payload.find({
      collection: 'inquiries',
      where: {
        or: [
          { status: { equals: 'new' } },
          { status: { in: ['in-progress', 'proposal'] }, takenBy: { equals: user.id } },
        ],
      },
      sort: '-createdAt',
      depth: 0,
      pagination: false,
    }),
    payload.find({
      collection: 'payments',
      where: {
        or: [
          { status: { equals: 'unpaid' } },
          { status: { equals: 'paid' }, paidAt: { greater_than: since } },
        ],
      },
      sort: 'dueDate',
      depth: 1,
      pagination: false,
    }),
  ])
  return {
    inquiries: inquiries.docs.map(({ id, name, phone, contact, message, channel, status }) => ({
      id,
      name,
      phone: phone || '',
      contact: contact || '',
      message: message || '',
      channel: CHANNELS[channel],
      isNew: status === 'new',
    })),
    payments: payments.docs.map(toPayment),
  }
}

/** Everything that the phone app shows to one person, with the same limits as the pages in /app. */
export const loadAppData = async (payload: Payload, user: User) => {
  const all = { depth: 1, pagination: false } as const
  const upcoming: Where = {
    status: { equals: 'planned' },
    startsAt: { greater_than: new Date(Date.now() - 6 * HOUR_MS).toISOString() },
  }
  const [tasks, shoots, clients, office, choices] = await Promise.all([
    payload.find({
      collection: 'tasks',
      where: { and: [{ status: { not_equals: 'done' } }, ownOnly(user, 'assignee')] },
      sort: 'dueDate',
      ...all,
    }),
    payload.find({
      collection: 'shoots',
      where: { and: [upcoming, ownShoots(user)] },
      sort: 'startsAt',
      ...all,
    }),
    payload.find({
      collection: 'clients',
      where: { and: [{ status: { equals: 'active' } }, ownOnly(user, 'manager')] },
      sort: 'name',
      ...all,
    }),
    isOffice(user) ? loadOffice(payload, user) : null,
    canOpenAdmin(user) ? loadChoices(payload) : null,
  ])

  return {
    today: kyivDay(),
    user: {
      name: user.name || '',
      email: user.email,
      role: user.role,
      linked: Boolean(memberOf(user)) || isAdmin(user),
    },
    tasks: tasks.docs.map(toTask),
    shoots: shoots.docs.map(toShoot(user)),
    clients: clients.docs.map(({ id, name, contact, phone, links, notes }) => ({
      id,
      name,
      contact: contact || '',
      phone: phone || '',
      links: links || '',
      notes: notes || '',
    })),
    office,
    choices,
  }
}
