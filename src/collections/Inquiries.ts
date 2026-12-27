import type { CollectionConfig } from 'payload'

import { admin } from '../access/admin'
import { authenticated } from '../access/authenticated'
import { inquiriesCron } from '../inquiries/cron'
import { INQUIRY_STATUSES } from '../inquiries/statuses'
import { submitInquiry } from '../inquiries/submit'
import { refreshAlert } from '../inquiries/telegram'
import { afterResponse } from '../utilities/afterResponse'

export const Inquiries: CollectionConfig = {
  slug: 'inquiries',
  labels: { singular: 'Заявка', plural: 'Заявки' },
  access: {
    // Inquiries come only from the site form, through the submit endpoint
    create: () => false,
    delete: admin,
    read: authenticated,
    update: authenticated,
  },
  admin: {
    defaultColumns: ['name', 'phone', 'status', 'owner', 'source', 'createdAt'],
    useAsTitle: 'name',
  },
  endpoints: [submitInquiry, inquiriesCron],
  hooks: {
    afterChange: [
      ({ doc, previousDoc, operation, req }) => {
        const changed = doc.status !== previousDoc?.status || doc.owner !== previousDoc?.owner

        if (operation === 'update' && changed && doc.telegramMessageId) {
          afterResponse(req.payload, () => refreshAlert(doc))
        }
        return doc
      },
    ],
  },
  fields: [
    { name: 'name', label: 'Ім’я', type: 'text', required: true },
    { name: 'phone', label: 'Телефон', type: 'text', required: true },
    { name: 'message', label: 'Повідомлення', type: 'textarea' },
    {
      name: 'status',
      label: 'Статус',
      type: 'select',
      required: true,
      defaultValue: 'new',
      index: true,
      options: Object.entries(INQUIRY_STATUSES).map(([value, label]) => ({ label, value })),
      admin: { position: 'sidebar' },
    },
    { name: 'owner', label: 'Відповідальний', type: 'text', admin: { position: 'sidebar' } },
    {
      name: 'source',
      label: 'Сторінка',
      type: 'text',
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      name: 'alertError',
      label: 'Помилка Telegram',
      type: 'text',
      admin: {
        position: 'sidebar',
        readOnly: true,
        condition: (data) => Boolean(data?.alertError),
      },
    },
    { name: 'telegramMessageId', type: 'text', admin: { hidden: true } },
    { name: 'telegramChatId', type: 'text', admin: { hidden: true } },
    { name: 'alertClaimedAt', type: 'date', admin: { hidden: true } },
    { name: 'remindedAt', type: 'date', admin: { hidden: true } },
    { name: 'ipHash', type: 'text', index: true, admin: { hidden: true } },
  ],
}
