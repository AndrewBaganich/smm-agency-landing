import type { Payload } from 'payload'

import { type Chat, findClientByChat } from '@/clients/groups'
import { isTeamChat, sendToTeam } from '@/telegram/team'

const TITLE_LENGTH = 100

/** `/task` in a client's group or the team group. Returns the bot's answer, if it has one. */
export const addTask = async (payload: Payload, text: string, chat: Chat, person: string) => {
  const client = isTeamChat(chat.id) ? null : await findClientByChat(payload, chat.id)
  if (!client && !isTeamChat(chat.id)) return null

  const details = text.trim()
  if (!details) {
    return 'Напишіть задачу після команди, наприклад: /task Підготувати сторіс. Або дайте відповідь командою /task на потрібне повідомлення.'
  }

  const firstLine = details.split('\n')[0]
  const title =
    firstLine.length > TITLE_LENGTH ? `${firstLine.slice(0, TITLE_LENGTH - 1)}…` : firstLine
  await payload.create({
    collection: 'tasks',
    data: {
      title,
      notes: details === title ? undefined : details,
      client: client?.id,
      assignee: client?.manager,
      status: 'todo',
    },
  })

  if (client) {
    await sendToTeam(payload, {
      text: `Нова задача від клієнта «${client.name}»: ${title}\nДодано: ${person}`,
    }).catch((err) => payload.logger.error({ err, msg: 'The team was not told about a task' }))
  }
  return `Записали: ${title}`
}
