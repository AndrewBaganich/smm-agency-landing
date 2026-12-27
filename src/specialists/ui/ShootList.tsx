import React from 'react'

import type { Shoot } from '@/payload-types'

import { formatShootTime } from '@/shoots/format'

const names = (people: Shoot['people']) =>
  (people || []).map((person) => (typeof person === 'object' ? person.name : '')).filter(Boolean)

export const ShootList = ({ shoots }: { shoots: Shoot[] }) => (
  <ul className="list">
    {shoots.map(({ id, title, client, startsAt, place, people, notes }) => (
      <li className="stack" key={id}>
        <p className="title">
          {formatShootTime(startsAt)} · {title}
        </p>
        <p className="meta">
          {[typeof client === 'object' && client.name, place, ...names(people)]
            .filter(Boolean)
            .join(' · ')}
        </p>
        {notes && <p className="text">{notes}</p>}
      </li>
    ))}
  </ul>
)
