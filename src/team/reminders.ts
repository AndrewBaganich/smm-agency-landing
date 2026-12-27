import type { Payload } from 'payload'

import type { Client, Task, Team } from '@/payload-types'

import { addDays, dayToISO, formatDay, kyivDay } from '@/payments/dates'
import { TASK_STATUSES } from '@/tasks/statuses'
import { callTelegram } from '@/telegram/api'
import type { SentMessage } from '@/telegram/team'

const LIMIT = 20
const DAYS_AHEAD = 3
const BUTTON_LENGTH = 40

const line = ({ title, client, dueDate, status }: Task, today: string) => {
  const due = dueDate && kyivDay(dueDate)
  return [
    title,
    (client as Client | null)?.name,
    status !== 'todo' && TASK_STATUSES[status],
    due && (due < today ? `прострочено з ${formatDay(due)}` : `до ${formatDay(due)}`),
  ]
    .filter(Boolean)
    .join(' · ')
}

/** One colleague's unfinished tasks, with a "done" button for each. */
const taskList = async (payload: Payload, member: number) => {
  const today = kyivDay()
  const { docs, totalDocs } = await payload.find({
    collection: 'tasks',
    where: { assignee: { equals: member }, status: { not_equals: 'done' } },
    // Tasks without a date come last
    sort: 'dueDate',
    depth: 1,
    limit: LIMIT,
  })
  const day = (task: Task) => (task.dueDate ? kyivDay(task.dueDate) : '')
  const groups = [
    ['Прострочено', docs.filter((task) => day(task) && day(task) < today)],
    ['Сьогодні', docs.filter((task) => day(task) === today)],
    ['Далі', docs.filter((task) => !day(task) || day(task) > today)],
  ] as const
  const text = groups
    .filter(([, tasks]) => tasks.length > 0)
    .map(([title, tasks]) => [title, ...tasks.map((task) => `• ${line(task, today)}`)].join('\n'))

  if (totalDocs > docs.length) text.push(`…і ще ${totalDocs - docs.length}`)

  return {
    /** Something is late, due today or due soon, so it is worth a reminder. */
    urgent: docs.some((task) => day(task) && day(task) <= addDays(today, DAYS_AHEAD)),
    content: {
      text: text.length ? `Ваші задачі\n\n${text.join('\n\n')}` : 'Усі ваші задачі виконано.',
      reply_markup: {
        inline_keyboard: docs.map(({ id, title }) => [
          { text: `Готово: ${title}`.slice(0, BUTTON_LENGTH), callback_data: `task:done:${id}` },
        ]),
      },
    },
  }
}

const findMembers = async (payload: Payload, chatId?: number) =>
  (
    await payload.find({
      collection: 'team',
      where: {
        telegramChatId: chatId === undefined ? { exists: true } : { equals: String(chatId) },
      },
      depth: 0,
      pagination: false,
      showHiddenFields: true,
    })
  ).docs

/** In the morning, sends each connected colleague their own tasks. */
export const remindMembers = async (payload: Payload) => {
  let reminded = 0
  for (const { id, name, telegramChatId } of await findMembers(payload)) {
    try {
      const { urgent, content } = await taskList(payload, id)
      if (!urgent) continue
      await callTelegram('sendMessage', { chat_id: telegramChatId, ...content })
      reminded++
    } catch (err) {
      payload.logger.error({ err, msg: `${name} did not get a reminder` })
    }
  }
  return reminded
}

/** `/my` in a private chat with the bot. */
export const sendOwnTasks = async (payload: Payload, chatId: number) => {
  for (const { id } of await findMembers(payload, chatId)) {
    const { content } = await taskList(payload, id)
    await callTelegram('sendMessage', { chat_id: chatId, ...content })
  }
}

/** Tells a colleague about a task that someone has just given them. */
export const announceTask = async (payload: Payload, task: Task) => {
  const idOf = (value?: { id: number } | number | null) =>
    typeof value === 'object' ? value?.id : value
  const [assignee, client] = [idOf(task.assignee), idOf(task.client)]
  if (!assignee) return

  const { telegramChatId } = await payload.findByID({
    collection: 'team',
    id: assignee,
    depth: 0,
    showHiddenFields: true,
  })
  if (!telegramChatId) return

  // The task itself is not read again: it may not be saved yet at this moment
  const full = {
    ...task,
    client: client ? await payload.findByID({ collection: 'clients', id: client, depth: 0 }) : null,
  }
  await callTelegram('sendMessage', {
    chat_id: telegramChatId,
    text: ['Нова задача для вас', line(full, kyivDay()), task.notes].filter(Boolean).join('\n\n'),
  })
}

/** "Done" under a colleague's own list. Returns the note shown to them. */
export const pressDoneButton = async (payload: Payload, id: number, message: SentMessage) => {
  const [member] = await findMembers(payload, message.chat.id)
  const { docs } = await payload.find({
    collection: 'tasks',
    where: { id: { equals: id }, assignee: { equals: member?.id ?? 0 } },
    depth: 0,
    limit: 1,
  })
  if (!docs[0]) return 'Цю задачу вже передали комусь іншому'

  await payload.update({ collection: 'tasks', id, data: { status: 'done' } })
  const { content } = await taskList(payload, member.id)
  await callTelegram('editMessageText', {
    chat_id: message.chat.id,
    message_id: message.message_id,
    ...content,
  }).catch((err) => payload.logger.error({ err, msg: 'A task list was not updated' }))
  return 'Готово!'
}
