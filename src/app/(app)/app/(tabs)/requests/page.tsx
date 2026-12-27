import { Inbox } from 'lucide-react'
import React from 'react'

import type { Inquiry } from '@/payload-types'

import { CHANNELS } from '@/inquiries/statuses'
import { officeSession } from '@/specialists/session'
import { ActionButton } from '@/specialists/ui/ActionButton'
import { Empty } from '@/specialists/ui/Empty'
import { PageTop } from '@/specialists/ui/PageTop'
import { Phone } from '@/specialists/ui/Phone'

const Details = ({ name, phone, contact, message, channel }: Inquiry) => (
  <>
    <p className="title">{name}</p>
    <div className="chips">
      <span className="chip active">{CHANNELS[channel]}</span>
      {contact && <span className="chip">{contact}</span>}
    </div>
    {message && <p className="text">{message}</p>}
    {phone && (
      <div className="actions">
        <Phone number={phone} />
      </div>
    )}
  </>
)

export default async function RequestsPage() {
  const { payload, user } = await officeSession()
  const { docs } = await payload.find({
    collection: 'inquiries',
    where: {
      or: [
        { status: { equals: 'new' } },
        { status: { in: ['in-progress', 'proposal'] }, takenBy: { equals: user.id } },
      ],
    },
    sort: '-createdAt',
    depth: 0,
    pagination: false,
  })
  const fresh = docs.filter(({ status }) => status === 'new')
  const mine = docs.filter(({ status }) => status !== 'new')

  return (
    <>
      <PageTop title="Заявки" />
      {fresh.length === 0 && <Empty icon={Inbox}>Нових заявок немає.</Empty>}
      {fresh.length > 0 && (
        <ul className="list">
          {fresh.map((inquiry) => (
            <li className="card" key={inquiry.id}>
              <Details {...inquiry} />
              <div className="actions">
                <ActionButton path={`/app/inquiries/${inquiry.id}/take`}>
                  Беру в роботу
                </ActionButton>
              </div>
            </li>
          ))}
        </ul>
      )}
      {mine.length > 0 && (
        <>
          <h2>Мої в роботі</h2>
          <ul className="list">
            {mine.map((inquiry) => (
              <li className="card" key={inquiry.id}>
                <Details {...inquiry} />
                <div className="actions">
                  <ActionButton className="plain" path={`/app/inquiries/${inquiry.id}/close`}>
                    Закрити заявку
                  </ActionButton>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
