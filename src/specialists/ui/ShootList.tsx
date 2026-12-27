import React from 'react'

import type { Shoot } from '@/payload-types'

const part = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(date).toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv', ...options })

const names = (people: Shoot['people']) =>
  (people || []).map((person) => (typeof person === 'object' ? person.name : '')).filter(Boolean)

export const ShootList = ({ shoots }: { shoots: Shoot[] }) => (
  <ul className="list">
    {shoots.map(({ id, title, client, startsAt, place, people, notes }) => (
      <li className="card row" key={id} style={{ alignItems: 'flex-start' }}>
        <div className="date">
          <b>{part(startsAt, { day: 'numeric' })}</b>
          {part(startsAt, { month: 'short' })}
        </div>
        <div className="grow">
          <p className="title">{title}</p>
          <p className="meta">{typeof client === 'object' && client.name}</p>
          <div className="chips">
            <span className="chip active">
              {part(startsAt, { weekday: 'short', hour: '2-digit', minute: '2-digit' })}
            </span>
            {place && <span className="chip">{place}</span>}
          </div>
          {notes && <p className="text">{notes}</p>}
          <p className="meta" style={{ marginTop: 8 }}>
            {names(people).join(', ')}
          </p>
        </div>
      </li>
    ))}
  </ul>
)
