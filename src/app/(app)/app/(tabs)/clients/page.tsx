import Link from 'next/link'
import React from 'react'

import { appSession } from '@/specialists/session'
import { ownOnly } from '@/specialists/scope'

export default async function ClientsPage() {
  const { payload, user } = await appSession()
  const { docs } = await payload.find({
    collection: 'clients',
    where: { and: [{ status: { equals: 'active' } }, ownOnly(user, 'manager')] },
    sort: 'name',
    depth: 0,
    pagination: false,
  })

  return (
    <>
      <h1>Мої клієнти</h1>
      {docs.length === 0 && <p className="empty">За вами ще не закріплено клієнтів.</p>}
      {docs.length > 0 && (
        <ul className="list">
          {docs.map(({ id, name, contact }) => (
            <li key={id}>
              <Link className="grow" href={`/app/clients/${id}`}>
                <p className="title">{name}</p>
                {contact && <p className="meta">{contact}</p>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
