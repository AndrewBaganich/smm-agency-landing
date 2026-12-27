import type { Payload, PayloadRequest } from 'payload'

import { getPayload } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import config from '@/payload.config'
import { inquiriesCron } from '@/inquiries/cron'
import { submitInquiry } from '@/inquiries/submit'
import { sendPendingAlerts } from '@/inquiries/telegram'
import { webhookSecret } from '@/telegram/api'
import { telegramEndpoints } from '@/telegram/endpoints'

type Call = { method: string; body: Record<string, any> }

const TEAM = -100500
const [webhook, setup] = telegramEndpoints

let payload: Payload
let calls: Call[] = []
let reply: (call: Call) => { status?: number; json: unknown }
let messageId = 0

const ok = (call: Call) => ({
  json: {
    ok: true,
    result:
      call.method === 'sendMessage'
        ? { message_id: ++messageId, chat: { id: Number(call.body.chat_id) } }
        : true,
  },
})

const request = (body: unknown, headers: Record<string, string> = {}, user: unknown = null) =>
  ({ payload, user, headers: new Headers(headers), json: async () => body }) as PayloadRequest

const submit = (body: object, ip = '1.1.1.1') =>
  submitInquiry.handler(request(body, { 'x-real-ip': ip }))

const press = (data: string, inquiry: { telegramMessageId?: string | null }, chat = TEAM) =>
  webhook.handler(
    request(
      {
        callback_query: {
          id: 'q',
          data,
          from: { first_name: 'Олена' },
          message: { message_id: Number(inquiry.telegramMessageId), chat: { id: chat } },
        },
      },
      { 'x-telegram-bot-api-secret-token': webhookSecret() },
    ),
  )

const cron = (token = 'cron') =>
  inquiriesCron.handler(request(null, { authorization: `Bearer ${token}` }))

const all = async () =>
  (await payload.find({ collection: 'inquiries', sort: 'createdAt', pagination: false })).docs

const sent = () => calls.filter(({ method }) => method === 'sendMessage')

const valid = { name: 'Іван <b>', phone: '+380 50 111 22 33', message: 'a & b', source: '/courses' }

