import type { Payload, PayloadRequest } from 'payload'

import { getPayload } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Client, Payment } from '@/payload-types'

import config from '@/payload.config'
import { createGroupLink, unlinkGroup } from '@/clients/endpoints'
import { paymentsPreviewCron, paymentsSendCron } from '@/payments/cron'
import { kyivDay, nextMonth } from '@/payments/dates'
import { sendTest } from '@/payments/test'
import { previewReminders, sendReminders } from '@/payments/reminders'
import { webhookSecret } from '@/telegram/api'
import { telegramEndpoints } from '@/telegram/endpoints'

type Call = { method: string; body: Record<string, any> }

const TEAM = -100500
const GROUP = -777
const [webhook] = telegramEndpoints

let payload: Payload
let calls: Call[] = []
let reply: (call: Call) => { status?: number; json: unknown }
let messageId = 0

const ok = ({ method, body }: Call) => ({
  json: {
    ok: true,
    result:
      method === 'sendMessage'
        ? { message_id: ++messageId, chat: { id: Number(body.chat_id) } }
        : { username: 'TestBot' },
  },
})

const update = (body: object) =>
  webhook.handler({
    payload,
    headers: new Headers({ 'x-telegram-bot-api-secret-token': webhookSecret() }),
    json: async () => body,
  } as unknown as PayloadRequest)

const say = (text: string, chat: object) => update({ message: { chat, text } })

const asUser = (role: string, id: number) =>
  ({ payload, user: { role }, routeParams: { id: String(id) } }) as unknown as PayloadRequest

const press = (data: string, call: number, chat = TEAM) =>
  update({
    callback_query: {
      id: 'q',
      data,
      from: { first_name: 'Олена' },
      message: { message_id: call, chat: { id: chat } },
    },
  })

const sentTo = (chat: number) =>
  calls.filter(({ method, body }) => method === 'sendMessage' && Number(body.chat_id) === chat)

const addClient = (data: Partial<Client> = {}) =>
  payload.create({
    collection: 'clients',
    data: {
      name: 'Кав’ярня <1>',
      status: 'active',
      telegramChatId: String(GROUP),
      telegramChatTitle: 'Кав’ярня + SMM',
      showAmount: false,
      ...data,
    },
  })

const addPayment = (client: Client, dueDate: string, data: Partial<Payment> = {}) =>
  payload.create({
    collection: 'payments',
    data: { client: client.id, service: 'SMM', amount: 12000, dueDate, status: 'unpaid', ...data },
  })

const today = (iso: string) => vi.setSystemTime(new Date(iso))
const reminders = async () =>
  (await payload.find({ collection: 'reminders', sort: 'id', pagination: false })).docs

describe('Payment dates', () => {
  it('uses Kyiv days and keeps the day of month', () => {
    expect(kyivDay('2027-01-09T22:30:00Z')).toBe('2027-01-10')
    expect(nextMonth('2027-01-31', 31)).toBe('2027-02-28')
    expect(nextMonth('2027-02-28', 31)).toBe('2027-03-31')
    expect(nextMonth('2027-12-15', 15)).toBe('2028-01-15')
  })
})

