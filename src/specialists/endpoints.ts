import type { Endpoint, Payload, PayloadRequest, Where } from 'payload'

import { sql } from '@payloadcms/db-postgres'
import { generatePayloadCookie } from 'payload/shared'

import type { User } from '@/payload-types'

import { canOpenAdmin, isOffice } from '../access/authenticated'
import { MIN_PASSWORD_LENGTH } from '../collections/Users'
import { dayToISO, kyivTime } from '../payments/dates'
import { requestApproval } from '../tasks/approval'
import { loadAppData } from './data'
import { ownOnly, ownShoots } from './scope'

const error = (message: string, status: number) => Response.json({ error: message }, { status })
const text = (value: unknown, maxLength: number) =>
  typeof value === 'string' ? value.trim().slice(0, maxLength) : undefined

/** An endpoint for people who are logged in, with their request body. */
const appEndpoint = (
  path: string,
  run: (req: PayloadRequest, user: User, body: Record<string, unknown>) => Promise<Response>,
): Endpoint => ({
  path: `/app${path}`,
  method: 'post',
  handler: async (req) => {
    if (!req.user) return error('Увійдіть ще раз', 401)
    const body = await req.json?.().catch(() => null)
    return run(req, req.user as User, body || {})
  },
})

/** POST /api/app/shoots/:id/props: ticks one item of a shoot's props, or unticks it. */
const tickProp = appEndpoint('/shoots/:id/props', async ({ payload, routeParams }, user, body) => {
  const id: Where = { id: { equals: Number(routeParams?.id) || 0 } }
  const { totalDocs } = await payload.count({
    collection: 'shoots',
    where: { and: [id, ownShoots(user)] },
  })
  if (totalDocs === 0) return error('Зйомку не знайдено', 404)

  // Only this row changes, so that two people can tick different items at once
  const { rows } = await payload.db.drizzle.execute(sql`
    UPDATE "shoots_props" SET "ready" = ${body.ready === true}
    WHERE "id" = ${String(body.item)} AND "_parent_id" = ${Number(routeParams?.id)}
    RETURNING "id"`)
  return rows.length ? Response.json({ ok: true }) : error('Цього реквізиту вже немає', 404)
})

/** The same, only for people who handle requests and payments. */
const officeEndpoint: typeof appEndpoint = (path, run) =>
  appEndpoint(path, async (req, user, body) =>
    isOffice(user) ? run(req, user, body) : error('Немає доступу', 403),
  )

/** POST /api/app/login: without "Remember me" the login ends when the browser closes. */
const login: Endpoint = {
  path: '/app/login',
  method: 'post',
  handler: async (req) => {
    const body = await req.json?.().catch(() => null)
    const [email, password] = [text(body?.email, 200), body?.password]
    if (!email || typeof password !== 'string') return error('Введіть пошту й пароль', 400)

    const { payload } = req
    const token = await payload.login({ collection: 'users', data: { email, password }, req }).then(
      (result) => result.token,
      () => null,
    )
    if (!token) return error('Пошта або пароль не підходять', 401)

    const cookie = generatePayloadCookie({
      collectionAuthConfig: payload.collections.users.config.auth,
      cookiePrefix: payload.config.cookiePrefix,
      token,
    })
    return Response.json(
      { ok: true },
      {
        headers: { 'Set-Cookie': body.remember ? cookie : cookie.replace(/ ?Expires=[^;]*;?/, '') },
      },
    )
  },
}

/** POST /api/app/password: people set their own password, so that the admin doesn't know it. */
const changePassword = appEndpoint('/password', async (req, user, body) => {
  const { payload } = req
  const { current, password } = body
  if (
    typeof current !== 'string' ||
    typeof password !== 'string' ||
    password.length < MIN_PASSWORD_LENGTH
  ) {
    return error('Новий пароль має містити щонайменше 8 символів', 400)
  }
  const data = { email: user.email, password: current }
  const known = await payload.login({ collection: 'users', data }).then(
    () => true,
    () => false,
  )
  if (!known) return error('Поточний пароль не підходить', 400)

  // Payload logs out the other devices, and `req` keeps this one logged in
  await payload.update({ collection: 'users', id: user.id, data: { password }, req })
  return Response.json({ ok: true })
})

/** The same, only for people who plan the work. */
const planningEndpoint: typeof appEndpoint = (path, run) =>
  appEndpoint(path, async (req, user, body) =>
    canOpenAdmin(user) ? run(req, user, body) : error('Немає доступу', 403),
  )

