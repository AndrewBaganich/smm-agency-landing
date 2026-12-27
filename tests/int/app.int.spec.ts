import type { Payload, PayloadRequest, TypedUser } from 'payload'

import { sql } from '@payloadcms/db-postgres'
import { getPayload } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import config from '@/payload.config'
import { summaryCron } from '@/crm/cron'
import { remindShoots } from '@/shoots/remind'
import { appEndpoints } from '@/specialists/endpoints'
import { ownOnly } from '@/specialists/scope'

const push = vi.hoisted(() => ({ sent: [] as { phone: string; notice: any }[], gone: '' }))

vi.mock('web-push', async (original) => {
  const real = await original<typeof import('web-push')>()
  return {
    ...real,
    sendNotification: async (subscription: any, body: string, options: any) => {
      // Encrypts and signs for real, so wrong keys fail here as they would on a phone
      real.generateRequestDetails(subscription, body, options)
      if (subscription.endpoint === push.gone) {
        throw new real.WebPushError('gone', 410, {}, '', subscription.endpoint)
      }
      push.sent.push({ phone: subscription.endpoint, notice: JSON.parse(body) })
    },
  }
})

const PHONE = 'https://fcm.googleapis.com/fcm/send/'
const KEYS = {
  p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM',
  auth: 'tBHItJI5svbpez7KI4CCXg',
}

let payload: Payload
let telegram: { chat: string; text: string }[] = []
let olena: number, petro: number
let olenaUser: TypedUser, petroUser: TypedUser

const call = (path: string, user: TypedUser | null, id?: number, body: object = {}) =>
  appEndpoints
    .find((endpoint) => endpoint.path === `/app${path}`)!
    .handler({
      payload,
      user,
      routeParams: { id: String(id) },
      json: async () => body,
    } as unknown as PayloadRequest)

const addMember = async (name: string) => {
  const { rows } = await payload.db.drizzle.execute(sql`
    WITH photo AS (INSERT INTO "media" ("filename") VALUES (${`${crypto.randomUUID()}.png`}) RETURNING "id")
    INSERT INTO "team" ("name", "position", "photo_id") SELECT ${name}, 'SMM', "id" FROM photo
    RETURNING "id"`)
  return Number(rows[0].id)
}

const addUser = async (name: string, member: number, phone: string) => {
  const data = {
    name,
    member,
    role: 'specialist' as const,
    email: `${phone}@example.com`,
    password: crypto.randomUUID(),
  }
  const user = { ...(await payload.create({ collection: 'users', data })), collection: 'users' }
  await call('/push', user as TypedUser, undefined, { endpoint: PHONE + phone, keys: KEYS })
  return user as TypedUser
}

const sentTo = (phone: string) => push.sent.filter((item) => item.phone === PHONE + phone)

const addTask = (data: object) =>
  payload.create({ collection: 'tasks', data: { title: 'Сторіс', status: 'todo', ...data } })

const statusOf = async (id: number) => (await payload.findByID({ collection: 'tasks', id })).status