describe.skipIf(!process.env.TEST_DATABASE_URL)('Payments', () => {
  beforeAll(async () => {
    vi.stubEnv('TELEGRAM_BOT_TOKEN', 'token')
    vi.stubEnv('TELEGRAM_TEAM_CHAT_ID', String(TEAM))
    vi.stubEnv('CRON_SECRET', 'cron')
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      const call = { method: url.split('/').pop()!, body: JSON.parse(String(init.body)) }
      calls.push(call)
      const { status = 200, json } = reply(call)
      return new Response(JSON.stringify(json), { status })
    })
    payload = await getPayload({ config })
  })

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    today('2027-01-09T13:00:00Z')
    const where = { id: { exists: true } }
    await payload.delete({ collection: 'reminders', where })
    await payload.delete({ collection: 'payments', where })
    await payload.delete({ collection: 'shoots', where })
    await payload.delete({ collection: 'clients', where })
    calls = []
    reply = ok
  })

  afterAll(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('shows the team a reminder the day before, then sends it to that client only, once', async () => {
    const client = await addClient()
    const other = await addClient({ name: 'Інший', telegramChatId: '-888' })
    await addPayment(client, '2027-01-10')
    await addPayment(other, '2027-01-20')

    expect(await Promise.all([previewReminders(payload), previewReminders(payload)])).toContain(1)
    expect(sentTo(TEAM)).toHaveLength(1)
    expect(sentTo(TEAM)[0].body.text).toContain('Кав’ярня &lt;1&gt;')
    expect(await sendReminders(payload)).toBe(0)
    expect(sentTo(GROUP)).toHaveLength(0)

    today('2027-01-10T07:00:00Z')
    await Promise.all([sendReminders(payload), sendReminders(payload)])
    await sendReminders(payload)
    expect(sentTo(GROUP)).toHaveLength(1)
    expect(sentTo(GROUP)[0].body.text).toBe(
      'Добрий день! Нагадуємо, що сьогодні день оплати: SMM. Якщо ви вже оплатили, просто проігноруйте це повідомлення. Дякуємо за співпрацю!',
    )
    expect(sentTo(GROUP)[0].body.reply_markup).toBeUndefined()
    expect(sentTo(-888)).toHaveLength(0)
    expect((await reminders()).map(({ status }) => status)).toEqual(['sent'])
  })

  it('reminds 3 days before, on the day and 3 days after', async () => {
    await addPayment(await addClient({ showAmount: true }), '2027-01-13')

    for (let day = 9; day < 20; day++) {
      today(`2027-01-${String(day).padStart(2, '0')}T07:00:00Z`)
      await sendReminders(payload)
      today(`2027-01-${String(day).padStart(2, '0')}T13:00:00Z`)
      await previewReminders(payload)
    }
    expect((await reminders()).map(({ sendOn }) => sendOn)).toEqual([
      '2027-01-10',
      '2027-01-13',
      '2027-01-16',
    ])
    expect(sentTo(GROUP)).toHaveLength(3)
    expect(sentTo(GROUP)[0].body.text).toMatch(
      /оплату: SMM\. Сума до сплати: 12\s000 грн\. Оплатити до: 13\.01\.2027\./,
    )
  })

  it('stops after "Paid" and after "Skip"', async () => {
    const client = await addClient()
    const paid = await addPayment(client, '2027-01-10')
    const skipped = await addPayment(client, '2027-01-10', { service: 'Реклама' })
    await previewReminders(payload)
    const [first, second] = await reminders()

    await press(`reminder:paid:${first.id}`, Number(first.previewMessageId), GROUP)
    expect((await reminders())[0].status).toBe('planned')

    await press(`reminder:paid:${first.id}`, Number(first.previewMessageId))
    await press(`reminder:skip:${second.id}`, Number(second.previewMessageId))

    const status = async (id: number) =>
      (await payload.findByID({ collection: 'payments', id })).status
    expect(await status(paid.id)).toBe('paid')
    expect(await status(skipped.id)).toBe('unpaid')
    const edits = calls.filter(({ method }) => method === 'editMessageText')
    expect(edits[0].body.text).toContain('Оплачено, нагадування не буде · Олена')
    expect(edits[1].body.text).toContain('Пропущено · Олена')

    today('2027-01-10T07:00:00Z')
    expect(await sendReminders(payload)).toBe(0)
    expect(sentTo(GROUP)).toHaveLength(0)
  })

  it('sends nothing if the payment, date, client or group changed after the preview', async () => {
    const client = await addClient()
    const paid = await addPayment(client, '2027-01-10')
    const moved = await addPayment(client, '2027-01-10')
    const paused = await addClient({ name: 'Пауза', telegramChatId: '-888' })
    const unlinked = await addClient({ name: 'Без групи', telegramChatId: '-999' })
    await addPayment(paused, '2027-01-10')
    await addPayment(unlinked, '2027-01-10')
    expect(await previewReminders(payload)).toBe(4)

    await payload.update({ collection: 'payments', id: paid.id, data: { status: 'paid' } })
    await payload.update({ collection: 'payments', id: moved.id, data: { dueDate: '2027-01-25' } })
    await payload.update({ collection: 'clients', id: paused.id, data: { status: 'paused' } })
    await unlinkGroup.handler(asUser('admin', unlinked.id))

    today('2027-01-10T07:00:00Z')
    expect(await sendReminders(payload)).toBe(0)
    for (const chat of [GROUP, -888, -999]) expect(sentTo(chat)).toHaveLength(0)
  })

  it('sends nothing that the team could not see', async () => {
    await addPayment(await addClient(), '2027-01-10')
    reply = () => ({ status: 400, json: { ok: false, description: 'chat not found' } })
    expect(await previewReminders(payload)).toBe(0)

    reply = ok
    today('2027-01-10T07:00:00Z')
    expect(await sendReminders(payload)).toBe(0)
  })

  it('tells the team when a client group rejects a reminder', async () => {
    await addPayment(await addClient(), '2027-01-10')
    await previewReminders(payload)
    calls = []
    reply = (call) =>
      Number(call.body.chat_id) === GROUP
        ? { status: 403, json: { ok: false, description: 'bot was kicked' } }
        : ok(call)

    today('2027-01-10T07:00:00Z')
    expect(await sendReminders(payload)).toBe(0)
    expect(sentTo(TEAM)[0].body.text).toContain('bot was kicked')
    expect((await reminders())[0]).toMatchObject({ status: 'failed' })
  })

  it('repeats monthly payments once and stops for paused clients', async () => {
    const client = await addClient()
    const paused = await addClient({ name: 'Пауза', telegramChatId: null, status: 'paused' })
    await addPayment(client, '2027-01-31', { repeat: true, status: 'paid' })
    await addPayment(paused, '2027-01-31', { repeat: true })

    const run = (iso: string) => {
      today(iso)
      return paymentsPreviewCron.handler({
        payload,
        headers: new Headers({ authorization: 'Bearer cron' }),
      } as PayloadRequest)
    }
    const dates = async () =>
      (
        await payload.find({
          collection: 'payments',
          where: { client: { equals: client.id } },
          sort: 'dueDate',
        })
      ).docs.map(({ dueDate, status }) => [kyivDay(dueDate), status])

    await run('2027-01-30T13:00:00Z')
    expect(await dates()).toHaveLength(1)
    await run('2027-01-31T13:00:00Z')
    await run('2027-01-31T13:00:00Z')
    await run('2027-02-28T13:00:00Z')
    expect(await dates()).toEqual([
      ['2027-01-31', 'paid'],
      ['2027-02-28', 'unpaid'],
      ['2027-03-31', 'unpaid'],
    ])
    const { totalDocs } = await payload.count({
      collection: 'payments',
      where: { client: { equals: paused.id } },
    })
    expect(totalDocs).toBe(1)
  })

  it('links a group through a one-time link', async () => {
    const client = await addClient({ telegramChatId: null, telegramChatTitle: null })
    const taken = await addClient({ name: 'Інший', telegramChatId: '-888' })
    const read = () => payload.findByID({ collection: 'clients', id: client.id })
    const newCode = async () => {
      const res = await createGroupLink.handler(asUser('admin', client.id))
      return (await res.json()).url.split('startgroup=')[1] as string
    }
    const group = (id: number) => ({ id, type: 'supergroup', title: 'Нова група' })

    expect((await createGroupLink.handler(asUser('editor', client.id))).status).toBe(401)
    expect((await unlinkGroup.handler(asUser('editor', taken.id))).status).toBe(401)

    const code = await newCode()
    await say(`/start ${code}`, { id: 5, type: 'private' })
    await say(`/start@TestBot ${code}`, group(TEAM))
    await say(`/start@TestBot ${code}`, group(-888))
    expect((await read()).telegramChatId).toBeNull()

    await say(`/start@TestBot ${code}`, group(GROUP))
    expect(await read()).toMatchObject({
      telegramChatId: String(GROUP),
      telegramChatTitle: 'Нова група',
    })
    expect(sentTo(TEAM).at(-1)?.body.text).toContain('підключено до клієнта «Кав’ярня <1>»')
    expect(sentTo(GROUP)).toHaveLength(0)

    await say(`/start@TestBot ${code}`, group(-1))
    expect((await read()).telegramChatId).toBe(String(GROUP))

    const late = await newCode()
    today('2027-01-17T13:00:00Z')
    await say(`/start@TestBot ${late}`, group(-1))
    expect((await read()).telegramChatId).toBe(String(GROUP))
  })

  it('follows an upgraded group and reports a removed bot', async () => {
    const client = await addClient()
    await update({ message: { chat: { id: GROUP }, migrate_to_chat_id: -42 } })
    expect((await payload.findByID({ collection: 'clients', id: client.id })).telegramChatId).toBe(
      '-42',
    )

    await update({ my_chat_member: { chat: { id: -42 }, new_chat_member: { status: 'kicked' } } })
    expect(sentTo(TEAM)[0].body.text).toContain('Бота видалили')
  })

  it('answers /payments in the team group only', async () => {
    const client = await addClient()
    await addPayment(client, '2027-01-05')
    await addPayment(client, '2027-01-12', { service: 'Реклама' })
    await addPayment(client, '2027-02-20', { service: 'Пізніше' })
    await addPayment(client, '2027-01-12', { service: 'Сплачено', status: 'paid' })

    await say('/payments@TestBot', { id: GROUP, type: 'group' })
    expect(calls).toHaveLength(0)

    await say('/payments@TestBot', { id: TEAM, type: 'group' })
    const { text } = sentTo(TEAM)[0].body
    expect(text).toContain('SMM, до 05.01.2027 · прострочено')
    expect(text).toContain('Реклама, до 12.01.2027')
    expect(text).not.toMatch(/Пізніше|Сплачено|12\s?000/)
  })

  it('sends a test to the team group, never to the client', async () => {
    const payment = await addPayment(await addClient({ showAmount: true }), '2027-01-12')

    expect((await sendTest.handler(asUser('editor', payment.id))).status).toBe(401)
    expect(calls).toHaveLength(0)
    expect((await sendTest.handler(asUser('admin', payment.id))).status).toBe(200)
    expect(sentTo(TEAM)[0].body.text).toMatch(/Сума до сплати: 12\s000 грн/)
    expect(sentTo(GROUP)).toHaveLength(0)
    expect(await reminders()).toHaveLength(0)
  })

  it('protects payments and keeps a client with payments', async () => {
    const client = await addClient()
    await addPayment(client, '2027-01-10')
    const editor = { id: 1, role: 'editor', collection: 'users' } as never
    const asEditor = { user: editor, overrideAccess: false }

    await expect(payload.find({ collection: 'payments', ...asEditor })).rejects.toThrow()
    await expect(payload.find({ collection: 'reminders', ...asEditor })).rejects.toThrow()
    await expect(
      payload.update({ collection: 'clients', id: client.id, data: { name: 'X' }, ...asEditor }),
    ).rejects.toThrow()
    await expect(payload.delete({ collection: 'clients', id: client.id })).rejects.toThrow(
      'є платежі',
    )

    const stranger = { payload, headers: new Headers() } as PayloadRequest
    expect((await paymentsPreviewCron.handler(stranger)).status).toBe(401)
    expect((await paymentsSendCron.handler(stranger)).status).toBe(401)
  })
})
