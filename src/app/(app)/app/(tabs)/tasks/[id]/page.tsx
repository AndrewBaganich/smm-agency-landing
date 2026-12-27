import Link from 'next/link'
import React from 'react'

import type { Client } from '@/payload-types'

import { appSession } from '@/specialists/session'
import { ownOnly } from '@/specialists/scope'
import { ActionButton } from '@/specialists/ui/ActionButton'
import { TaskForm } from '@/specialists/ui/TaskForm'
import { TaskMeta } from '@/specialists/ui/TaskList'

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
      <p className="meta">
        <Link href="/app">Усі задачі</Link>
      </p>
      <h1>{task.title}</h1>
      <TaskMeta task={task} />
      {task.notes && <p className="text">{task.notes}</p>}
      <div className="actions">
        {status !== 'done' && (
          <ActionButton body={{ status: 'done' }} path={path}>
            Готово
          </ActionButton>
        )}
        {status === 'todo' && (
          <ActionButton body={{ status: 'doing' }} path={path} plain>
            Беру в роботу
          </ActionButton>
        )}
        {status === 'done' && (
          <ActionButton body={{ status: 'doing' }} path={path} plain>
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
