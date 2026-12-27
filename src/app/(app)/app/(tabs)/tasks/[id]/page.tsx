import React from 'react'

import type { Client } from '@/payload-types'

import { appSession } from '@/specialists/session'
import { ownOnly } from '@/specialists/scope'
import { ActionButton } from '@/specialists/ui/ActionButton'
import { Back } from '@/specialists/ui/Back'
import { TaskForm } from '@/specialists/ui/TaskForm'
import { TaskChips } from '@/specialists/ui/TaskList'

export default async function TaskPage({ params }: { params: Promise<{ id: string }> }) {
  const { payload, user } = await appSession()
  const id = Number((await params).id) || 0
  const { docs } = await payload.find({
    collection: 'tasks',
    where: { and: [{ id: { equals: id } }, ownOnly(user, 'assignee')] },
    depth: 1,
    limit: 1,
  })
  const [task] = docs
  if (!task) return <p className="empty">Цієї задачі немає або її передали іншому.</p>

  const { status } = task
  const path = `/app/tasks/${task.id}`
  const client = task.client as Client | null

  return (
    <>
      <Back href="/app">Задачі</Back>
      <h1>{task.title}</h1>
      {client && <p className="meta">{client.name}</p>}
      <TaskChips task={task} />
      {task.notes && <p className="card text">{task.notes}</p>}
      <div className="actions">
        {status !== 'done' && (
          <ActionButton body={{ status: 'done' }} path={path}>
            Готово
          </ActionButton>
        )}
        {status === 'todo' && (
          <ActionButton body={{ status: 'doing' }} className="plain" path={path}>
            Беру в роботу
          </ActionButton>
        )}
        {status === 'done' && (
          <ActionButton body={{ status: 'doing' }} className="plain" path={path}>
            Повернути в роботу
          </ActionButton>
        )}
      </div>
      {client && status !== 'done' && (
        <>
          <h2>Погодження з клієнтом</h2>
          {!client.telegramChatId && (
            <p className="meta">Telegram-групу цього клієнта ще не підключено.</p>
          )}
          <TaskForm
            canAskClient={Boolean(client.telegramChatId)}
            clientText={task.clientText || ''}
            id={task.id}
            link={task.link || ''}
          />
        </>
      )}
    </>
  )
}
