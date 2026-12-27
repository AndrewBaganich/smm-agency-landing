/* eslint-disable @next/next/no-img-element */
import React from 'react'

import type { Reference } from '@/payload-types'

import { appSession } from '@/specialists/session'
import { ownShoots } from '@/specialists/scope'
import { Back } from '@/specialists/ui/Back'
import { PropsList } from '@/specialists/ui/PropsList'
import { peopleNames, ShootDate, shootPart } from '@/specialists/ui/ShootList'

export default async function ShootPage({ params }: { params: Promise<{ id: string }> }) {
  const { payload, user } = await appSession()
  const id = Number((await params).id) || 0
  const { docs } = await payload.find({
    collection: 'shoots',
    where: { and: [{ id: { equals: id } }, ownShoots(user)] },
    depth: 1,
    limit: 1,
  })
  const [shoot] = docs
  if (!shoot) return <p className="empty">Цієї зйомки немає або ви не берете в ній участі.</p>

  const { title, client, startsAt, place, people, notes, props, status } = shoot
  const references = ((shoot.references || []) as Reference[]).filter((item) => item?.url)

  return (
    <>
      <Back href="/app/shoots">Зйомки</Back>
      <h1>{title}</h1>
      <p className="meta">{typeof client === 'object' && client.name}</p>
      <div className="card row" style={{ marginTop: 16 }}>
        <ShootDate startsAt={startsAt} />
        <div className="grow">
          <p className="title">
            {shootPart(startsAt, { weekday: 'long', hour: '2-digit', minute: '2-digit' })}
          </p>
          {place && <p>{place}</p>}
          <p className="meta">{peopleNames(people).join(', ')}</p>
          {status === 'cancelled' && <span className="chip late">Скасовано</span>}
        </div>
      </div>
      {notes && (
        <>
          <h2>Деталі</h2>
          <p className="card text">{notes}</p>
        </>
      )}
      {props && props.length > 0 && (
        <>
          <h2>Реквізит</h2>
          <PropsList items={props} shoot={shoot.id} />
        </>
      )}
      {references.length > 0 && (
        <>
          <h2>Референси</h2>
          <div className="gallery">
            {references.map(({ id: key, url, mimeType, caption }) => (
              <figure key={key}>
                {mimeType?.startsWith('video/') ? (
                  <video controls playsInline preload="metadata" src={`${url}#t=0.1`} />
                ) : (
                  <a href={url!} rel="noreferrer" target="_blank">
                    <img alt={caption || 'Референс'} loading="lazy" src={url!} />
                  </a>
                )}
                {caption && <figcaption className="meta">{caption}</figcaption>}
              </figure>
            ))}
          </div>
        </>
      )}
    </>
  )
}
