import React from 'react'

import { appSession } from '@/specialists/session'
import { ownOnly } from '@/specialists/scope'
import { Back } from '@/specialists/ui/Back'
import { Phone } from '@/specialists/ui/Phone'
import { ShootList } from '@/specialists/ui/ShootList'
import { TaskList } from '@/specialists/ui/TaskList'

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { payload, user } = await appSession()
  const id = Number((await params).id) || 0
  const { docs } = await payload.find({
    collection: 'clients',
    where: { and: [{ id: { equals: id } }, ownOnly(user, 'manager')] },
    depth: 0,
    limit: 1,
  })
  const [client] = docs
  if (!client) return <p className="empty">Цього клієнта немає або його веде інший спеціаліст.</p>

  const [tasks, shoots] = await Promise.all([
    payload.find({
      collection: 'tasks',
      where: {
        and: [
          { client: { equals: id }, status: { not_equals: 'done' } },
          ownOnly(user, 'assignee'),
        ],
      },
      sort: 'dueDate',
      depth: 1,
      pagination: false,
    }),
    payload.find({
      collection: 'shoots',
      where: {
        client: { equals: id },
        status: { equals: 'planned' },
        startsAt: { greater_than: new Date().toISOString() },
      },
      sort: 'startsAt',
      depth: 1,
      pagination: false,
    }),
  ])

  return (
    <>
      <Back href="/app/clients">Клієнти</Back>
      <h1>{client.name}</h1>
      {client.contact && <p className="meta">{client.contact}</p>}
      {client.phone && (
        <div className="actions">
          <Phone number={client.phone} />
        </div>
      )}
      {client.links && <p className="text">{client.links}</p>}
      {client.notes && (
        <>
          <h2>Нотатки</h2>
          <p className="card text">{client.notes}</p>
        </>
      )}
      {tasks.docs.length > 0 && (
        <>
          <h2>Мої задачі</h2>
          <TaskList tasks={tasks.docs} />
        </>
      )}
      {shoots.docs.length > 0 && (
        <>
          <h2>Зйомки</h2>
          <ShootList shoots={shoots.docs} />
        </>
      )}
    </>
  )
}
