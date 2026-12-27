import type { Endpoint, Payload } from 'payload'

import { isAdmin } from '@/access/admin'
import { getServerSideURL } from '@/utilities/getURL'
import { callTelegram, isTelegramRequest, webhookSecret } from './api'

type Chat = { id: number }
type Update = {
  message?: { chat: Chat; text?: string }
  callback_query?: {
    id: string
    data?: string
    from: { first_name: string; last_name?: string }
    message?: { message_id: number; chat: Chat }
  }
}

/** "Take" and "Close" buttons under an inquiry. Returns the note shown to whoever pressed one. */
const pressButton = async (payload: Payload, query: NonNullable<Update['callback_query']>) => {
  const [, action, id] = query.data?.match(/^inquiry:(take|close):(\d+)$/) || []
  if (!id || !query.message) return 'Невідома дія'

  // The message has to be the one we sent, so a button cannot act on an inquiry from another chat
  const { docs } = await payload.find({
    collection: 'inquiries',
    where: {
      id: { equals: Number(id) },
      telegramChatId: { equals: String(query.message.chat.id) },
      telegramMessageId: { equals: String(query.message.message_id) },
    },
    limit: 1,
  })
  const inquiry = docs[0]
  if (!inquiry) return 'Заявку не знайдено'

  const person = [query.from.first_name, query.from.last_name].filter(Boolean).join(' ')

  if (inquiry.status === 'closed') return 'Заявку вже закрито'
  if (action === 'take' && inquiry.status !== 'new') {
    return `Заявка вже в роботі: ${inquiry.owner || 'без відповідального'}`
  }

  await payload.update({
    collection: 'inquiries',
    id: inquiry.id,
    data:
      action === 'take'
        ? { status: 'in-progress', owner: person }
        : { status: 'closed', owner: inquiry.owner || person },
  })

  return action === 'take' ? 'Заявка ваша' : 'Заявку закрито'
}

/** POST /api/telegram/webhook: updates from Telegram. */
const webhook: Endpoint = {
  path: '/telegram/webhook',
  method: 'post',
  handler: async (req) => {
    if (!isTelegramRequest(req.headers.get('x-telegram-bot-api-secret-token'))) {
      return Response.json({ error: 'unauthorized' }, { status: 401 })
    }

    const { message, callback_query: query } = (await req.json?.()) as Update

    try {
      if (query) {
        const text = await pressButton(req.payload, query)
        await callTelegram('answerCallbackQuery', { callback_query_id: query.id, text })
      } else if (message && /^\/chatid(@\w+)?$/.test(message.text || '')) {
        await callTelegram('sendMessage', {
          chat_id: message.chat.id,
          text: `ID цього чату: ${message.chat.id}`,
        })
      }
    } catch (err) {
      // An error status would make Telegram send the same update again and again
      req.payload.logger.error({ err, msg: 'Telegram update failed' })
    }

    return Response.json({ ok: true })
  },
}

/** GET /api/telegram/setup: an admin opens it once to connect the bot to this site. */
const setup: Endpoint = {
  path: '/telegram/setup',
  method: 'get',
  handler: async (req) => {
    if (!isAdmin(req.user)) return Response.json({ error: 'unauthorized' }, { status: 401 })

    try {
      const url = `${getServerSideURL()}/api/telegram/webhook`
      const bot = await callTelegram<{ username: string }>('getMe')

      await callTelegram('setWebhook', {
        url,
        secret_token: webhookSecret(),
        allowed_updates: ['message', 'callback_query'],
      })

      const chatId = process.env.TELEGRAM_TEAM_CHAT_ID
      const group = chatId
        ? await callTelegram<{ title?: string }>('getChat', { chat_id: chatId }).then(
            ({ title }) => title,
            (err: Error) => err.message,
          )
        : `TELEGRAM_TEAM_CHAT_ID is not set: send /chatid@${bot.username} in the group to get it`

      return Response.json({ bot: `@${bot.username}`, webhook: url, group })
    } catch (err) {
      return Response.json({ error: (err as Error).message }, { status: 502 })
    }
  },
}

export const telegramEndpoints = [webhook, setup]
