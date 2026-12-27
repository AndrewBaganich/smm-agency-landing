import type { CollectionConfig } from 'payload'

import { isOffice, office } from '../access/authenticated'
import { REMINDER_STATUSES, toOptions } from '../payments/statuses'

/** One row for each reminder to a client group: planned, shown to the team, then sent or not. */
export const Reminders: CollectionConfig = {
  slug: 'reminders',
  labels: { singular: 'Нагадування', plural: 'Нагадування' },
  access: { create: () => false, delete: () => false, read: office, update: () => false },
  admin: {
    defaultColumns: ['sendOn', 'payment', 'status', 'error'],
    useAsTitle: 'sendOn',
    group: 'CRM',
    hidden: ({ user }) => !isOffice(user),
  },
  defaultSort: '-sendOn',
  // Keeps two runs at once from planning the same reminder twice
  indexes: [{ fields: ['payment', 'sendOn'], unique: true }],
  fields: [
    {
      name: 'payment',
      label: 'Платіж',
      type: 'relationship',
      relationTo: 'payments',
      required: true,
    },
    { name: 'sendOn', label: 'День', type: 'text', required: true, index: true },
    { name: 'daysAfterDue', label: 'Днів після дати оплати', type: 'number', required: true },
    {
      name: 'status',
      label: 'Статус',
      type: 'select',
      required: true,
      defaultValue: 'planned',
      options: toOptions(REMINDER_STATUSES),
    },
    { name: 'decidedBy', label: 'Хто вирішив', type: 'text' },
    { name: 'sentAt', label: 'Час надсилання', type: 'date' },
    { name: 'error', label: 'Помилка Telegram', type: 'text' },
    { name: 'previewMessageId', type: 'text', admin: { hidden: true } },
    { name: 'previewChatId', type: 'text', admin: { hidden: true } },
    { name: 'previewClaimedAt', type: 'date', admin: { hidden: true } },
  ],
}
