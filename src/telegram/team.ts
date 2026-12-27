import type { Payload } from 'payload'

import { callTelegram, TelegramError } from './api'

export type SentMessage = { message_id: number; chat: { id: number } }

export const telegramReady = () =>
  Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_TEAM_CHAT_ID)

export const isTeamChat = (chatId: number | string) =>
  String(chatId) === process.env.TELEGRAM_TEAM_CHAT_ID

/** Sends a message to the internal team group, following it if Telegram has changed its ID. */
export const sendToTeam = async (payload: Payload, body: Record<string, unknown>) => {
  const chatId = process.env.TELEGRAM_TEAM_CHAT_ID

  try {
    return await callTelegram<SentMessage>('sendMessage', { chat_id: chatId, ...body })
  } catch (err) {
    if (!(err instanceof TelegramError) || !err.migratedTo) throw err

    payload.logger.warn(
      `Telegram changed the team group: set TELEGRAM_TEAM_CHAT_ID to ${err.migratedTo}`,
    )
    return callTelegram<SentMessage>('sendMessage', { chat_id: err.migratedTo, ...body })
  }
}
