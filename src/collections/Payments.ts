import type { CollectionConfig } from 'payload'

import { admin } from '../access/admin'
import { paymentsPreviewCron, paymentsSendCron } from '../payments/cron'
import { dayToISO, kyivDay } from '../payments/dates'
import { sendTest } from '../payments/test'
import { PAYMENT_STATUSES, toOptions } from '../payments/statuses'

export const Payments: CollectionConfig = {
  slug: 'payments',
  labels: { singular: 'Платіж', plural: 'Платежі' },
  access: { create: admin, delete: admin, read: admin, update: admin },
  admin: {
    defaultColumns: ['service', 'client', 'amount', 'dueDate', 'status'],
    useAsTitle: 'service',
    group: 'CRM',
    hidden: ({ user }) => user?.role !== 'admin',
  },
  defaultSort: 'dueDate',
  endpoints: [paymentsPreviewCron, paymentsSendCron, sendTest],
  hooks: {
    beforeChange: [
      ({ data, operation, originalDoc }) => {
        if (data.dueDate) {
          const day = kyivDay(data.dueDate)
          const moved = !originalDoc?.dueDate || kyivDay(originalDoc.dueDate) !== day

          data.dueDate = dayToISO(day)
          // Remembers the 31st, so that a short February does not move all later payments
          if (moved && !(operation === 'create' && data.repeatDay))
            data.repeatDay = Number(day.slice(8))
        }

        if (data.status === 'paid') {
          data.paidAt = data.paidAt || originalDoc?.paidAt || new Date().toISOString()
        } else if (data.status) {
          data.paidAt = null
        }
        return data
      },
    ],
    beforeDelete: [
      async ({ id, req }) => {
        await req.payload.delete({
          collection: 'reminders',
          where: { payment: { equals: id } },
          req,
        })
      },
    ],
  },
  fields: [
    {
      name: 'client',
      label: 'Клієнт',
      type: 'relationship',
      relationTo: 'clients',
      required: true,
    },
    {
      name: 'service',
      label: 'Послуга',
      type: 'text',
      required: true,
      admin: { description: 'Клієнт побачить цю назву в нагадуванні.' },
    },
    { name: 'amount', label: 'Сума, грн', type: 'number', min: 0 },
    {
      name: 'dueDate',
      label: 'Оплатити до',
      type: 'date',
      required: true,
      index: true,
      admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'dd.MM.yyyy' } },
    },
    {
      name: 'status',
      label: 'Статус',
      type: 'select',
      required: true,
      defaultValue: 'unpaid',
      index: true,
      options: toOptions(PAYMENT_STATUSES),
      admin: { position: 'sidebar' },
    },
    {
      name: 'repeat',
      label: 'Повторювати щомісяця',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        description:
          'Наступний платіж створиться сам у день оплати. Щоб зупинити, зніміть позначку в останньому платежі.',
      },
    },
    {
      name: 'paidAt',
      label: 'Дата оплати',
      type: 'date',
      admin: {
        position: 'sidebar',
        readOnly: true,
        condition: (data) => data?.status === 'paid',
      },
    },
    {
      name: 'testMessage',
      type: 'ui',
      admin: { position: 'sidebar', components: { Field: '@/payments/TestButton#TestButton' } },
    },
    { name: 'repeatDay', type: 'number', admin: { hidden: true } },
    { name: 'repeatedAt', type: 'date', admin: { hidden: true } },
  ],
}