describe.skipIf(!process.env.TEST_DATABASE_URL)('Inquiries', () => {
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
    await payload.delete({ collection: 'inquiries', where: { id: { exists: true } } })
    calls = []
    reply = ok
  })

  afterAll(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('saves an inquiry and sends it to the team group with buttons', async () => {
    expect((await submit(valid)).status).toBe(200)
    await vi.waitFor(async () => expect((await all())[0].telegramMessageId).toBeTruthy())

    const { body } = sent()[0]
    expect(sent()).toHaveLength(1)
    expect(body.chat_id).toBe(String(TEAM))
    expect(body.text).toContain('Іван &lt;b&gt;')
    expect(body.text).toContain('a &amp; b')
    expect(body.text).toContain('/courses')
    expect(body.reply_markup.inline_keyboard[0]).toHaveLength(2)
  })

  it('keeps an inquiry when Telegram fails and sends it on the next run', async () => {
    reply = () => ({ status: 400, json: { ok: false, description: 'chat not found' } })
    await submit(valid)
    await vi.waitFor(async () => expect((await all())[0].alertError).toContain('chat not found'))

    reply = ok
    calls = []
    expect(await (await cron()).json()).toEqual({ sent: 1, reminded: 0 })
    expect((await all())[0]).toMatchObject({
      alertError: null,
      telegramMessageId: expect.any(String),
    })
    expect(await (await cron()).json()).toEqual({ sent: 0, reminded: 0 })
  })

  it('retries at once when Telegram is overloaded', async () => {
    let failures = 1
    reply = (call) =>
      failures-- > 0 ? { status: 502, json: { ok: false, description: 'Bad Gateway' } } : ok(call)
    await submit(valid)
    await vi.waitFor(async () => expect((await all())[0].telegramMessageId).toBeTruthy(), 5000)
  })

  it('follows a group that Telegram has upgraded', async () => {
    reply = (call) =>
      call.body.chat_id === String(TEAM)
        ? { status: 400, json: { ok: false, parameters: { migrate_to_chat_id: -42 } } }
        : ok(call)
    await submit(valid)
    await vi.waitFor(async () => expect((await all())[0].telegramChatId).toBe('-42'))
  })

  it('does not send an inquiry twice when two runs overlap', async () => {
    await payload.create({
      collection: 'inquiries',
      data: { name: 'A', phone: '1234567', status: 'new', channel: 'site' },
    })
    await Promise.all([sendPendingAlerts(payload), sendPendingAlerts(payload)])
    expect(sent()).toHaveLength(1)
  })

  it('rejects bad input, keeps spam quiet and limits repeats', async () => {
    expect((await submit({ name: 'A', phone: 'abc' })).status).toBe(400)
    expect((await submit({ ...valid, extra: 'buy' })).status).toBe(200)
    expect((await all()).map(({ status }) => status)).toEqual(['spam'])

    for (let i = 0; i < 4; i++) expect((await submit(valid)).status).toBe(200)
    expect((await submit(valid)).status).toBe(429)
    expect((await submit(valid, '2.2.2.2')).status).toBe(200)
    await vi.waitFor(() => expect(sent()).toHaveLength(5))
  })

  it('updates the inquiry and the message when someone presses a button', async () => {
    await payload.create({
      collection: 'inquiries',
      data: { name: 'A', phone: '1234567', status: 'new', channel: 'site' },
    })
    await sendPendingAlerts(payload)
    const [inquiry] = await all()
    calls = []

    await press(`inquiry:take:${inquiry.id}`, inquiry, -999)
    expect((await all())[0].status).toBe('new')

    await press(`inquiry:take:${inquiry.id}`, inquiry)
    expect((await all())[0]).toMatchObject({ status: 'in-progress', owner: 'Олена' })
    await vi.waitFor(() => {
      const edit = calls.find(({ method }) => method === 'editMessageText')
      expect(edit?.body.text).toContain('В роботі · Олена')
      expect(edit?.body.reply_markup.inline_keyboard[0]).toHaveLength(1)
    })

    await press(`inquiry:close:${inquiry.id}`, inquiry)
    expect((await all())[0].status).toBe('closed')
  })

  it('reminds once about an inquiry nobody took for a day', async () => {
    await payload.create({
      collection: 'inquiries',
      data: { name: 'A', phone: '1234567', status: 'new', channel: 'site' },
    })
    await sendPendingAlerts(payload)
    expect(await (await cron()).json()).toEqual({ sent: 0, reminded: 0 })

    const [{ id }] = await all()
    const createdAt = new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString()
    await payload.update({ collection: 'inquiries', id, data: { createdAt } })
    expect(await (await cron()).json()).toEqual({ sent: 0, reminded: 1 })
    expect(await (await cron()).json()).toEqual({ sent: 0, reminded: 0 })
  })

  it('lists open inquiries in the team group only', async () => {
    await payload.create({
      collection: 'inquiries',
      data: { name: 'Марія', phone: '1234567', status: 'new', channel: 'site' },
    })
    const ask = (chat: number) =>
      webhook.handler(
        request(
          { message: { chat: { id: chat }, text: '/requests' } },
          { 'x-telegram-bot-api-secret-token': webhookSecret() },
        ),
      )

    await ask(-999)
    expect(sent()).toHaveLength(0)
    await ask(TEAM)
    expect(sent()[0].body.text).toContain('Марія · 1234567 · Нова')
  })

  it('refuses strangers', async () => {
    expect((await cron('wrong')).status).toBe(401)
    expect((await webhook.handler(request({}))).status).toBe(401)
    expect((await setup.handler(request(null, {}, { role: 'editor' }))).status).toBe(401)
    await expect(payload.find({ collection: 'inquiries', overrideAccess: false })).rejects.toThrow()
  })

  it('lets only admins change roles', async () => {
    await payload.delete({ collection: 'users', where: { id: { exists: true } } })
    const user = (email: string) =>
      payload.create({ collection: 'users', data: { email, password: 'secret-1', role: 'editor' } })
    const first = await user('first@example.com')
    const editor = await user('editor@example.com')
    expect([first.role, editor.role]).toEqual(['admin', 'editor'])

    const promoted = await payload.update({
      collection: 'users',
      id: editor.id,
      data: { role: 'admin' },
      user: { ...editor, collection: 'users' },
      overrideAccess: false,
    })
    expect(promoted.role).toBe('editor')
  })
})
