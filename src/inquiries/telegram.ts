import type { Payload } from 'payload'

import { sql } from '@payloadcms/db-postgres'

import type { Inquiry } from '@/payload-types'

import { callTelegram, escapeHTML, TelegramError } from '@/telegram/api'
import { getServerSideURL } from '@/utilities/getURL'
import { INQUIRY_STATUSES } from './statuses'

const DAY_MS = 24 * 60 * 60 * 1000
const BATCH = 20

type SentMessage = { message_id: number; chat: { id: number } }

const formatDate = (date: string) =>
  new Date(date).toLocaleString('uk-UA', {
    timeZone: 'Europe/Kyiv',
    dateStyle: 'short',
    timeStyle: 'short',
  })

export const inquiryText = (inquiry: Inquiry) => {
  const { name, phone, message, source, status, owner, createdAt } = inquiry
  const state = INQUIRY_STATUSES[status] + (owner ? ` · ${owner}` : '')

  return [
    `<b>Заявка з сайту №${inquiry.id}</b>`,
    '',
    `Ім’я: ${escapeHTML(name)}`,
    `Телефон: ${escapeHTML(phone)}`,
    message && `Повідомлення: ${escapeHTML(message)}`,
    source && `Сторінка: ${escapeHTML(getServerSideURL() + source)}`,
    `Отримано: ${formatDate(createdAt)}`,
    '',
    `Статус: ${escapeHTML(state)}`,
  ]
    .filter((line) => typeof line === 'string')
    .join('\n')
}

const buttons = ({ id, status }: Inquiry) => {
  const take = { text: 'Взяти в роботу', callback_data: `inquiry:take:${id}` }
  const close = { text: 'Закрити', callback_data: `inquiry:close:${id}` }

  if (status === 'new') return { inline_keyboard: [[take, close]] }
  return { inline_keyboard: status === 'in-progress' ? [[close]] : [] }
}

const content = (inquiry: Inquiry) => ({
  text: inquiryText(inquiry),
  parse_mode: 'HTML',
  link_preview_options: { is_disabled: true },
  reply_markup: buttons(inquiry),
})

const sendToTeam = async (payload: Payload, body: Record<string, unknown>) => {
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

export const telegramReady = () =>
  Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_TEAM_CHAT_ID)

/** Reserves an inquiry for two minutes, so that two runs at once cannot send it twice. */
const claim = async (payload: Payload, id: number) => {
  const { rows } = await payload.db.drizzle.execute(sql`
    UPDATE "inquiries" SET "alert_claimed_at" = now()
    WHERE "id" = ${id} AND "telegram_message_id" IS NULL
      AND ("alert_claimed_at" IS NULL OR "alert_claimed_at" < now() - interval '2 minutes')
    RETURNING "id"`)

  return rows.length > 0
}

const sendAlert = async (payload: Payload, inquiry: Inquiry) => {
  if (!(await claim(payload, inquiry.id))) return false

  let data: Partial<Inquiry>
  try {
    const sent = await sendToTeam(payload, content(inquiry))
    data = {
      telegramMessageId: String(sent.message_id),
      telegramChatId: String(sent.chat.id),
      alertError: null,
    }
  } catch (err) {
    const alertError = err instanceof Error ? err.message : String(err)
    payload.logger.error(`Inquiry ${inquiry.id} was not sent to Telegram: ${alertError}`)
    data = { alertError, alertClaimedAt: null }
  }

  await payload.update({ collection: 'inquiries', id: inquiry.id, data })
  return Boolean(data.telegramMessageId)
}

/** Sends every inquiry that has not reached the team group yet, oldest first. */
export const sendPendingAlerts = async (payload: Payload) => {
  if (!telegramReady()) return 0

  const { docs } = await payload.find({
    collection: 'inquiries',
    where: { telegramMessageId: { exists: false }, status: { in: ['new', 'in-progress'] } },
    sort: 'createdAt',
    limit: BATCH,
  })

  let sent = 0
  for (const inquiry of docs) if (await sendAlert(payload, inquiry)) sent++
  return sent
}

/** Reminds the team once about each inquiry that nobody has taken for a day. */
export const remindUnanswered = async (payload: Payload) => {
  if (!telegramReady()) return 0

  const { docs } = await payload.find({
    collection: 'inquiries',
    where: {
      status: { equals: 'new' },
      telegramMessageId: { exists: true },
      remindedAt: { exists: false },
      createdAt: { less_than: new Date(Date.now() - DAY_MS).toISOString() },
    },
    sort: 'createdAt',
    limit: BATCH,
  })

  let reminded = 0
  for (const { id, name, telegramChatId, telegramMessageId } of docs) {
    try {
      await callTelegram('sendMessage', {
        chat_id: telegramChatId,
        text: `Заявка №${id} (${name}) чекає на відповідь понад добу.`,
        reply_parameters: {
          message_id: Number(telegramMessageId),
          allow_sending_without_reply: true,
        },
      })
      await payload.update({
        collection: 'inquiries',
        id,
        data: { remindedAt: new Date().toISOString() },
      })
      reminded++
    } catch (err) {
      payload.logger.error({ err, msg: `No reminder was sent for inquiry ${id}` })
    }
  }
  return reminded
}

/** Shows the current status and owner in the message that is already in the group. */
export const refreshAlert = async (inquiry: Inquiry) => {
  try {
    await callTelegram('editMessageText', {
      chat_id: inquiry.telegramChatId,
      message_id: Number(inquiry.telegramMessageId),
      ...content(inquiry),
    })
  } catch (err) {
    if (!(err instanceof TelegramError && err.message.includes('message is not modified')))
      throw err
  }
}
