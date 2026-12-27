import type { CollectionConfig } from 'payload'

import { admin } from '../access/admin'
import { isOffice, office } from '../access/authenticated'
import { paymentsPreviewCron, paymentsSendCron } from '../payments/cron'
import { keepDates } from '../payments/monthly'
import { deleteShare, SHARE_TYPES, syncShare, validateShare } from '../payments/share'
import { sendTest } from '../payments/test'
import { PAYMENT_STATUSES, toOptions } from '../payments/statuses'

export const Payments: CollectionConfig = {
  slug: 'payments',
  labels: { singular: 'Платіж', plural: 'Платежі' },
  access: { create: office, delete: admin, read: office, update: office },
  admin: {
    defaultColumns: ['service', 'client', 'amount', 'dueDate', 'status'],
    useAsTitle: 'service',
    group: 'CRM',
    hidden: ({ user }) => !isOffice(user),
  },
  defaultSort: 'dueDate',
  endpoints: [paymentsPreviewCron, paymentsSendCron, sendTest],
  hooks: {
    beforeChange: [keepDates],
    afterChange: [syncShare],
    beforeDelete: [
      deleteShare,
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
      type: 'collapsible',
      label: 'Поділ із виконавцем, наприклад із фотографом',
      admin: {
        initCollapsed: true,
        description:
          'Коли клієнт оплатить, частка виконавця з’явиться у витратах. Клієнт цього не бачить.',
      },
      fields: [
        { name: 'partner', label: 'Виконавець', type: 'relationship', relationTo: 'team' },
        {
          name: 'shareType',
          label: 'Як рахувати частку',
          type: 'select',
          defaultValue: 'percent',
          options: toOptions(SHARE_TYPES),
          admin: { condition: (data) => Boolean(data?.partner) },
        },
        {
          name: 'shareValue',
          label: 'Частка виконавця (% або грн)',
          type: 'number',
          min: 0,
          admin: { condition: (data) => Boolean(data?.partner) },
          validate: validateShare,
        },
      ],
    },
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
