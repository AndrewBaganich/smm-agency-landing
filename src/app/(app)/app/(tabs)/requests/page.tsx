import React from 'react'

import type { Inquiry } from '@/payload-types'

import { CHANNELS } from '@/inquiries/statuses'
import { appSession } from '@/specialists/session'
import { ActionButton } from '@/specialists/ui/ActionButton'

const Details = ({ name, phone, contact, message, channel }: Inquiry) => (
  <div>
    <p className="title">{name}</p>
    <p className="meta">
      {CHANNELS[channel]}
      {contact && ` · ${contact}`}
    </p>
    {phone && <a href={`tel:${phone.replace(/[^+\d]/g, '')}`}>{phone}</a>}
    {message && <p className="text">{message}</p>}
  </div>
)

export default async function RequestsPage() {
  const { payload, user } = await appSession()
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
      <h1>Заявки</h1>
      {fresh.length === 0 && <p className="empty">Нових заявок немає.</p>}
      {fresh.length > 0 && (
        <ul className="list">
          {fresh.map((inquiry) => (
            <li className="stack" key={inquiry.id}>
              <Details {...inquiry} />
              <ActionButton path={`/app/inquiries/${inquiry.id}/take`}>Беру в роботу</ActionButton>
            </li>
          ))}
        </ul>
      )}
      {mine.length > 0 && (
        <>
          <h2>Мої в роботі</h2>
          <ul className="list">
            {mine.map((inquiry) => (
              <li className="stack" key={inquiry.id}>
                <Details {...inquiry} />
                <ActionButton path={`/app/inquiries/${inquiry.id}/close`} plain>
                  Закрити заявку
                </ActionButton>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
