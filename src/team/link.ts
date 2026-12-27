import type { Endpoint, Payload } from 'payload'

import { randomBytes } from 'crypto'

import { isAdmin } from '../access/admin'
import { callTelegram } from '../telegram/api'
import { sendToTeam } from '../telegram/team'

const LINK_DAYS = 7

const error = (message: string, status: number) => Response.json({ error: message }, { status })

/** POST /api/team/:id/telegram-link: a one-time link that connects a colleague's Telegram. */
export const createTeamLink: Endpoint = {
  path: '/:id/telegram-link',
  method: 'post',
  handler: async ({ payload, routeParams, user }) => {
    if (!isAdmin(user)) return error('Потрібні права адміністратора', 401)

    const id = Number(routeParams?.id)
    const member = Number.isInteger(id)
      ? await payload.findByID({ collection: 'team', id, depth: 0, disableErrors: true })
      : null
    if (!member) return error('Працівника не знайдено', 404)

    let username: string
    try {
      username = (await callTelegram<{ username: string }>('getMe')).username
    } catch (err) {
      return error((err as Error).message, 502)
    }

    const linkCode = randomBytes(24).toString('base64url')
    await payload.update({
      collection: 'team',
      id,
      context: { disableRevalidate: true },
      data: {
        linkCode,
        linkExpiresAt: new Date(Date.now() + LINK_DAYS * 24 * 60 * 60 * 1000).toISOString(),
      },
    })
    return Response.json({ url: `https://t.me/${username}?start=${linkCode}` })
  },
}

/** Someone opened a colleague's link and pressed Start in a private chat with the bot. */
export const linkMember = async (payload: Payload, code: string, chatId: number) => {
  const { docs } = await payload.find({
    collection: 'team',
    where: { linkCode: { equals: code } },
    depth: 0,
    limit: 1,
    showHiddenFields: true,
  })
  const member = docs[0]
  if (!member?.linkExpiresAt || new Date(member.linkExpiresAt) < new Date()) {
    return callTelegram('sendMessage', {
      chat_id: chatId,
      text: 'Посилання вже не діє. Попросіть нове в керівника.',
    })
  }

  await payload.update({
    collection: 'team',
    id: member.id,
    context: { disableRevalidate: true },
    data: {
      telegramChatId: String(chatId),
      telegramLinked: true,
      linkCode: null,
      linkExpiresAt: null,
    },
  })
  await callTelegram('sendMessage', {
    chat_id: chatId,
    text: `Вітаємо, ${member.name}! Щоранку бот надсилатиме сюди ваші задачі. Команда /my покаже їх будь-коли.`,
  })
  // A link that reached the wrong person is noticed here
  await sendToTeam(payload, { text: `${member.name} тепер отримує нагадування в Telegram.` })
}
