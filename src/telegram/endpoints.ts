import type { Endpoint, Payload } from 'payload'

import { isAdmin } from '@/access/admin'
import {
  type Chat,
  findClientByChat,
  linkGroup,
  moveGroup,
  warnAboutRemoval,
} from '@/clients/groups'
import { pressReminderButton } from '@/payments/reminders'
import { getServerSideURL } from '@/utilities/getURL'
import { pressApprovalButton } from '@/tasks/approval'
import { addTask } from '@/tasks/create'
import { linkMember } from '@/team/link'
import { pressDoneButton, sendOwnTasks } from '@/team/reminders'
import { callTelegram, isTelegramRequest, webhookSecret } from './api'
import { PRIVATE_COMMANDS, answerCommand, TEAM_COMMANDS, GROUP_COMMANDS } from './commands'
import { isTeamChat } from './team'

type Person = { first_name: string; last_name?: string }
type Update = {
  message?: {
    chat: Chat
    from?: Person
    text?: string
    reply_to_message?: { text?: string; caption?: string }
    migrate_to_chat_id?: number
  }
  my_chat_member?: { chat: Chat; new_chat_member: { status: string } }
  callback_query?: {
    id: string
    data?: string
    from: Person
    message?: { message_id: number; chat: Chat }
  }
}

const fullName = (person?: Person) =>
  [person?.first_name, person?.last_name].filter(Boolean).join(' ')

/** Buttons under an inquiry, a reminder preview or work to approve. Returns the note shown to whoever pressed one. */
const pressButton = async (payload: Payload, query: NonNullable<Update['callback_query']>) => {
  const person = fullName(query.from)

  const reminder = query.data?.match(/^reminder:(paid|skip):(\d+)$/)
  if (reminder && query.message) {
    const action = reminder[1] as 'paid' | 'skip'
    return pressReminderButton(payload, action, Number(reminder[2]), person, query.message)
  }

  const done = query.data?.match(/^task:done:(\d+)$/)
  if (done && query.message) return pressDoneButton(payload, Number(done[1]), query.message)

  const task = query.data?.match(/^task:(approve|changes):(\d+)$/)
  if (task && query.message) {
    const action = task[1] as 'approve' | 'changes'
    return pressApprovalButton(payload, action, Number(task[2]), person, query.message)
  }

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

  if (inquiry.status === 'closed' || inquiry.status === 'won') return 'Заявку вже закрито'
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

const readMessage = async (payload: Payload, message: NonNullable<Update['message']>) => {
  const { chat, text = '', migrate_to_chat_id: newId } = message
  if (newId) return moveGroup(payload, chat.id, newId)

  const code = text.match(/^\/start(?:@\w+)? ([\w-]+)$/)?.[1]
  if (code) {
    return chat.type === 'private'
      ? linkMember(payload, code, chat.id)
      : linkGroup(payload, code, chat)
  }
  if (chat.type === 'private' && text === '/my') return sendOwnTasks(payload, chat.id)

  const task = text.match(/^\/task(?:@\w+)?(?:\s+([\s\S]*))?$/)
  if (task) {
    const { text: original, caption } = message.reply_to_message || {}
    const details = task[1] || original || caption || ''
    const answer = await addTask(payload, details, chat, fullName(message.from))
    if (answer) await callTelegram('sendMessage', { chat_id: chat.id, text: answer })
    return
  }

  const answer = /^\/chatid(@\w+)?$/.test(text)
    ? `ID цього чату: ${chat.id}`
    : // Inquiries and payments must never show up in a client's group
      isTeamChat(chat.id) && (await answerCommand(payload, text))
  if (answer) await callTelegram('sendMessage', { chat_id: chat.id, text: answer })
}

/** POST /api/telegram/webhook: updates from Telegram. */
const webhook: Endpoint = {
  path: '/telegram/webhook',
  method: 'post',
  handler: async (req) => {
    if (!isTelegramRequest(req.headers.get('x-telegram-bot-api-secret-token'))) {
      return Response.json({ error: 'unauthorized' }, { status: 401 })
    }

    const {
      message,
      my_chat_member: membership,
      callback_query: query,
    } = (await req.json?.()) as Update

    try {
      if (query) {
        const text = await pressButton(req.payload, query)
        await callTelegram('answerCallbackQuery', { callback_query_id: query.id, text })
      } else if (message) {
        await readMessage(req.payload, message)
      } else if (membership && /^(left|kicked)$/.test(membership.new_chat_member.status)) {
        await warnAboutRemoval(req.payload, membership.chat)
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
        allowed_updates: ['message', 'callback_query', 'my_chat_member'],
      })

      const chatId = process.env.TELEGRAM_TEAM_CHAT_ID
      const group = chatId
        ? await callTelegram<{ title?: string }>('getChat', { chat_id: chatId }).then(
            ({ title }) => title,
            (err: Error) => err.message,
          )
        : `TELEGRAM_TEAM_CHAT_ID is not set: send /chatid@${bot.username} in the group to get it`

      await callTelegram('setMyCommands', {
        commands: GROUP_COMMANDS,
        scope: { type: 'all_group_chats' },
      }).catch((err) => req.payload.logger.warn({ err, msg: 'No command menu was set' }))
      await callTelegram('setMyCommands', {
        commands: PRIVATE_COMMANDS,
        scope: { type: 'all_private_chats' },
      }).catch((err) => req.payload.logger.warn({ err, msg: 'No command menu was set' }))
      if (chatId) {
        await callTelegram('setMyCommands', {
          commands: TEAM_COMMANDS,
          scope: { type: 'chat', chat_id: chatId },
        }).catch((err) => req.payload.logger.warn({ err, msg: 'No command menu was set' }))
      }

      return Response.json({ bot: `@${bot.username}`, webhook: url, group })
    } catch (err) {
      return Response.json({ error: (err as Error).message }, { status: 502 })
    }
  },
}

export const telegramEndpoints = [webhook, setup]
