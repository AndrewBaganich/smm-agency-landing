// @vitest-environment node
// (logging in signs a token, which fails with the browser classes of jsdom)
import type { Payload, PayloadRequest, TypedUser } from 'payload'

import { sql } from '@payloadcms/db-postgres'
import { getPayload } from 'payload'
import sharp from 'sharp'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import config from '@/payload.config'
import { summaryCron } from '@/crm/cron'
import { kyivTime } from '@/payments/dates'
import { notifyOffice } from '@/push/send'
import { remindShoots } from '@/shoots/remind'
import { appEndpoints } from '@/specialists/endpoints'
import { remindPayments } from '@/specialists/reminders'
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

const PASSWORD = crypto.randomUUID()

let payload: Payload
let telegram: { chat: string; text: string }[] = []
let olena: number, petro: number
let olenaUser: TypedUser, petroUser: TypedUser, managerUser: TypedUser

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

const addUser = async (
  name: string,
  member: number | null,
  phone: string,
  role: 'manager' | 'specialist' = 'specialist',
) => {
  const data = {
    name,
    member,
    role,
    email: `${phone}@example.com`,
    password: PASSWORD,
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
      'references',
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
    managerUser = await addUser('Марта', null, 'marta', 'manager')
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
      ({ slug }) => slug !== 'users' && slug !== 'references' && !slug.startsWith('payload-'),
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
    const secondUser = await addUser('Ігор', null, 'ihor', 'manager')
    const taken = await Promise.all([
      call('/inquiries/:id/take', managerUser, id),
      call('/inquiries/:id/take', secondUser, id),
    ])
    expect(taken.map(({ status }) => status).sort()).toEqual([200, 409])

    const [winner, other] =
      taken[0].status === 200 ? [managerUser, secondUser] : [secondUser, managerUser]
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
      expect((await payload.count({ collection: 'push-subscriptions' })).totalDocs).toBe(2),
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

  it('gives requests and payments to managers, and nothing about them to specialists', async () => {
    const client = await payload.create({
      collection: 'clients',
      data: { name: 'Кав’ярня', status: 'active', manager: olena },
    })
    const dueDate = new Date(Date.now() - 86400000).toISOString()
    const { id } = await payload.create({
      collection: 'payments',
      data: { client: client.id, service: 'SMM', amount: 15000, dueDate, status: 'unpaid' },
    })
    const inquiry = await payload.create({
      collection: 'inquiries',
      data: { name: 'Ірина', channel: 'site', status: 'new' },
    })

    expect((await call('/payments/:id', olenaUser, id, { status: 'paid' })).status).toBe(403)
    expect((await call('/inquiries/:id/take', olenaUser, inquiry.id)).status).toBe(403)
    expect((await call('/inquiries/:id/close', olenaUser, inquiry.id)).status).toBe(403)

    await remindPayments(payload)
    await notifyOffice(payload, { title: 'Нова заявка з сайту', url: '/app/requests' })
    expect(sentTo('marta').map(({ notice }) => notice.title)).toEqual([
      'Очікуємо платежів: 1, прострочено: 1',
      'Нова заявка з сайту',
    ])
    expect([...sentTo('olena'), ...sentTo('petro')]).toHaveLength(0)

    expect((await call('/payments/:id', managerUser, id, { status: 'paid' })).status).toBe(200)
    const paid = await payload.findByID({ collection: 'payments', id })
    expect(paid.status).toBe('paid')
    expect(paid.paidAt).toBeTruthy()

    const access = { user: managerUser, overrideAccess: false } as const
    for (const collection of ['inquiries', 'payments', 'clients', 'team'] as const) {
      expect((await payload.count({ collection, ...access })).totalDocs).toBeGreaterThan(0)
    }
    for (const collection of ['expenses', 'messages', 'services'] as const) {
      await expect(payload.count({ collection, ...access })).rejects.toThrow()
    }
    const where = { id: { equals: id } }
    await expect(payload.delete({ collection: 'payments', where, ...access })).rejects.toThrow()

    const editor = { ...managerUser, role: 'editor' } as TypedUser
    await expect(
      payload.count({ collection: 'inquiries', user: editor, overrideAccess: false }),
    ).rejects.toThrow()
  })

  it('remembers a login only when asked to', async () => {
    const login = (body: object) => call('/login', null, undefined, body)
    const email = 'olena@example.com'
    const kept = await login({ email, password: PASSWORD, remember: true })
    const cookie = kept.headers.get('set-cookie')!
    const days = (Date.parse(cookie.match(/Expires=([^;]+)/)![1]) - Date.now()) / 86400000
    expect(Math.round(days)).toBe(30)

    const short = (await login({ email, password: PASSWORD, remember: false })).headers.get(
      'set-cookie',
    )!
    expect(short).toContain('payload-token=')
    expect(short).toContain('HttpOnly')
    expect(short).not.toMatch(/Expires|Max-Age/i)

    const wrong = await login({ email, password: 'wrong', remember: true })
    expect([wrong.status, wrong.headers.get('set-cookie')]).toEqual([401, null])
  })

  it('lets people set their own password', async () => {
    const change = (current: string, password: string) =>
      call('/password', olenaUser, undefined, { current, password })
    const login = async (password: string) =>
      (await call('/login', null, undefined, { email: 'olena@example.com', password })).status

    expect((await change('wrong', 'new-password')).status).toBe(400)
    expect((await change(PASSWORD, 'short')).status).toBe(400)
    expect((await change(PASSWORD, 'new-password')).status).toBe(200)
    expect([await login(PASSWORD), await login('new-password')]).toEqual([401, 200])
  })

  it('logs out the other devices when a password changes', async () => {
    const email = 'olena@example.com'
    const enter = async () =>
      (await payload.login({ collection: 'users', data: { email, password: PASSWORD } })).token!
    const who = async (token: string) =>
      (await payload.auth({ headers: new Headers({ Authorization: `JWT ${token}` }) })).user
    const [phone, laptop] = [await enter(), await enter()]

    const res = await call('/password', await who(phone), undefined, {
      current: PASSWORD,
      password: 'new-password',
    })
    expect(res.status).toBe(200)
    expect([(await who(phone))?.email, await who(laptop)]).toEqual([email, null])
  })

  it('refuses short passwords and SVG files', async () => {
    const user = {
      name: 'Іван',
      email: 'ivan@example.com',
      password: '1234567',
      role: 'editor' as const,
    }
    await expect(payload.create({ collection: 'users', data: user })).rejects.toThrow('8 символів')

    const data = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    )
    const file = { data, mimetype: 'image/svg+xml', name: 'logo.svg', size: data.length }
    await expect(
      payload.create({ collection: 'media', data: { alt: 'x' }, file }),
    ).rejects.toThrow()
  })

  it('lets people who plan the work add tasks and shoots', async () => {
    const client = await payload.create({
      collection: 'clients',
      data: { name: 'Кав’ярня', manager: olena, status: 'active' },
    })
    const task = {
      title: ' Сторіс ',
      assignee: String(petro),
      client: String(client.id),
      dueDate: '2026-12-29',
    }
    const shoot = {
      title: 'Меню',
      client: String(client.id),
      startsAt: '2026-07-01T14:30',
      people: [String(petro)],
      props: 'Чашки\n\n Скатертина ',
    }
    const add = async (path: string, body: object, user: TypedUser | null = managerUser) =>
      (await call(path, user, undefined, body)).status

    expect([await add('/tasks', task, petroUser), await add('/shoots', shoot, petroUser)]).toEqual([
      403, 403,
    ])
    expect(await add('/tasks', task, null)).toBe(401)
    expect(await add('/tasks', { ...task, title: ' ' })).toBe(400)
    expect(await add('/tasks', { ...task, assignee: '' })).toBe(400)
    expect(await add('/tasks', { ...task, client: '999999' })).toBe(400)
    expect(await add('/shoots', { ...shoot, client: '' })).toBe(400)
    expect(await add('/shoots', { ...shoot, startsAt: 'завтра' })).toBe(400)
    expect(await add('/shoots', { ...shoot, people: ['999999'] })).toBe(400)

    expect([await add('/tasks', task), await add('/shoots', shoot)]).toEqual([200, 200])
    const [tasks, shoots] = await Promise.all([
      payload.find({ collection: 'tasks', depth: 0 }),
      payload.find({ collection: 'shoots', depth: 0 }),
    ])
    expect(tasks.docs).toMatchObject([
      { title: 'Сторіс', assignee: petro, client: client.id, status: 'todo' },
    ])
    // 14:30 in Kyiv is 11:30 UTC in summer
    expect(shoots.docs).toMatchObject([
      {
        startsAt: '2026-07-01T11:30:00.000Z',
        people: [petro],
        props: [{ name: 'Чашки' }, { name: 'Скатертина' }],
        remindClient: false,
      },
    ])
    expect(kyivTime('2026-12-28T14:30')).toBe('2026-12-28T12:30:00.000Z')
    await vi.waitFor(() => expect(sentTo('petro')).toHaveLength(2))
  })

  it('sends the phone app only what the person may see', async () => {
    const addClient = (name: string, manager: number) =>
      payload.create({ collection: 'clients', data: { name, manager, status: 'active' } })
    const cafe = await addClient('Кав’ярня', olena)
    const bar = await addClient('Бар', petro)
    await addTask({ title: 'Своя', assignee: olena, client: cafe.id, dueDate: '2026-12-29' })
    await addTask({ title: 'Чужа', assignee: petro, client: bar.id })
    await addTask({ title: 'Зроблена', assignee: olena, status: 'done' })
    const startsAt = new Date(Date.now() + 86400000).toISOString()
    const shoot = { startsAt, status: 'planned' as const, people: [petro] }
    const props = [{ name: 'Чашки' }]
    for (const [title, client] of [
      ['Меню', cafe.id],
      ['Коктейлі', bar.id],
    ] as const) {
      await payload.create({ collection: 'shoots', data: { ...shoot, title, client, props } })
    }
    await payload.create({
      collection: 'inquiries',
      data: { name: 'Ірина', phone: '+380670000002', channel: 'site', status: 'new' },
    })
    const payment = { client: String(cafe.id), service: 'SMM', dueDate: '2026-12-30' }
    const add = async (body: object, user: TypedUser | null = managerUser) =>
      (await call('/payments', user, undefined, body)).status
    expect([await add(payment, null), await add(payment, olenaUser)]).toEqual([401, 403])
    expect(await add({ ...payment, client: '999999' })).toBe(400)
    expect(await add({ ...payment, amount: '-5' })).toBe(400)
    expect(await add({ ...payment, dueDate: '' })).toBe(400)
    expect(await add({ ...payment, amount: '15000', repeat: true })).toBe(200)

    expect((await call('/data', null)).status).toBe(401)
    const load = async (user: TypedUser) => (await call('/data', user)).json()
    const titles = (list: { title: string }[]) => list.map(({ title }) => title)

    const smm = await load(olenaUser)
    expect(titles(smm.tasks)).toEqual(['Своя'])
    expect(smm.tasks[0]).toMatchObject({
      day: '2026-12-29',
      client: 'Кав’ярня',
      canAskClient: false,
    })
    // A shoot of her own client, which someone else does
    expect(smm.shoots).toMatchObject([{ title: 'Меню', mine: false, people: ['Петро'] }])
    expect(smm.clients).toMatchObject([{ name: 'Кав’ярня' }])
    expect([smm.office, smm.choices]).toEqual([null, null])

    const photographer = await load(petroUser)
    expect(titles(photographer.tasks)).toEqual(['Чужа'])
    expect(titles(photographer.shoots).sort()).toEqual(['Коктейлі', 'Меню'])
    expect(photographer.shoots[0]).toMatchObject({ mine: true, props: [{ ready: false }] })

    const manager = await load(managerUser)
    expect([manager.tasks, manager.shoots, manager.clients]).toEqual([[], [], []])
    expect(manager.office).toMatchObject({
      inquiries: [{ name: 'Ірина', channel: 'Сайт', isNew: true }],
      payments: [{ client: 'Кав’ярня', amount: 15000, day: '2026-12-30', paid: false, share: 0 }],
    })
    expect(manager.choices.team).toHaveLength(2)
    // No password hashes, sessions or Telegram ids
    expect(JSON.stringify([smm, photographer, manager])).not.toMatch(
      /hash|salt|session|telegramChatId/i,
    )
  })

  it('shows references and props only to people on the shoot', async () => {
    const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: 'red' } })
      .png()
      .toBuffer()
    const upload = (name: string, file: object = {}) =>
      payload.create({
        collection: 'references',
        data: {},
        file: { data: png, mimetype: 'image/png', name, size: png.length, ...file },
      })
    const [mine, other] = [await upload('mine.png'), await upload('other.png')]
    await expect(upload('huge.png', { size: 101 * 1024 * 1024 })).rejects.toThrow('100 МБ')
    const script = { data: Buffer.from('<svg/>'), mimetype: 'image/svg+xml' }
    await expect(upload('script.svg', script)).rejects.toThrow()

    const client = await payload.create({
      collection: 'clients',
      data: { name: 'Кав’ярня', status: 'active' },
    })
    const add = (people: number[], reference: number) =>
      payload.create({
        collection: 'shoots',
        data: {
          title: 'Меню',
          client: client.id,
          startsAt: new Date().toISOString(),
          status: 'planned',
          people,
          references: [reference],
          props: [{ name: 'Скатертина' }, { name: 'Свічки' }],
        },
      })
    const shoot = await add([olena], mine.id)
    await add([petro], other.id)

    const seenBy = async (user: TypedUser) => {
      const { docs } = await payload.find({
        collection: 'references',
        user,
        overrideAccess: false,
      })
      return docs.map(({ filename }) => filename)
    }
    expect(await seenBy(olenaUser)).toEqual([mine.filename])
    expect(await seenBy(managerUser)).toHaveLength(2)
    await expect(
      payload.find({ collection: 'references', overrideAccess: false }),
    ).rejects.toThrow()

    const body = { item: shoot.props![1].id, ready: true }
    expect((await call('/shoots/:id/props', petroUser, shoot.id, body)).status).toBe(404)
    expect((await call('/shoots/:id/props', olenaUser, shoot.id, body)).status).toBe(200)
    const { props } = await payload.findByID({ collection: 'shoots', id: shoot.id })
    expect(props!.map(({ ready }) => ready)).toEqual([false, true])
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
