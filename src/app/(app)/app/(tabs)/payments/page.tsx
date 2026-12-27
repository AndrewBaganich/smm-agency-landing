import { Wallet } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import type { Payment } from '@/payload-types'

import { addDays, dayToISO, formatDay, kyivDay } from '@/payments/dates'
import { partnerShare } from '@/payments/share'
import { officeSession } from '@/specialists/session'
import { ActionButton } from '@/specialists/ui/ActionButton'
import { Empty } from '@/specialists/ui/Empty'
import { PageTop } from '@/specialists/ui/PageTop'

const money = (amount: number) => `${amount.toLocaleString('uk-UA')} грн`

const Details = ({ payment }: { payment: Payment }) => {
  const day = kyivDay(payment.dueDate)
  const paid = payment.status === 'paid'
  const share = partnerShare(payment)
  const late = !paid && day < kyivDay()

  return (
    <div className="grow">
      <p className="title">{typeof payment.client === 'object' && payment.client.name}</p>
      <p className="meta">{payment.service}</p>
      <div className="chips">
        <span className={`chip${late ? ' late' : paid ? ' ok' : ''}`}>
          {paid ? 'Оплачено' : `${late ? 'Прострочено' : 'До'} ${formatDay(day)}`}
        </span>
        {share > 0 && typeof payment.partner === 'object' && (
          <span className="chip active">
            {payment.partner?.name}: {money(share)}
          </span>
        )}
      </div>
    </div>
  )
}

export default async function PaymentsPage() {
  const { payload } = await officeSession()
  const [open, paid] = await Promise.all([
    payload.find({
      collection: 'payments',
      where: { status: { equals: 'unpaid' } },
      sort: 'dueDate',
      depth: 1,
      pagination: false,
    }),
    payload.find({
      collection: 'payments',
      where: {
        status: { equals: 'paid' },
        paidAt: { greater_than: dayToISO(addDays(kyivDay(), -7)) },
      },
      sort: '-paidAt',
      depth: 1,
      pagination: false,
    }),
  ])
  const total = open.docs.reduce((sum, { amount }) => sum + (amount || 0), 0)

  return (
    <>
      <PageTop title="Платежі" />
      <section className="hero">
        <p>Очікуємо від клієнтів</p>
        <p className="big">{money(total)}</p>
      </section>
      <Link className="button plain" href="/admin/collections/payments/create">
        Додати платіж
      </Link>
      <h2>Очікують оплати</h2>
      {open.docs.length === 0 && <Empty icon={Wallet}>Усе оплачено.</Empty>}
      <ul className="list">
        {open.docs.map((payment) => (
          <li className="card" key={payment.id}>
            <div className="row" style={{ alignItems: 'flex-start' }}>
              <Details payment={payment} />
              <p className="title">{payment.amount ? money(payment.amount) : 'Без суми'}</p>
            </div>
            <div className="actions">
              <ActionButton
                body={{ status: 'paid' }}
                className="plain"
                path={`/app/payments/${payment.id}`}
              >
                Позначити оплаченим
              </ActionButton>
            </div>
          </li>
        ))}
      </ul>
      {paid.docs.length > 0 && (
        <>
          <h2>Оплачено за 7 днів</h2>
          <ul className="list">
            {paid.docs.map((payment) => (
              <li className="card row" key={payment.id}>
                <Details payment={payment} />
                <ActionButton
                  body={{ status: 'unpaid' }}
                  className="plain"
                  path={`/app/payments/${payment.id}`}
                >
                  Повернути
                </ActionButton>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
