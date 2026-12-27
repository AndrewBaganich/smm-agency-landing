import React from 'react'

import { addDays, dayToISO, kyivDay } from '@/payments/dates'
import { publicPushKey } from '@/push/send'
import { appSession } from '@/specialists/session'
import { ownOnly } from '@/specialists/scope'
import { Notifications } from '@/specialists/ui/Notifications'
import { TaskList } from '@/specialists/ui/TaskList'

export default async function TasksPage() {
  const { payload, user } = await appSession()
  const { docs } = await payload.find({
    collection: 'tasks',
    where: { and: [{ status: { not_equals: 'done' } }, ownOnly(user, 'assignee')] },
    sort: 'dueDate',
    depth: 1,
    pagination: false,
  })

  const tomorrow = dayToISO(addDays(kyivDay(), 1))
  const now = docs.filter(({ dueDate }) => dueDate && dueDate < tomorrow)
  const later = docs.filter((task) => !now.includes(task))

  return (
    <>
      <h1>Мої задачі</h1>
      <Notifications publicKey={publicPushKey()} />
      {docs.length === 0 && <p className="empty">Відкритих задач немає.</p>}
      {now.length > 0 && (
        <>
          <h2>На сьогодні</h2>
          <TaskList tasks={now} />
        </>
      )}
      {later.length > 0 && (
        <>
          <h2>Далі</h2>
          <TaskList tasks={later} />
        </>
      )}
    </>
  )
}
