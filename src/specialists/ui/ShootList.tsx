import Link from 'next/link'
import React from 'react'

import type { Shoot } from '@/payload-types'

export const shootPart = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(date).toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv', ...options })

export const peopleNames = (people: Shoot['people']) =>
  (people || []).map((person) => (typeof person === 'object' ? person.name : '')).filter(Boolean)

export const ShootDate = ({ startsAt }: { startsAt: string }) => (
  <span className="date">
    <b>{shootPart(startsAt, { day: 'numeric' })}</b>
    {shootPart(startsAt, { month: 'short' })}
  </span>
)

export const ShootList = ({ shoots }: { shoots: Shoot[] }) => (
  <ul className="list">
    {shoots.map(({ id, title, client, startsAt, place, people, props, references }) => (
      <li key={id}>
        <Link className="card row grow" href={`/app/shoots/${id}`} style={{ alignItems: 'start' }}>
          <ShootDate startsAt={startsAt} />
          <div className="grow">
            <p className="title">{title}</p>
            <p className="meta">{typeof client === 'object' && client.name}</p>
            <div className="chips">
              <span className="chip active">
                {shootPart(startsAt, { weekday: 'short', hour: '2-digit', minute: '2-digit' })}
              </span>
              {place && <span className="chip">{place}</span>}
              {props && props.length > 0 && (
                <span className={`chip${props.every(({ ready }) => ready) ? ' ok' : ''}`}>
                  Реквізит {props.filter(({ ready }) => ready).length} з {props.length}
                </span>
              )}
              {references && references.length > 0 && (
                <span className="chip">Референси: {references.length}</span>
              )}
            </div>
            <p className="meta" style={{ marginTop: 8 }}>
              {peopleNames(people).join(', ')}
            </p>
          </div>
        </Link>
      </li>
    ))}
  </ul>
)
