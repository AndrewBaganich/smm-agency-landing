import type { Payload, PayloadRequest } from 'payload'

import { sql } from '@payloadcms/db-postgres'
import { getPayload } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Client } from '@/payload-types'

import config from '@/payload.config'
import { summaryCron } from '@/crm/cron'
import { createClient } from '@/inquiries/client'
import { sendPendingAlerts } from '@/inquiries/telegram'
import { sendMessage } from '@/messages/send'
import { repeatMonthly } from '@/payments/monthly'
import { kyivDay } from '@/payments/dates'
import { askApproval } from '@/tasks/approval'
import { webhookSecret } from '@/telegram/api'
import { telegramEndpoints } from '@/telegram/endpoints'

type Call = { method: string; body: Record<string, any> }

const TEAM = -100500
const GROUP = -7001
const COLLEAGUE = { id: 1, first_name: 'Олена' }
const CUSTOMER = { id: 2, first_name: 'Іван' }
const [webhook] = telegramEndpoints

let payload: Payload
let calls: Call[] = []
let messageId = 1000
let broken: number[] = []

const update = (body: object) =>
  webhook.handler({
    payload,
    headers: new Headers({ 'x-telegram-bot-api-secret-token': webhookSecret() }),
    json: async () => body,
  } as unknown as PayloadRequest)

const write = (from: object, message: object, chat = GROUP) =>
  update({
    message: {
      message_id: ++messageId,
      date: Math.floor(Date.now() / 1000),
      chat: { id: chat, type: 'group' },
      from,
      ...message,
    },
  })

const as = (role: string, id: number, body: object = {}) =>
  ({
    payload,
    user: { role, name: 'Марта' },
    routeParams: { id: String(id) },
    json: async () => body,
  }) as unknown as PayloadRequest

const sentTo = (chat: number) =>
  calls.filter(({ method, body }) => method === 'sendMessage' && Number(body.chat_id) === chat)

const addClient = (data: Partial<Client> = {}) =>
  payload.create({
    collection: 'clients',
    data: { name: 'Кав’ярня', status: 'active', telegramChatId: String(GROUP), ...data },
  })

const readClient = (id: number) => payload.findByID({ collection: 'clients', id })
const tasks = async () => (await payload.find({ collection: 'tasks', sort: 'id' })).docs

const runMorning = async () =>
  (
    await summaryCron.handler({
      payload,
      headers: new Headers({ authorization: 'Bearer cron' }),
    } as PayloadRequest)
  ).json()

/** Team members need a photo, so they are added past the upload. */
const addMember = async (name: string) => {
  const { rows } = await payload.db.drizzle.execute(sql`
    WITH photo AS (INSERT INTO "media" ("filename") VALUES (${`${crypto.randomUUID()}.png`}) RETURNING "id")
    INSERT INTO "team" ("name", "position", "photo_id") SELECT ${name}, 'SMM', "id" FROM photo
    RETURNING "id"`)
  return Number(rows[0].id)
}