const exists = async (payload: Payload, collection: 'clients' | 'team', ids: number[]) => {
  const { totalDocs } = await payload.count({ collection, where: { id: { in: ids } } })
  return totalDocs === ids.length
}

/** POST /api/app/tasks: adds a task for a colleague. */
const addTask = planningEndpoint('/tasks', async ({ payload }, _, body) => {
  const [title, day] = [text(body.title, 200), text(body.dueDate, 10)]
  const [assignee, client] = [Number(body.assignee) || 0, Number(body.client) || null]
  if (!title) return error('Напишіть, що зробити', 400)
  if (!(await exists(payload, 'team', [assignee]))) return error('Виберіть відповідального', 400)
  if (client && !(await exists(payload, 'clients', [client]))) {
    return error('Цього клієнта вже немає', 400)
  }
  if (day && !/^\d{4}-\d\d-\d\d$/.test(day)) return error('Перевірте дату', 400)

  await payload.create({
    collection: 'tasks',
    data: {
      title,
      assignee,
      client,
      status: 'todo',
      dueDate: day ? dayToISO(day) : undefined,
      notes: text(body.notes, 3500) || undefined,
    },
  })
  return Response.json({ ok: true })
})

/** POST /api/app/shoots: adds a shoot. */
const addShoot = planningEndpoint('/shoots', async ({ payload }, _, body) => {
  const [title, time] = [text(body.title, 200), text(body.startsAt, 16)]
  const client = Number(body.client) || 0
  const chosen = Array.isArray(body.people) ? body.people : []
  const people = [...new Set(chosen.map((id) => Number(id) || 0))]
  if (!title) return error('Напишіть, що знімаємо', 400)
  if (!(await exists(payload, 'clients', [client]))) return error('Виберіть клієнта', 400)
  if (!time || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(time)) return error('Вкажіть дату й час', 400)
  if (people.length && !(await exists(payload, 'team', people))) {
    return error('Когось із вибраних людей уже немає в команді', 400)
  }

  const props = (text(body.props, 3500) || '')
    .split('\n')
    .map((name) => name.trim())
    .filter(Boolean)
  await payload.create({
    collection: 'shoots',
    data: {
      title,
      client,
      people,
      startsAt: kyivTime(time),
      place: text(body.place, 300) || undefined,
      notes: text(body.notes, 3500) || undefined,
      props: props.map((name) => ({ name })),
      remindClient: body.remindClient === 'yes',
      status: 'planned',
    },
  })
  return Response.json({ ok: true })
})

/** POST /api/app/payments: adds a payment that a client owes. */
const addPayment = officeEndpoint('/payments', async ({ payload }, _, body) => {
  const [service, day] = [text(body.service, 200), text(body.dueDate, 10)]
  const client = Number(body.client) || 0
  const amount = body.amount ? Number(body.amount) : undefined
  if (!(await exists(payload, 'clients', [client]))) return error('Виберіть клієнта', 400)
  if (!service) return error('Напишіть, за що платить клієнт', 400)
  if (amount !== undefined && !(amount > 0 && amount < 1e9)) return error('Перевірте суму', 400)
  if (!day || !/^\d{4}-\d\d-\d\d$/.test(day)) return error('Вкажіть дату оплати', 400)

  await payload.create({
    collection: 'payments',
    data: {
      client,
      service,
      amount,
      dueDate: dayToISO(day),
      repeat: body.repeat === true,
      status: 'unpaid',
    },
  })
  return Response.json({ ok: true })
})

/** GET /api/app/data: everything that the phone app shows to this person. */
const appData: Endpoint = {
  path: '/app/data',
  method: 'get',
  handler: async ({ payload, user }) => {
    if (!user) return error('Увійдіть ще раз', 401)
    const data = await loadAppData(payload, user as User)
    return Response.json(data, { headers: { 'Cache-Control': 'private, no-store' } })
  },
}

const findOwnTask = async ({ payload, routeParams }: PayloadRequest, user: User) => {
  const id: Where = { id: { equals: Number(routeParams?.id) || 0 } }
  const { docs } = await payload.find({
    collection: 'tasks',
    where: { and: [id, ownOnly(user, 'assignee')] },
    depth: 1,
    limit: 1,
  })
  return docs[0]
}

