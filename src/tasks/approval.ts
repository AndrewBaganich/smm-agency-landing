import type { Endpoint, Payload } from 'payload'

import type { Client, Task } from '@/payload-types'

import { canOpenAdmin } from '../access/authenticated'
import { sendToClient } from '../clients/groups'
import { notifyMember } from '../push/send'
import { callTelegram } from '../telegram/api'
import { type SentMessage, sendToTeam } from '../telegram/team'

const error = (message: string, status: number) => Response.json({ error: message }, { status })

const approvalText = ({ title, clientText, link }: Task) =>
  [`На погодження: ${title}`, clientText, link].filter(Boolean).join('\n\n')

/** Sends the work to the client's group with "Approved" and "Needs changes" buttons. */
export const requestApproval = async (payload: Payload, task: Task) => {
  const client = task.client as Client | null
  if (!client?.telegramChatId) return error('У клієнта немає підключеної групи Telegram', 400)
  if (!task.clientText && !task.link) return error('Додайте текст або посилання для клієнта', 400)

  try {
    const sent = await sendToClient(payload, client, {
      text: approvalText(task),
      reply_markup: {
        inline_keyboard: [
          [
            { text: 'Погоджено', callback_data: `task:approve:${task.id}` },
            { text: 'Потрібні правки', callback_data: `task:changes:${task.id}` },
          ],
        ],
      },
    })
    await payload.update({
      collection: 'tasks',
      id: task.id,
      data: {
        status: 'review',
        approvalChatId: String(sent.chat.id),
        approvalMessageId: String(sent.message_id),
      },
    })
  } catch (err) {
    return error((err as Error).message, 502)
  }
  return Response.json({ ok: true })
}

/** POST /api/tasks/:id/approval: the same from the admin, for any task. */
export const askApproval: Endpoint = {
  path: '/:id/approval',
  method: 'post',
  handler: async ({ payload, routeParams, user }) => {
    if (!canOpenAdmin(user)) return error('Увійдіть в адмінку', 401)

    const id = Number(routeParams?.id)
    const task = Number.isInteger(id)
      ? await payload.findByID({ collection: 'tasks', id, depth: 1, disableErrors: true })
      : null
    return task ? requestApproval(payload, task) : error('Задачу не знайдено', 404)
  },
}

/** "Approved" and "Needs changes" in the client's group. Returns the note shown to the person. */
export const pressApprovalButton = async (
  payload: Payload,
  action: 'approve' | 'changes',
  id: number,
  person: string,
  message: SentMessage,
) => {
  // Only the latest request counts, so an old message cannot approve newer work
  const { docs } = await payload.find({
    collection: 'tasks',
    where: {
      id: { equals: id },
      status: { equals: 'review' },
      approvalChatId: { equals: String(message.chat.id) },
      approvalMessageId: { equals: String(message.message_id) },
    },
    depth: 1,
    limit: 1,
  })
  const task = docs[0]
  if (!task) return 'Цей запит уже неактуальний'

  const approved = action === 'approve'
  await payload.update({
    collection: 'tasks',
    id,
    data: { status: approved ? 'approved' : 'doing', approvalMessageId: null },
  })

  const result = approved ? `Погоджено: ${person}` : `Потрібні правки: ${person}`
  const client = task.client as Client | null
  const assignee = typeof task.assignee === 'object' ? task.assignee?.id : task.assignee
  const outcomes = await Promise.allSettled([
    assignee &&
      notifyMember(payload, assignee, {
        title: `${approved ? 'Погоджено' : 'Потрібні правки'}: ${task.title}`,
        body: client?.name,
        url: `/app/tasks/${id}`,
      }),
    callTelegram('editMessageText', {
      chat_id: message.chat.id,
      message_id: message.message_id,
      text: `${approvalText(task)}\n\n${result}`,
    }),
    sendToTeam(payload, { text: `«${task.title}», клієнт «${client?.name}»\n${result}` }),
  ])
  for (const outcome of outcomes) {
    if (outcome.status === 'rejected') {
      payload.logger.error({ err: outcome.reason, msg: `Approval of task ${id} was not shown` })
    }
  }
  return approved ? 'Дякуємо, погоджено!' : 'Дякуємо! Напишіть у групі, що змінити.'
}
