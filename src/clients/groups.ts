import type { Payload } from 'payload'

import { isTeamChat, sendToTeam } from '@/telegram/team'

export type Chat = { id: number; type?: string; title?: string }

const findByChat = async (payload: Payload, chatId: number) =>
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

  const owner = await findByChat(payload, chat.id)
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
  const client = await findByChat(payload, from)
  if (!client) return

  await payload.update({
    collection: 'clients',
    id: client.id,
    data: { telegramChatId: String(to) },
  })
}

export const warnAboutRemoval = async (payload: Payload, chat: Chat) => {
  const client = await findByChat(payload, chat.id)
  if (!client) return

  await sendToTeam(payload, {
    text: `Бота видалили з групи клієнта «${client.name}». Нагадування туди не надходитимуть, доки його не додадуть знову.`,
  })
}
