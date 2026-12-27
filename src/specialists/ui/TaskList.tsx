import Link from 'next/link'
import React from 'react'

import type { Task } from '@/payload-types'

import { formatDay, kyivDay } from '@/payments/dates'
import { TASK_STATUSES } from '@/tasks/statuses'
import { ActionButton } from './ActionButton'

export const TaskMeta = ({ task: { client, dueDate, status } }: { task: Task }) => {
  const day = dueDate && kyivDay(dueDate)
  const late = day && status !== 'done' && day < kyivDay()

  return (
    <p className="meta">
      {typeof client === 'object' && client && `${client.name} · `}
      {day && (
        <span className={late ? 'late' : ''}>
          {late ? 'прострочено, ' : 'до '}
          {formatDay(day)}
        </span>
      )}
      {day && ' · '}
      {TASK_STATUSES[status]}
    </p>
  )
}

export const TaskList = ({ tasks }: { tasks: Task[] }) => (
  <ul className="list">
    {tasks.map((task) => (
      <li key={task.id}>
        <Link className="grow" href={`/app/tasks/${task.id}`}>
          <p className="title">{task.title}</p>
          <TaskMeta task={task} />
        </Link>
        <ActionButton
          body={{ status: 'done' }}
          label={`Готово: ${task.title}`}
          path={`/app/tasks/${task.id}`}
          plain
        >
          Готово
        </ActionButton>
      </li>
    ))}
  </ul>
)
