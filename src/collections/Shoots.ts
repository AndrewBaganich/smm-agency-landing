import type { CollectionConfig } from 'payload'

import { admin } from '../access/admin'
import { adminUsers } from '../access/authenticated'
import { shootsCron } from '../shoots/cron'
import { announceShoot } from '../shoots/remind'
import { afterResponse } from '../utilities/afterResponse'

const ids = (people: unknown) =>
  ((people || []) as (number | { id: number })[]).map((person) =>
    typeof person === 'object' ? person.id : person,
  )

export const Shoots: CollectionConfig = {
  slug: 'shoots',
  labels: { singular: 'Зйомка', plural: 'Зйомки' },
  access: { create: adminUsers, delete: admin, read: adminUsers, update: adminUsers },
  admin: {
    defaultColumns: ['title', 'client', 'startsAt', 'people', 'status'],
    group: 'CRM',
    useAsTitle: 'title',
  },
  defaultSort: 'startsAt',
  endpoints: [shootsCron],
  hooks: {
    afterChange: [
      ({ doc, previousDoc, req }) => {
        const moved = previousDoc?.startsAt && previousDoc.startsAt !== doc.startsAt
        const before = moved ? [] : ids(previousDoc?.people)
        const added = ids(doc.people).filter((id) => !before.includes(id))

        if (doc.status === 'planned' && added.length > 0) {
          afterResponse(req.payload, () => announceShoot(req.payload, doc, added))
        }
        return doc
      },
    ],
  },
  fields: [
    { name: 'title', label: 'Що знімаємо', type: 'text', required: true },
    {
      name: 'client',
      label: 'Клієнт',
      type: 'relationship',
      relationTo: 'clients',
      required: true,
    },
    {
      name: 'startsAt',
      label: 'Коли',
      type: 'date',
      required: true,
      index: true,
      admin: {
        date: {
          pickerAppearance: 'dayAndTime',
          displayFormat: 'dd.MM.yyyy HH:mm',
          timeFormat: 'HH:mm',
        },
      },
    },
    { name: 'place', label: 'Де', type: 'text' },
    {
      name: 'people',
      label: 'Хто знімає',
      type: 'relationship',
      relationTo: 'team',
      hasMany: true,
    },
    {
      name: 'notes',
      label: 'Деталі',
      type: 'textarea',
      admin: { description: 'Лише для команди.' },
    },
    {
      name: 'references',
      label: 'Референси (фото й відео)',
      type: 'upload',
      relationTo: 'references',
      hasMany: true,
    },
    {
      name: 'props',
      label: 'Реквізит',
      labels: { singular: 'Предмет', plural: 'Реквізит' },
      type: 'array',
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'name', label: 'Що потрібно', type: 'text', required: true },
            {
              name: 'ready',
              label: 'Готово',
              type: 'checkbox',
              defaultValue: false,
              admin: { style: { alignSelf: 'center' } },
            },
          ],
        },
      ],
    },
    {
      name: 'status',
      label: 'Статус',
      type: 'select',
      required: true,
      defaultValue: 'planned',
      options: [
        { label: 'Заплановано', value: 'planned' },
        { label: 'Відбулася', value: 'done' },
        { label: 'Скасовано', value: 'cancelled' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'remindClient',
      label: 'Нагадати клієнту в Telegram',
      type: 'checkbox',
      defaultValue: true,
      admin: {
        position: 'sidebar',
        description: 'Бот напише в групу клієнта напередодні, близько 15–16 години.',
      },
    },
    // The start time that the reminder was about, so that a moved shoot gets a new one
    { name: 'remindedFor', type: 'date', admin: { hidden: true } },
  ],
}
