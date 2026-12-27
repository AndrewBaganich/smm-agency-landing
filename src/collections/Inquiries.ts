import type { CollectionConfig } from 'payload'

import { admin } from '../access/admin'
import { isOffice, office } from '../access/authenticated'
import { inquiriesCron } from '../inquiries/cron'
import { createClient } from '../inquiries/client'
import { CHANNELS, INQUIRY_STATUSES } from '../inquiries/statuses'
import { submitInquiry } from '../inquiries/submit'
import { dayToISO, kyivDay } from '../payments/dates'
import { toOptions } from '../payments/statuses'
import { refreshAlert } from '../inquiries/telegram'
import { afterResponse } from '../utilities/afterResponse'

export const Inquiries: CollectionConfig = {
  slug: 'inquiries',
  labels: { singular: 'Заявка', plural: 'Заявки' },
  access: {
    // The site form adds its own through the submit endpoint, people add the rest by hand
    create: office,
    delete: admin,
    read: office,
    update: office,
  },
  admin: {
    defaultColumns: ['name', 'status', 'owner', 'channel', 'nextStepAt', 'createdAt'],
    components: { beforeListTable: ['@/inquiries/Pipeline#Pipeline'] },
    group: 'CRM',
    hidden: ({ user }) => !isOffice(user),
    useAsTitle: 'name',
  },
  endpoints: [submitInquiry, inquiriesCron, createClient],
  hooks: {
    beforeChange: [
      ({ data }) => {
        if (data.nextStepAt) data.nextStepAt = dayToISO(kyivDay(data.nextStepAt))
        return data
      },
    ],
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
    { name: 'phone', label: 'Телефон', type: 'text' },
    { name: 'contact', label: 'Instagram, Telegram або пошта', type: 'text' },
    { name: 'message', label: 'Повідомлення', type: 'textarea' },
    { name: 'budget', label: 'Можлива сума на місяць, грн', type: 'number', min: 0 },
    { name: 'nextStep', label: 'Наступний крок', type: 'text' },
    {
      name: 'nextStepAt',
      label: 'Коли',
      type: 'date',
      index: true,
      admin: {
        date: { pickerAppearance: 'dayOnly', displayFormat: 'dd.MM.yyyy' },
        description: 'Цього дня крок з’явиться в ранковому підсумку команди.',
      },
    },
    { name: 'notes', label: 'Нотатки', type: 'textarea' },
    {
      name: 'status',
      label: 'Статус',
      type: 'select',
      required: true,
      defaultValue: 'new',
      index: true,
      options: toOptions(INQUIRY_STATUSES),
      admin: { position: 'sidebar' },
    },
    {
      name: 'createClient',
      type: 'ui',
      admin: {
        position: 'sidebar',
        components: { Field: '@/inquiries/ClientButton#ClientButton' },
      },
    },
    { name: 'owner', label: 'Відповідальний', type: 'text', admin: { position: 'sidebar' } },
    {
      name: 'channel',
      label: 'Звідки',
      type: 'select',
      required: true,
      // The form sets "site" itself, so what people add by hand is not announced as a site request
      defaultValue: 'instagram',
      options: toOptions(CHANNELS),
      admin: { position: 'sidebar' },
    },
    {
      name: 'source',
      label: 'Сторінка',
      type: 'text',
      admin: {
        position: 'sidebar',
        readOnly: true,
        condition: (data) => Boolean(data?.source),
      },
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
    // The login that took the request in the app
    { name: 'takenBy', type: 'relationship', relationTo: 'users', admin: { hidden: true } },
    { name: 'telegramMessageId', type: 'text', admin: { hidden: true } },
    { name: 'telegramChatId', type: 'text', admin: { hidden: true } },
    { name: 'alertClaimedAt', type: 'date', admin: { hidden: true } },
    { name: 'remindedAt', type: 'date', admin: { hidden: true } },
    { name: 'ipHash', type: 'text', index: true, admin: { hidden: true } },
  ],
}
