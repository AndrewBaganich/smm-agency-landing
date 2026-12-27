import type { Payload } from 'payload'

import { sql } from '@payloadcms/db-postgres'

import type { Client, Payment, Reminder } from '@/payload-types'

import { callTelegram, escapeHTML, TelegramError } from '@/telegram/api'
import { type SentMessage, sendToTeam, telegramReady } from '@/telegram/team'
import { addDays, dayToISO, formatDay, kyivDay } from './dates'
import { REMINDER_STATUSES } from './statuses'

/** When clients are reminded, in days after the payment date. */
const REMIND_ON = [-3, 0, 3]

const formatAmount = (amount: number) => `${amount.toLocaleString('uk-UA')} грн`

export const paymentLine = (payment: Payment, client: Client) =>
  [
    payment.service,
    client.showAmount && payment.amount ? formatAmount(payment.amount) : '',
    `до ${formatDay(kyivDay(payment.dueDate))}`,
  ]
    .filter(Boolean)
    .join(', ')

/** The text that the client's group receives. */
export const reminderText = (payment: Payment, client: Client, daysAfterDue: number) =>
  [
    'Добрий день!',
    daysAfterDue === 0
      ? `Нагадуємо, що сьогодні день оплати: ${payment.service}.`
      : `Нагадуємо про оплату: ${payment.service}.`,
    client.showAmount && payment.amount && `Сума до сплати: ${formatAmount(payment.amount)}.`,
    daysAfterDue !== 0 && `Оплатити до: ${formatDay(kyivDay(payment.dueDate))}.`,
    'Якщо ви вже оплатили, просто проігноруйте це повідомлення. Дякуємо за співпрацю!',
  ]
    .filter(Boolean)
    .join(' ')

/** Returns the payment and client only if the reminder should still go out. */
const stillNeeded = (reminder: Reminder) => {
  const payment = reminder.payment as Payment
  const client = payment.client as Client
  const due = addDays(reminder.sendOn, -reminder.daysAfterDue)

  return payment.status === 'unpaid' &&
    kyivDay(payment.dueDate) === due &&
    client.status === 'active' &&
    client.telegramChatId
    ? { payment, client, chatId: client.telegramChatId }
    : null
}

const previewContent = (reminder: Reminder) => {
  const payment = reminder.payment as Payment
  const client = payment.client as Client
  const { id, status, sendOn, decidedBy, daysAfterDue } = reminder
  const state =
    payment.status === 'paid'
      ? 'Оплачено, нагадування не буде'
      : status === 'planned'
        ? `Надійде ${formatDay(sendOn)} вранці`
        : REMINDER_STATUSES[status]

  return {
    text: [
      `<b>Нагадування для клієнта «${escapeHTML(client.name)}»</b>`,
      `Група: ${escapeHTML(client.telegramChatTitle || 'не підключена')}`,
      '',
      `<blockquote>${escapeHTML(reminderText(payment, client, daysAfterDue))}</blockquote>`,
      `Статус: ${escapeHTML(state + (decidedBy ? ` · ${decidedBy}` : ''))}`,
    ].join('\n'),
    parse_mode: 'HTML',
    reply_markup: {
      inline_keyboard:
        status === 'planned' && payment.status === 'unpaid'
          ? [
              [
                { text: 'Оплачено', callback_data: `reminder:paid:${id}` },
                { text: 'Пропустити', callback_data: `reminder:skip:${id}` },
              ],
            ]
          : [],
    },
  }
}

/** Plans tomorrow's reminders. A reminder that is already planned stays as it is. */
const planReminders = async (payload: Payload, sendOn: string) => {
  for (const daysAfterDue of REMIND_ON) {
    const { docs } = await payload.find({
      collection: 'payments',
      where: {
        status: { equals: 'unpaid' },
        dueDate: { equals: dayToISO(addDays(sendOn, -daysAfterDue)) },
        'client.status': { equals: 'active' },
        'client.telegramChatId': { exists: true },
      },
      depth: 0,
      pagination: false,
    })

    for (const { id } of docs) {
      await payload.db.drizzle.execute(sql`
        INSERT INTO "reminders" ("payment_id", "send_on", "days_after_due", "status")
        VALUES (${id}, ${sendOn}, ${daysAfterDue}, 'planned')
        ON CONFLICT ("payment_id", "send_on") DO NOTHING`)
    }
  }
}

const findPlanned = async (payload: Payload, sendOn: string, previewed: boolean) => {
  const { docs } = await payload.find({
    collection: 'reminders',
    where: {
      sendOn: { equals: sendOn },
      status: { equals: 'planned' },
      previewMessageId: { exists: previewed },
    },
    sort: 'id',
    depth: 2,
    pagination: false,
  })
  return docs
}