describe.skipIf(!process.env.TEST_DATABASE_URL)('app for specialists', () => {
  beforeAll(async () => {
    vi.stubEnv('TELEGRAM_BOT_TOKEN', 'token')
    vi.stubEnv('TELEGRAM_TEAM_CHAT_ID', '-100500')
    vi.stubEnv('CRON_SECRET', 'cron')
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      const { chat_id, text } = JSON.parse(String(init.body))
      telegram.push({ chat: String(chat_id), text })
      const result = { message_id: 1, chat: { id: Number(chat_id) } }
      return new Response(JSON.stringify({ ok: true, result }))
    })
    payload = await getPayload({ config })
  })

  beforeEach(async () => {
    for (const collection of [
      'reminders',
      'payments',
      'tasks',
      'shoots',
      'messages',
      'clients',
      'inquiries',
      'expenses',
      'push-subscriptions',
      'users',
      'team',
    ] as const) {
      await payload.delete({ collection, where: { id: { exists: true } } })
    }
    // The first user always becomes an admin
    const admin = { name: 'Андрій', email: 'admin@example.com', password: crypto.randomUUID() }
    await payload.create({ collection: 'users', data: { ...admin, role: 'admin' } })
    olena = await addMember('Олена')
    petro = await addMember('Петро')
    olenaUser = await addUser('Олена', olena, 'olena')
    petroUser = await addUser('Петро', petro, 'petro')
    push.sent = []
    push.gone = ''
    telegram = []
  })

  afterAll(async () => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('keeps specialists out of everything except the app', async () => {
    const access = { user: olenaUser, overrideAccess: false } as const
    const collections = payload.config.collections.filter(
      ({ slug }) => slug !== 'users' && !slug.startsWith('payload-'),
    )
    const allowed = async (check: unknown, user: TypedUser | null) =>
      (check as (args: object) => unknown)({ req: { user, payload, headers: new Headers() } })

    // Whatever strangers can't do, specialists can't do either
    for (const { slug, access: rules } of [...collections, ...payload.config.globals]) {
      for (const name of ['create', 'read', 'update', 'delete'] as const) {
        const rule = (rules as Record<string, unknown>)[name]
        if (!rule) continue
        const [stranger, specialist] = [await allowed(rule, null), await allowed(rule, olenaUser)]
        expect({ slug, name, specialist }).toEqual({ slug, name, specialist: stranger })
      }
    }

    const { docs } = await payload.find({ collection: 'users', ...access })
    expect(docs.map(({ name }) => name)).toEqual(['Олена'])

    // A specialist can't become someone else
    const data = { role: 'admin' as const, member: petro }
    await payload.update({ collection: 'users', id: olenaUser.id, data, ...access })
    const after = await payload.findByID({ collection: 'users', id: olenaUser.id, depth: 0 })
    expect([after.role, after.member]).toEqual(['specialist', olena])
  })

  it('shows an unlinked specialist nothing, and an admin everything', () => {
    expect(ownOnly({ ...olenaUser, member: null } as never, 'assignee')).toEqual({
      assignee: { in: [0] },
    })
    expect(ownOnly({ role: 'admin' } as never, 'assignee')).toEqual({})
  })

  it('lets people change only their own tasks', async () => {
    const { id } = await addTask({ assignee: olena, clientText: 'Текст', link: 'https://a.b' })
    expect((await call('/tasks/:id', null, id, { status: 'done' })).status).toBe(401)
    expect((await call('/tasks/:id', petroUser, id, { status: 'done' })).status).toBe(404)
    expect((await call('/tasks/:id/approval', petroUser, id)).status).toBe(404)
    expect((await call('/tasks/:id', olenaUser, id, { status: 'approved' })).status).toBe(400)
    expect(await statusOf(id)).toBe('todo')

    expect((await call('/tasks/:id', olenaUser, id, { status: 'done' })).status).toBe(200)
    const task = await payload.findByID({ collection: 'tasks', id })
    expect(task).toMatchObject({ status: 'done', clientText: 'Текст', link: 'https://a.b' })
  })

  it('sends work to the client for approval', async () => {
    const data = { name: 'Кав’ярня', status: 'active' as const, telegramChatId: '-7001' }
    const client = await payload.create({ collection: 'clients', data })
    const { id } = await addTask({ assignee: olena, client: client.id })
    await call('/tasks/:id', olenaUser, id, { clientText: 'Новий пост' })
    expect((await call('/tasks/:id/approval', olenaUser, id)).status).toBe(200)
    expect(await statusOf(id)).toBe('review')
    expect(telegram.find(({ chat }) => chat === '-7001')?.text).toContain('Новий пост')
  })

  it('gives a new request to one person only', async () => {
    const data = { name: 'Ірина', channel: 'site' as const, status: 'new' as const }
    const { id } = await payload.create({ collection: 'inquiries', data })
    const taken = await Promise.all([
      call('/inquiries/:id/take', olenaUser, id),
      call('/inquiries/:id/take', petroUser, id),
    ])
    expect(taken.map(({ status }) => status).sort()).toEqual([200, 409])

    const [winner, other] =
      taken[0].status === 200 ? [olenaUser, petroUser] : [petroUser, olenaUser]
    expect((await call('/inquiries/:id/close', other, id)).status).toBe(404)
    expect((await call('/inquiries/:id/close', winner, id)).status).toBe(200)
  })

  it('notifies only the person a task is for, and forgets phones without the app', async () => {
    await addTask({ assignee: olena })
    await vi.waitFor(() => expect(sentTo('olena')).toHaveLength(1))
    expect(sentTo('olena')[0].notice.title).toBe('Нова задача: Сторіс')
    expect(sentTo('petro')).toHaveLength(0)

    push.gone = `${PHONE}petro`
    await addTask({ assignee: petro })
    await vi.waitFor(async () =>
      expect((await payload.count({ collection: 'push-subscriptions' })).totalDocs).toBe(1),
    )
  })

  it('reminds each person in the morning about their own tasks', async () => {
    const dueDate = new Date(Date.now() - 2 * 86400000).toISOString()
    await addTask({ title: 'Звіт', assignee: olena, dueDate })
    await addTask({ title: 'Нічия', dueDate })
    await vi.waitFor(() => expect(push.sent).toHaveLength(1))
    push.sent = []

    const headers = new Headers({ authorization: 'Bearer cron' })
    await summaryCron.handler({ payload, headers } as PayloadRequest)
    expect(push.sent).toHaveLength(1)
    expect(sentTo('olena')[0].notice).toMatchObject({
      title: 'Задачі на сьогодні: 1, прострочено: 1',
      body: 'Звіт',
    })
  })

  it('accepts only real push services', async () => {
    const bad = { endpoint: 'https://evil.example/fcm.googleapis.com/', keys: KEYS }
    expect((await call('/push', olenaUser, undefined, bad)).status).toBe(400)
  })

  it('reminds the client and the team once about tomorrow’s shoot, and again if it moves', async () => {
    const addClient = (name: string, telegramChatId: string) =>
      payload.create({ collection: 'clients', data: { name, status: 'active', telegramChatId } })
    const [client, quiet] = [await addClient('Кав’ярня', '-7001'), await addClient('Бар', '-7002')]
    const inDays = (days: number) => new Date(Date.now() + days * 86400000).toISOString()
    const add = (data: { startsAt: string; client: number; remindClient?: boolean }) =>
      payload.create({
        collection: 'shoots',
        data: { title: 'Меню', place: 'Корзо, 5', people: [olena], status: 'planned', ...data },
      })
    const shoot = await add({ client: client.id, startsAt: inDays(1) })
    await add({ client: quiet.id, startsAt: inDays(1), remindClient: false })
    await add({ client: quiet.id, startsAt: inDays(3) })
    await vi.waitFor(() => expect(sentTo('olena')).toHaveLength(3))
    push.sent = []

    expect(await remindShoots(payload)).toBe(2)
    expect(await remindShoots(payload)).toBe(0)
    expect(telegram).toHaveLength(1)
    expect(telegram[0].chat).toBe('-7001')
    expect(telegram[0].text).toContain('завтра зйомка: Меню')
    expect(telegram[0].text).toContain('Корзо, 5')
    expect(sentTo('olena')).toHaveLength(2)
    expect(sentTo('petro')).toHaveLength(0)

    const startsAt = new Date(new Date(shoot.startsAt).getTime() - 60000).toISOString()
    await payload.update({ collection: 'shoots', id: shoot.id, data: { startsAt } })
    expect(await remindShoots(payload)).toBe(1)
    expect(telegram).toHaveLength(2)

    // The history stays: such a client is finished, not deleted
    await payload.delete({ collection: 'clients', where: { id: { equals: client.id } } })
    expect((await payload.count({ collection: 'clients' })).totalDocs).toBe(2)
  })
})
