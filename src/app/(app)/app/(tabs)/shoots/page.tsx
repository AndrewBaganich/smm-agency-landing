import React from 'react'

import { appSession } from '@/specialists/session'
import { ownOnly } from '@/specialists/scope'
import { ShootList } from '@/specialists/ui/ShootList'

const HOUR_MS = 60 * 60 * 1000

export default async function ShootsPage() {
  const { payload, user } = await appSession()
  // A shoot stays on the list for a few hours after it starts
  const since = new Date(new Date().getTime() - 6 * HOUR_MS).toISOString()
  const { docs } = await payload.find({
    collection: 'shoots',
    where: {
      and: [
        { status: { equals: 'planned' }, startsAt: { greater_than: since } },
        ownOnly(user, 'people'),
      ],
    },
    sort: 'startsAt',
    depth: 1,
    pagination: false,
  })

  return (
    <>
      <h1>Мої зйомки</h1>
      {docs.length ? (
        <ShootList shoots={docs} />
      ) : (
        <p className="empty">Запланованих зйомок немає.</p>
      )}
    </>
  )
}
