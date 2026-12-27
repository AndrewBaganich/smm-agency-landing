import { CircleCheckBig } from 'lucide-react'
import React from 'react'

import { isAdmin } from '@/access/admin'
import { addDays, dayToISO, kyivDay } from '@/payments/dates'
import { publicPushKey } from '@/push/send'
import { appSession } from '@/specialists/session'
import { memberOf, ownOnly } from '@/specialists/scope'
import { AddLink } from '@/specialists/ui/AddLink'
import { Empty } from '@/specialists/ui/Empty'
import { Notifications } from '@/specialists/ui/Notifications'
import { PageTop } from '@/specialists/ui/PageTop'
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

  const today = dayToISO(kyivDay())
  const tomorrow = dayToISO(addDays(kyivDay(), 1))
  const now = docs.filter(({ dueDate }) => dueDate && dueDate < tomorrow)
  const later = docs.filter((task) => !now.includes(task))
  const late = now.filter(({ dueDate }) => dueDate! < today).length
  const date = new Date().toLocaleDateString('uk-UA', {
    timeZone: 'Europe/Kyiv',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

  return (
    <>
      <PageTop title="Мої задачі" />
      <section className="hero">
        <p>{date.charAt(0).toUpperCase() + date.slice(1)}</p>
        <div className="figures">
          <p>
            <span className="big">{now.length}</span> на сьогодні
          </p>
          {late > 0 && (
            <p>
              <span className="big">{late}</span> прострочено
            </p>
          )}
        </div>
      </section>
      <AddLink href="/app/tasks/new" user={user}>
        Додати задачу
      </AddLink>
      {!memberOf(user) && !isAdmin(user) && (
        <p className="notice">
          Ваш логін ще не пов’язаний із працівником, тому задач тут не видно. Попросіть
          адміністратора вказати це в розділі «Users».
        </p>
      )}
      <Notifications publicKey={publicPushKey()} />
      {docs.length === 0 && <Empty icon={CircleCheckBig}>Відкритих задач немає.</Empty>}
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
