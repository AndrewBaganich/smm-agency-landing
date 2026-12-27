import type { Payload } from 'payload'

import { sql } from '@payloadcms/db-postgres'

import { callTelegram } from '@/telegram/api'

export type Message = {
  message_id: number
  date: number
  chat: { id: number; type?: string; title?: string }
  from?: { id: number; is_bot?: boolean; first_name: string; last_name?: string }
  sender_chat?: { title?: string }
  text?: string
  caption?: string
  reply_to_message?: { text?: string; caption?: string }
  migrate_to_chat_id?: number
}

const ATTACHMENTS = {
  photo: 'фото',
  video: 'відео',
  voice: 'голосове повідомлення',
  video_note: 'відеоповідомлення',
  document: 'файл',
  audio: 'аудіо',
  sticker: 'стікер',
  location: 'геолокація',
  contact: 'контакт',
  poll: 'опитування',
}

/** The message as text, or an empty string for a service note such as "Anna joined". */
const readText = (message: Message) => {
  const attachment = Object.entries(ATTACHMENTS).find(([key]) => key in message)?.[1]
  return [attachment && `[${attachment}]`, message.text || message.caption]
    .filter(Boolean)
    .join(' ')
}

const CACHE_MS = 60 * 60 * 1000
const teamMembers = new Map<number, { isMember: boolean; until: number }>()

/** Whoever is in the internal team group is a colleague, everyone else in a client's group a client. */
const isTeamMember = async (payload: Payload, userId: number) => {
  const known = teamMembers.get(userId)
  if (known && known.until > Date.now()) return known.isMember

  try {
    const { status, is_member } = await callTelegram<{ status: string; is_member?: boolean }>(
      'getChatMember',
      { chat_id: process.env.TELEGRAM_TEAM_CHAT_ID, user_id: userId },
    )
    const isMember = /^(creator|administrator|member)$/.test(status) || is_member === true
    teamMembers.set(userId, { isMember, until: Date.now() + CACHE_MS })
    return isMember
  } catch (err) {
    // Better to show one message too many as waiting than to miss a client
    payload.logger.warn({ err, msg: 'Could not check who wrote in a client group' })
    return false
  }
}

type Entry = {
  client: number
  chatId: number
  messageId: number
  author: string
  side: 'client' | 'team' | 'bot'
  text: string
  sentAt: Date
}

/** Saves a message once. Telegram can deliver the same one again. */
export const saveMessage = async (payload: Payload, entry: Entry) => {
  const { client, chatId, messageId, author, side, text, sentAt } = entry
  const { rows } = await payload.db.drizzle.execute(sql`
    INSERT INTO "chat_messages"
      ("client_id", "chat_id", "message_id", "author", "side", "text", "sent_at")
    VALUES (${client}, ${String(chatId)}, ${String(messageId)}, ${author}, ${side}, ${text},
      ${sentAt.toISOString()})
    ON CONFLICT ("chat_id", "message_id") DO NOTHING RETURNING "id"`)
  return rows.length > 0
}

/** Keeps when the client's oldest unanswered message came, or clears it after an answer. */
export const markWaiting = (payload: Payload, client: number, since: Date | null) =>
  payload.db.drizzle.execute(
    since
      ? sql`UPDATE "clients" SET "waiting_since" = ${since.toISOString()}
          WHERE "id" = ${client} AND "waiting_since" IS NULL`
      : sql`UPDATE "clients" SET "waiting_since" = NULL WHERE "id" = ${client}`,
  )

/** A message that people wrote in a linked client group. */
export const receiveMessage = async (payload: Payload, client: number, message: Message) => {
  const { chat, from, sender_chat: sender, message_id: messageId, date } = message
  const text = readText(message)
  const isCommand = message.text?.startsWith('/')
  if (!text || isCommand || (from?.is_bot && !sender)) return

  const isTeam = !sender && from ? await isTeamMember(payload, from.id) : false
  const sentAt = new Date(date * 1000)
  const isNew = await saveMessage(payload, {
    client,
    chatId: chat.id,
    messageId,
    author:
      sender?.title || [from?.first_name, from?.last_name].filter(Boolean).join(' ') || 'Без імені',
    side: isTeam ? 'team' : 'client',
    text,
    sentAt,
  })
  if (isNew) await markWaiting(payload, client, isTeam ? null : sentAt)
}
