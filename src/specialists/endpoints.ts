import type { Endpoint, PayloadRequest, Where } from 'payload'

import { sql } from '@payloadcms/db-postgres'

import type { User } from '@/payload-types'

import { requestApproval } from '../tasks/approval'
import { ownOnly } from './scope'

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
const takeInquiry = appEndpoint('/inquiries/:id/take', async ({ payload, routeParams }, user) => {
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
})

/** POST /api/app/inquiries/:id/close: closes a request that this person took. */
const closeInquiry = appEndpoint('/inquiries/:id/close', async ({ payload, routeParams }, user) => {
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
  updateTask,
  askApproval,
  takeInquiry,
  closeInquiry,
  subscribe,
  unsubscribe,
]