/** POST /api/app/tasks/:id: changes the status, or what the client gets to approve. */
const updateTask = appEndpoint('/tasks/:id', async (req, user, body) => {
  const task = await findOwnTask(req, user)
  if (!task) return error('Задачу не знайдено', 404)

  const { status } = body
  if (status !== undefined && status !== 'todo' && status !== 'doing' && status !== 'done') {
    return error('Невідомий статус', 400)
  }
  await req.payload.update({
    collection: 'tasks',
    id: task.id,
    data: { status, clientText: text(body.clientText, 3500), link: text(body.link, 500) },
  })
  return Response.json({ ok: true })
})

/** POST /api/app/tasks/:id/approval: sends the work to the client's Telegram group. */
const askApproval = appEndpoint('/tasks/:id/approval', async (req, user) => {
  const task = await findOwnTask(req, user)
  return task ? requestApproval(req.payload, task) : error('Задачу не знайдено', 404)
})

/** POST /api/app/inquiries/:id/take: takes a new request that nobody has taken yet. */
const takeInquiry = officeEndpoint(
  '/inquiries/:id/take',
  async ({ payload, routeParams }, user) => {
    const id = Number(routeParams?.id) || 0
    // One statement, so that only one of two people who tap at once gets the request
    const { rows } = await payload.db.drizzle.execute(sql`
    UPDATE "inquiries" SET "status" = 'in-progress', "taken_by_id" = ${user.id}
    WHERE "id" = ${id} AND "status" = 'new' RETURNING "id"`)
    if (rows.length === 0) return error('Цю заявку вже взяли', 409)

    // Saved the usual way too, so that the message in the team group shows who took it
    await payload.update({
      collection: 'inquiries',
      id,
      data: { status: 'in-progress', owner: user.name || user.email },
    })
    return Response.json({ ok: true })
  },
)

/** POST /api/app/inquiries/:id/close: closes a request that this person took. */
const closeInquiry = officeEndpoint(
  '/inquiries/:id/close',
  async ({ payload, routeParams }, user) => {
    const { docs } = await payload.update({
      collection: 'inquiries',
      where: {
        id: { equals: Number(routeParams?.id) || 0 },
        status: { in: ['in-progress', 'proposal'] },
        takenBy: { equals: user.id },
      },
      data: { status: 'closed' },
    })
    return docs.length ? Response.json({ ok: true }) : error('Заявку не знайдено', 404)
  },
)

/** POST /api/app/payments/:id: marks a client's payment as paid, or takes that back. */
const updatePayment = officeEndpoint('/payments/:id', async ({ payload, routeParams }, _, body) => {
  const { status } = body
  if (status !== 'paid' && status !== 'unpaid') return error('Невідомий статус', 400)

  const { docs } = await payload.update({
    collection: 'payments',
    where: { id: { equals: Number(routeParams?.id) || 0 }, status: { not_equals: 'cancelled' } },
    data: { status },
  })
  return docs.length ? Response.json({ ok: true }) : error('Платіж не знайдено', 404)
})

const PUSH_HOSTS =
  /^https:\/\/([\w-]+\.)*(googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)\//

/** POST /api/app/push: this phone wants notifications. */
const subscribe = appEndpoint('/push', async ({ payload }, user, body) => {
  const endpoint = text(body.endpoint, 1000)
  const keys = (body.keys || {}) as Record<string, unknown>
  const [p256dh, auth] = [text(keys.p256dh, 200), text(keys.auth, 100)]
  // The site calls this address later, so it has to belong to a real push service
  if (!endpoint || !PUSH_HOSTS.test(endpoint) || !p256dh || !auth) {
    return error('Цей браузер не підтримується', 400)
  }

  // The phone may have belonged to another login before
  await payload.delete({
    collection: 'push-subscriptions',
    where: { endpoint: { equals: endpoint } },
  })
  await payload.create({
    collection: 'push-subscriptions',
    data: { user: user.id, endpoint, p256dh, auth },
  })
  return Response.json({ ok: true })
})

/** POST /api/app/push/off: on logout, so that the next person doesn't get someone's tasks. */
const unsubscribe = appEndpoint('/push/off', async ({ payload }, user, body) => {
  await payload.delete({
    collection: 'push-subscriptions',
    where: { endpoint: { equals: text(body.endpoint, 1000) || '' }, user: { equals: user.id } },
  })
  return Response.json({ ok: true })
})

export const appEndpoints = [
  login,
  changePassword,
  addTask,
  addShoot,
  addPayment,
  appData,
  updateTask,
  askApproval,
  takeInquiry,
  closeInquiry,
  updatePayment,
  tickProp,
  subscribe,
  unsubscribe,
]