describe.skipIf(!process.env.TEST_DATABASE_URL)('CRM', () => {
  beforeAll(async () => {
    vi.stubEnv('TELEGRAM_BOT_TOKEN', 'token')
    vi.stubEnv('TELEGRAM_TEAM_CHAT_ID', String(TEAM))
    vi.stubEnv('CRON_SECRET', 'cron')
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      const call = { method: url.split('/').pop()!, body: JSON.parse(String(init.body)) }
      calls.push(call)
      const { method, body } = call
      if (broken.includes(Number(body.chat_id))) {
        const error = { ok: false, description: 'bot was kicked' }
        return new Response(JSON.stringify(error), { status: 403 })
      }
      const result =
        method === 'getChatMember'
          ? { status: body.user_id === COLLEAGUE.id ? 'member' : 'left' }
          : { message_id: ++messageId, chat: { id: Number(body.chat_id) } }
      return new Response(JSON.stringify({ ok: true, result }))
    })
    payload = await getPayload({ config })
  })

  beforeEach(async () => {
    const where = { id: { exists: true } }
    for (const collection of [
      'reminders',
      'payments',
      'tasks',
      'shoots',
      'messages',
      'clients',
      'inquiries',
      'expenses',
      'team',
    ] as const) {
      await payload.delete({ collection, where })
    }
    calls = []
    broken = []
    vi.useRealTimers()
  })

  afterAll(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('turns a chat message into a task', async () => {
    const client = await addClient()
    await write(COLLEAGUE, {
      text: '/task@TestBot',
      reply_to_message: { text: 'Змініть ціну\nв меню на сайті' },
    })
    expect((await tasks())[0]).toMatchObject({
      title: 'Змініть ціну',
      notes: 'Змініть ціну\nв меню на сайті',
      status: 'todo',
      client: { id: client.id },
    })
    expect(sentTo(GROUP)[0].body.text).toBe('Записали: Змініть ціну')
    expect(sentTo(TEAM)[0].body.text).toContain('Кав’ярня')

    await write(COLLEAGUE, { text: '/task Купити штатив' }, TEAM)
    await write(CUSTOMER, { text: '/task Чуже' }, -5)
    await write(CUSTOMER, { text: '/task' })
    expect((await tasks()).map(({ title }) => title)).toEqual(['Змініть ціну', 'Купити штатив'])
  })

  it('asks a client to approve work, and accepts one answer', async () => {
    const client = await addClient()
    const { id } = await payload.create({
      collection: 'tasks',
      data: { title: 'Допис', client: client.id, notes: 'секрет', status: 'doing' },
    })
    expect((await askApproval.handler(as('editor', id))).status).toBe(400)
    await payload.update({ collection: 'tasks', id, data: { clientText: 'Текст допису' } })
    expect((await askApproval.handler(as('editor', id))).status).toBe(200)

    const request = sentTo(GROUP)[0]
    expect(request.body.text).toContain('Текст допису')
    expect(request.body.text).not.toContain('секрет')
    const task = await payload.findByID({ collection: 'tasks', id })
    expect(task.status).toBe('review')

    const press = (action: string, chatId: number) =>
      update({
        callback_query: {
          id: 'q',
          data: `task:${action}:${id}`,
          from: CUSTOMER,
          message: { message_id: Number(task.approvalMessageId), chat: { id: chatId } },
        },
      })
    await press('approve', -5)
    expect((await tasks())[0].status).toBe('review')
    await press('approve', GROUP)
    await press('changes', GROUP)
    expect((await tasks())[0].status).toBe('approved')
    expect(sentTo(TEAM)).toHaveLength(1)
    expect(sentTo(TEAM)[0].body.text).toContain('Погоджено: Іван')
  })

  it('sends one message to chosen clients, once', async () => {
    const first = await addClient()
    await addClient({ name: 'Не вибраний', telegramChatId: '-7002' })
    const third = await addClient({ name: 'Без групи', telegramChatId: null })
    const { id } = await payload.create({
      collection: 'messages',
      data: { title: 'Свята', text: 'Вітаємо!', clients: [first.id, third.id], status: 'draft' },
    })

    expect((await sendMessage.handler(as('editor', id))).status).toBe(401)
    const results = await Promise.all([
      sendMessage.handler(as('admin', id)),
      sendMessage.handler(as('admin', id)),
    ])
    expect(results.map(({ status }) => status).sort()).toEqual([200, 409])
    expect(sentTo(GROUP)).toHaveLength(1)
    expect(sentTo(-7002)).toHaveLength(0)
    const { report } = await payload.findByID({ collection: 'messages', id })
    expect(report).toBe('Кав’ярня: надіслано\nБез групи: не надіслано, групу не підключено')
  })

  it('sends to active clients when all are chosen', async () => {
    await addClient()
    await addClient({ name: 'Пауза', telegramChatId: '-7002', status: 'paused' })
    const { id } = await payload.create({
      collection: 'messages',
      data: { title: 'Усім', text: 'Вітаємо!', toAll: true, status: 'draft' },
    })
    await sendMessage.handler(as('admin', id))
    expect(sentTo(GROUP)).toHaveLength(1)
    expect(sentTo(-7002)).toHaveLength(0)
  })

  it('turns an inquiry into one client', async () => {
    const lead = (data: object) =>
      payload.create({
        collection: 'inquiries',
        data: { name: 'Марія', status: 'new', channel: 'instagram', ...data },
      })
    const first = await lead({ contact: '@maria', phone: '+380 50 111 22 33', message: 'Ціна?' })
    const again = await lead({ phone: '0501112233' })
    const convert = async (id: number) =>
      (await (await createClient.handler(as('admin', id))).json()).id as number

    expect((await createClient.handler(as('editor', first.id))).status).toBe(401)
    const id = await convert(first.id)
    expect(await convert(first.id)).toBe(id)
    expect(await convert(again.id)).toBe(id)
    expect(await readClient(id)).toMatchObject({ name: 'Марія', links: '@maria', notes: 'Ціна?' })
    expect((await payload.findByID({ collection: 'inquiries', id: first.id })).status).toBe('won')

    await lead({})
    expect(await sendPendingAlerts(payload)).toBe(0)
  })

  it('tells the team in the morning what to do', async () => {
    const run = runMorning
    expect(await run()).toEqual({ sent: false, reminded: 0 })

    const client = await addClient()
    const dueDate = new Date(Date.now() - 2 * 86400000).toISOString()
    const later = new Date(Date.now() + 5 * 86400000).toISOString()
    const add = (title: string, data: object) =>
      payload.create({
        collection: 'tasks',
        data: { title, client: client.id, status: 'todo', ...data },
      })
    await add('Зняти відео', { dueDate })
    await add('Потім', { dueDate: later })
    await add('Зроблено', { dueDate, status: 'done' })
    expect(await run()).toEqual({ sent: true, reminded: 0 })
    const { text } = sentTo(TEAM).at(-1)!.body
    expect(text).toContain('Зняти відео · Кав’ярня · прострочено')
    expect(text).not.toMatch(/Потім|Зроблено/)
  })

  it('adds a weekly content plan task once, on the chosen day', async () => {
    const manager = await addMember('Олена')
    vi.useFakeTimers({ toFake: ['Date'] })
    await addClient({ planDay: '5', manager })
    await addClient({ name: 'Пауза', telegramChatId: null, planDay: '5', status: 'paused' })

    for (const day of ['2027-01-07', '2027-01-08', '2027-01-08', '2027-01-09', '2027-01-15']) {
      vi.setSystemTime(new Date(`${day}T07:00:00Z`))
      await runMorning()
    }
    const plans = await tasks()
    expect(plans.map(({ title }) => title)).toEqual([
      'Контент-план на 11.01–17.01',
      'Контент-план на 18.01–24.01',
    ])
    expect(plans[0].assignee).toMatchObject({ id: manager })
  })

  it('repeats salaries and needs an employee for them', async () => {
    const employee = await addMember('Олена')
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2027-01-31T13:00:00Z'))
    const salary = {
      title: 'Зарплата',
      kind: 'salary',
      amount: 20000,
      dueDate: '2027-01-31',
      repeat: true,
      status: 'paid',
    } as const
    await expect(payload.create({ collection: 'expenses', data: salary })).rejects.toThrow()
    await payload.create({ collection: 'expenses', data: { ...salary, employee } })
    const props = { ...salary, title: 'Тканина для фону', kind: 'props', repeat: false } as const
    await payload.create({ collection: 'expenses', data: props })

    expect(await repeatMonthly(payload, 'expenses')).toBe(1)
    expect(await repeatMonthly(payload, 'expenses')).toBe(0)
    const { docs } = await payload.find({ collection: 'expenses', sort: 'dueDate', depth: 0 })
    expect(docs).toHaveLength(3)
    expect(docs[2]).toMatchObject({ kind: 'salary', employee, amount: 20000, status: 'unpaid' })
    expect(kyivDay(docs[2].dueDate)).toBe('2027-02-28')
    expect(calls).toHaveLength(0)
  })

  it('gives the photographer their share once the client has paid', async () => {
    const partner = await addMember('Ігор')
    const client = (await addClient()).id
    const add = (data: object) =>
      payload.create({
        collection: 'payments',
        data: {
          client,
          service: 'Додаткова зйомка',
          amount: 4999,
          dueDate: new Date().toISOString(),
          status: 'unpaid',
          partner,
          ...data,
        },
      })
    const payouts = async () =>
      (await payload.find({ collection: 'expenses', sort: 'id', depth: 0 })).docs
    const set = (id: number, data: object) => payload.update({ collection: 'payments', id, data })

    await expect(add({ shareType: 'percent' })).rejects.toThrow()
    await expect(add({ shareType: 'percent', shareValue: 101 })).rejects.toThrow()
    await expect(add({ shareType: 'fixed', shareValue: 5000 })).rejects.toThrow()

    const { id } = await add({ shareType: 'percent', shareValue: 50 })
    expect(await payouts()).toHaveLength(0)
    await set(id, { status: 'paid' })
    expect(await payouts()).toMatchObject([
      { kind: 'share', employee: partner, client, amount: 2499.5, status: 'unpaid' },
    ])

    // A mistake can be corrected until the money is handed over
    await set(id, { shareType: 'fixed', shareValue: 3000 })
    expect((await payouts()).map(({ amount }) => amount)).toEqual([3000])
    await set(id, { status: 'unpaid' })
    expect(await payouts()).toHaveLength(0)

    await set(id, { status: 'paid' })
    await payload.update({
      collection: 'expenses',
      id: (await payouts())[0].id,
      data: { status: 'paid' },
    })
    await set(id, { status: 'unpaid' })
    await set(id, { status: 'paid' })
    expect(await payouts()).toMatchObject([{ amount: 3000, status: 'paid' }])

    await add({ partner: null, status: 'paid' })
    expect(await payouts()).toHaveLength(1)

    // Next month's copy keeps the same split
    await add({ shareType: 'percent', shareValue: 40, repeat: true })
    await repeatMonthly(payload, 'payments')
    const { docs } = await payload.find({ collection: 'payments', sort: '-dueDate', depth: 0 })
    expect(docs[0]).toMatchObject({ partner, shareType: 'percent', shareValue: 40 })
  })

  it('keeps strangers out of tasks and messages, and editors out of money', async () => {
    const access = { overrideAccess: false } as const
    await expect(payload.find({ collection: 'tasks', ...access })).rejects.toThrow()
    const editor = { id: 1, role: 'editor', collection: 'users' } as never
    await expect(
      payload.find({ collection: 'messages', user: editor, ...access }),
    ).rejects.toThrow()
    expect(
      (await summaryCron.handler({ payload, headers: new Headers() } as PayloadRequest)).status,
    ).toBe(401)
  })
})
