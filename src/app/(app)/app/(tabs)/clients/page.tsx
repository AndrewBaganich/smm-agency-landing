import { ChevronRight, Store } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { appSession } from '@/specialists/session'
import { ownOnly } from '@/specialists/scope'
import { Empty } from '@/specialists/ui/Empty'
import { PageTop } from '@/specialists/ui/PageTop'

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
      <PageTop title="Мої клієнти" />
      {docs.length === 0 && <Empty icon={Store}>За вами ще не закріплено клієнтів.</Empty>}
      {docs.length > 0 && (
        <ul className="list">
          {docs.map(({ id, name, contact }) => (
            <li key={id}>
              <Link className="card row grow" href={`/app/clients/${id}`}>
                <span aria-hidden className="avatar">
                  {(name.match(/«(.)/)?.[1] || name.charAt(0)).toUpperCase()}
                </span>
                <span className="grow">
                  <span className="title">{name}</span>
                  {contact && (
                    <>
                      <br />
                      <span className="meta">{contact}</span>
                    </>
                  )}
                </span>
                <ChevronRight aria-hidden color="var(--muted)" size={20} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
