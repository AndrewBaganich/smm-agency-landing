import { Check } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import type { Task } from '@/payload-types'

import { addDays, formatDay, kyivDay } from '@/payments/dates'
import { TASK_STATUSES } from '@/tasks/statuses'
import { ActionButton } from './ActionButton'

const dayLabel = (day: string) => {
  const today = kyivDay()
  if (day < today) return `Прострочено, ${formatDay(day).slice(0, 5)}`
  if (day === today) return 'Сьогодні'
  if (day === addDays(today, 1)) return 'Завтра'
  return `До ${formatDay(day).slice(0, 5)}`
}

export const TaskChips = ({ task: { dueDate, status } }: { task: Task }) => {
  const day = dueDate && kyivDay(dueDate)
  const late = day && status !== 'done' && day < kyivDay()
  const finished = status === 'done' || status === 'approved'

  return (
    <div className="chips">
      {day && <span className={`chip${late ? ' late' : ''}`}>{dayLabel(day)}</span>}
      {status !== 'todo' && (
        <span className={`chip ${finished ? 'ok' : 'active'}`}>{TASK_STATUSES[status]}</span>
      )}
    </div>
  )
}

export const TaskList = ({ tasks }: { tasks: Task[] }) => (
  <ul className="list">
    {tasks.map((task) => (
      <li className="card row" key={task.id}>
        <ActionButton
          body={{ status: 'done' }}
          className="check"
          confirm={`Задача «${task.title}» готова?`}
          label={`Готово: ${task.title}`}
          path={`/app/tasks/${task.id}`}
        >
          <Check aria-hidden size={18} strokeWidth={3} />
        </ActionButton>
        <Link className="grow" href={`/app/tasks/${task.id}`}>
          <p className="title">{task.title}</p>
          {typeof task.client === 'object' && task.client && (
            <p className="meta">{task.client.name}</p>
          )}
          <TaskChips task={task} />
        </Link>
      </li>
    ))}
  </ul>
)