/** Shows the team each reminder planned for tomorrow, with "Paid" and "Skip" buttons. */
export const previewReminders = async (payload: Payload) => {
  if (!telegramReady()) return 0

  const sendOn = addDays(kyivDay(), 1)
  await planReminders(payload, sendOn)

  let previewed = 0
  for (const reminder of await findPlanned(payload, sendOn, false)) {
    if (!stillNeeded(reminder)) continue

    const { rows } = await payload.db.drizzle.execute(sql`
      UPDATE "reminders" SET "preview_claimed_at" = now()
      WHERE "id" = ${reminder.id} AND "preview_message_id" IS NULL
        AND ("preview_claimed_at" IS NULL OR "preview_claimed_at" < now() - interval '2 minutes')
      RETURNING "id"`)
    if (rows.length === 0) continue

    try {
      const sent = await sendToTeam(payload, previewContent(reminder))
      await payload.update({
        collection: 'reminders',
        id: reminder.id,
        data: {
          previewMessageId: String(sent.message_id),
          previewChatId: String(sent.chat.id),
        },
      })
      previewed++
    } catch (err) {
      payload.logger.error({ err, msg: `Reminder ${reminder.id} was not shown to the team` })
      await payload.update({
        collection: 'reminders',
        id: reminder.id,
        data: { previewClaimedAt: null },
      })
    }
  }
  return previewed
}

const sendToClient = async (payload: Payload, client: Client, chatId: string, text: string) => {
  try {
    await callTelegram<SentMessage>('sendMessage', { chat_id: chatId, text })
  } catch (err) {
    if (!(err instanceof TelegramError) || !err.migratedTo) throw err

    const newChatId = String(err.migratedTo)
    await payload.update({
      collection: 'clients',
      id: client.id,
      data: { telegramChatId: newChatId },
    })
    await callTelegram<SentMessage>('sendMessage', { chat_id: newChatId, text })
  }
}

/** Sends today's reminders to the client groups. Without a preview nothing is sent. */
export const sendReminders = async (payload: Payload) => {
  if (!telegramReady()) return 0

  let sent = 0
  for (const { id } of await findPlanned(payload, kyivDay(), true)) {
    // From here on the reminder is never tried again, because a repeat would annoy the client
    const { rows } = await payload.db.drizzle.execute(sql`
      UPDATE "reminders" SET "status" = 'sending'
      WHERE "id" = ${id} AND "status" = 'planned' RETURNING "id"`)
    if (rows.length === 0) continue

    // Read again: someone may have marked the payment as paid while earlier reminders were sent
    const reminder = await payload.findByID({ collection: 'reminders', id, depth: 2 })
    const target = stillNeeded(reminder)
    let data: Partial<Reminder> = { status: 'cancelled' }

    if (target) {
      const { payment, client, chatId } = target
      try {
        const text = reminderText(payment, client, reminder.daysAfterDue)
        await sendToClient(payload, client, chatId, text)
        data = { status: 'sent', sentAt: new Date().toISOString() }
        sent++
      } catch (err) {
        const error = err instanceof Error ? err.message : String(err)
        data = { status: 'failed', error }
        await sendToTeam(payload, {
          text: `Нагадування для клієнта «${client.name}» не надіслано. Напишіть клієнту самі.\nПомилка: ${error}`,
        }).catch((alertError) =>
          payload.logger.error({ err: alertError, msg: `Reminder ${id} failed: ${error}` }),
        )
      }
    }
    await payload.update({ collection: 'reminders', id, data })
  }
  return sent
}

/** "Paid" and "Skip" under a preview. Returns the note shown to whoever pressed one. */
export const pressReminderButton = async (
  payload: Payload,
  action: 'paid' | 'skip',
  id: number,
  person: string,
  message: SentMessage,
) => {
  // The message has to be the one we sent, so a button cannot act on another chat's reminder
  const { docs } = await payload.find({
    collection: 'reminders',
    where: {
      id: { equals: id },
      previewChatId: { equals: String(message.chat.id) },
      previewMessageId: { equals: String(message.message_id) },
    },
    limit: 1,
  })
  if (!docs[0]) return 'Нагадування не знайдено'

  const { rows } = await payload.db.drizzle.execute(sql`
    UPDATE "reminders" SET "status" = 'skipped', "decided_by" = ${person}
    WHERE "id" = ${id} AND "status" = 'planned' RETURNING "id"`)
  const stopped = rows.length > 0

  if (action === 'paid') {
    await payload.update({
      collection: 'payments',
      id: (docs[0].payment as Payment).id,
      data: { status: 'paid' },
    })
  }

  const reminder = await payload.findByID({ collection: 'reminders', id, depth: 2 })
  await callTelegram('editMessageText', {
    chat_id: message.chat.id,
    message_id: message.message_id,
    ...previewContent(reminder),
  }).catch((err) => payload.logger.error({ err, msg: `Preview ${id} was not updated` }))

  if (action === 'paid')
    return stopped ? 'Оплату позначено' : 'Оплату позначено, але нагадування вже оброблено'
  return stopped ? 'Нагадування не надійде' : 'Нагадування вже оброблено'
}
