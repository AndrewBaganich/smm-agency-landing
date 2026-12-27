import type { Payload } from 'payload'

import type { Client } from '@/payload-types'

import { saveMessage } from '@/chat/store'
import { callTelegram, TelegramError } from '@/telegram/api'
import { isTeamChat, type SentMessage, sendToTeam } from '@/telegram/team'

export type Chat = { id: number; type?: string; title?: string }

export const findClientByChat = async (payload: Payload, chatId: number) =>
  (
    await payload.find({
      collection: 'clients',
      where: { telegramChatId: { equals: String(chatId) } },
      depth: 0,
      limit: 1,
    })
  ).docs[0]

/** The bot was added through a client's one-time link: remember the group on that client. */
export const linkGroup = async (payload: Payload, code: string, chat: Chat) => {
  if (chat.type !== 'group' && chat.type !== 'supergroup') return

  const { docs } = await payload.find({
    collection: 'clients',
    where: { linkCode: { equals: code } },
    depth: 0,
    limit: 1,
  })
  const client = docs[0]
  if (!client) return

  const title = chat.title || String(chat.id)
  const refuse = (reason: string) =>
    sendToTeam(payload, {
      text: `Групу «${title}» не підключено до клієнта «${client.name}»: ${reason}`,
    })

  if (!client.linkExpiresAt || new Date(client.linkExpiresAt) < new Date()) {
    return refuse('термін дії посилання минув. Створіть нове в адмінці.')
  }
  if (isTeamChat(chat.id)) return refuse('це група команди, а не клієнта.')

  const owner = await findClientByChat(payload, chat.id)
  if (owner && owner.id !== client.id) {
    return refuse(`вона вже належить клієнту «${owner.name}».`)
  }

  await payload.update({
    collection: 'clients',
    id: client.id,
    data: {
      telegramChatId: String(chat.id),
      telegramChatTitle: title,
      linkCode: null,
      linkExpiresAt: null,
    },
  })
  await sendToTeam(payload, {
    text: `Групу «${title}» підключено до клієнта «${client.name}». Якщо це не та група, від’єднайте її в адмінці.`,
  })
}

/** Telegram gives a group a new ID when it becomes a supergroup. */
export const moveGroup = async (payload: Payload, from: number, to: number) => {
  const client = await findClientByChat(payload, from)
  if (!client) return

  await payload.update({
    collection: 'clients',
    id: client.id,
    data: { telegramChatId: String(to) },
  })
}

export const warnAboutRemoval = async (payload: Payload, chat: Chat) => {
  const client = await findClientByChat(payload, chat.id)
  if (!client) return

  await sendToTeam(payload, {
    text: `Бота видалили з групи клієнта «${client.name}». Нагадування туди не надходитимуть, доки його не додадуть знову.`,
  })
}

/** The client already has the message, so a failure here must not look like a failed sending. */
const remember = (payload: Payload, client: Client, sent: SentMessage, text: string) =>
  saveMessage(payload, {
    client: client.id,
    chatId: sent.chat.id,
    messageId: sent.message_id,
    author: 'Бот',
    side: 'bot',
    text,
    sentAt: new Date(),
  }).catch((err) => payload.logger.error({ err, msg: 'A sent message was not saved' }))

/** Sends to the client's group, following it if Telegram has changed its ID. */
export const sendToClient = async (
  payload: Payload,
  client: Client,
  body: { text: string; [option: string]: unknown },
) => {
  try {
    const sent = await callTelegram<SentMessage>('sendMessage', {
      chat_id: client.telegramChatId,
      ...body,
    })
    await remember(payload, client, sent, body.text)
    return sent
  } catch (err) {
    if (!(err instanceof TelegramError) || !err.migratedTo) throw err

    await payload.update({
      collection: 'clients',
      id: client.id,
      data: { telegramChatId: String(err.migratedTo) },
    })
    const sent = await callTelegram<SentMessage>('sendMessage', {
      chat_id: err.migratedTo,
      ...body,
    })
    await remember(payload, client, sent, body.text)
    return sent
  }
}
