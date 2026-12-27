import type {
  CollectionAfterChangeHook,
  CollectionBeforeDeleteHook,
  NumberFieldSingleValidation,
} from 'payload'

import type { Payment } from '@/payload-types'

export const SHARE_TYPES = { percent: 'Відсоток від суми', fixed: 'Фіксована сума, грн' }

type Split = Partial<Pick<Payment, 'amount' | 'partner' | 'shareType' | 'shareValue'>>

/** How much of a client's payment goes to the person who did the work. The agency keeps the rest. */
export const partnerShare = ({ amount, partner, shareType, shareValue }: Split) => {
  if (!partner || !shareValue) return 0
  if (shareType === 'fixed') return shareValue
  return Math.round((amount || 0) * shareValue) / 100
}

export const validateShare: NumberFieldSingleValidation = (value, { data }) => {
  const { amount, partner, shareType } = data as Split
  if (!partner) return true
  if (!value || value < 0) return 'Вкажіть частку виконавця'
  if (!amount) return 'Спершу вкажіть суму, яку платить клієнт'
  if (shareType === 'percent' && value > 100) return 'Не більше 100 %'
  if (shareType === 'fixed' && value > amount) return 'Частка більша за суму платежу'
  return true
}

/** Once the client has paid, adds what the agency owes the performer to the expenses. */
export const syncShare: CollectionAfterChangeHook<Payment> = async ({ doc, req }) => {
  const { payload } = req
  const { docs } = await payload.find({
    collection: 'expenses',
    where: { payment: { equals: doc.id } },
    depth: 0,
    limit: 1,
    req,
  })
  const payout = docs[0]
  // Money that was already handed over stays in the books
  if (payout?.status === 'paid') return doc

  const amount = doc.status === 'paid' ? partnerShare(doc) : 0
  if (!amount) {
    if (payout) await payload.delete({ collection: 'expenses', id: payout.id, req })
    return doc
  }

  const idOf = (value: number | { id: number }) => (typeof value === 'object' ? value.id : value)
  const data = {
    title: `Частка: ${doc.service}`,
    kind: 'share' as const,
    employee: idOf(doc.partner!),
    client: idOf(doc.client),
    amount,
  }
  if (payout) {
    await payload.update({ collection: 'expenses', id: payout.id, data, req })
  } else {
    await payload.create({
      collection: 'expenses',
      data: { ...data, payment: doc.id, dueDate: doc.paidAt!, status: 'unpaid' },
      req,
    })
  }
  return doc
}

export const deleteShare: CollectionBeforeDeleteHook = async ({ id, req }) => {
  await req.payload.delete({
    collection: 'expenses',
    where: { payment: { equals: id }, status: { not_equals: 'paid' } },
    req,
  })
}
