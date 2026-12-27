import { Camera } from 'lucide-react'
import React from 'react'

import { appSession } from '@/specialists/session'
import { ownOnly } from '@/specialists/scope'
import { AddLink } from '@/specialists/ui/AddLink'
import { Empty } from '@/specialists/ui/Empty'
import { PageTop } from '@/specialists/ui/PageTop'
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
      <PageTop title="Мої зйомки" />
      <AddLink href="/app/shoots/new" user={user}>
        Додати зйомку
      </AddLink>
      {docs.length ? (
        <ShootList shoots={docs} />
      ) : (
        <Empty icon={Camera}>Запланованих зйомок немає.</Empty>
      )}
    </>
  )
}
