import type { Payload } from 'payload'

import Link from 'next/link'
import React from 'react'

import type { User } from '@/payload-types'

import { isOffice } from '@/access/authenticated'
import { formatDay, kyivDay } from '@/payments/dates'
import './Pipeline.scss'
import { StageSelect } from './StageSelect'
import { INQUIRY_STATUSES, OPEN_STATUSES } from './statuses'

const LIMIT = 200

/** Open inquiries by stage, above the list of all inquiries. */
export const Pipeline = async ({ payload, user }: { payload: Payload; user?: User }) => {
  if (!isOffice(user)) return null

  const { docs } = await payload.find({
    collection: 'inquiries',
    where: { status: { in: [...OPEN_STATUSES] } },
    sort: 'nextStepAt',
    limit: LIMIT,
  })

  return (
    <section aria-label="Воронка продажів" className="pipeline">
      {OPEN_STATUSES.map((stage) => {
        const cards = docs.filter(({ status }) => status === stage)
        const total = cards.reduce((sum, { budget }) => sum + (budget || 0), 0)

        return (
          <div className="pipeline__stage" key={stage}>
            <h3>
              {INQUIRY_STATUSES[stage]}: {cards.length}
            </h3>
            {total > 0 && <small>{total.toLocaleString('uk-UA')} грн</small>}
            {cards.map(({ id, name, status, budget, owner, nextStep, nextStepAt }) => (
              <div className="pipeline__card" key={id}>
                <Link href={`/admin/collections/inquiries/${id}`}>{name}</Link>
                {budget ? <span>{budget.toLocaleString('uk-UA')} грн</span> : null}
                {(nextStep || nextStepAt) && (
                  <small>
                    {[nextStep, nextStepAt && formatDay(kyivDay(nextStepAt))]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                )}
                {owner && <small>{owner}</small>}
                <StageSelect id={id} key={status} name={name} status={status} />
              </div>
            ))}
          </div>
        )
      })}
    </section>
  )
}
