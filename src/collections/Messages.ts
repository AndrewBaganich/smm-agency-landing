import type { CollectionConfig } from 'payload'

import { admin } from '../access/admin'
import { sendMessage } from '../messages/send'

export const Messages: CollectionConfig = {
  slug: 'messages',
  labels: { singular: 'Повідомлення клієнтам', plural: 'Повідомлення клієнтам' },
  access: {
    create: admin,
    delete: admin,
    read: admin,
    // What clients have already received stays as it was
    update: ({ req: { user } }) => user?.role === 'admin' && { status: { equals: 'draft' } },
  },
  admin: {
    defaultColumns: ['title', 'status', 'sentAt'],
    group: 'CRM',
    hidden: ({ user }) => user?.role !== 'admin',
    useAsTitle: 'title',
  },
  defaultSort: '-createdAt',
  endpoints: [sendMessage],
  fields: [
    {
      name: 'title',
      label: 'Назва',
      type: 'text',
      required: true,
      admin: { description: 'Лише для команди, клієнти її не побачать.' },
    },
    {
      name: 'text',
      label: 'Текст для клієнтів',
      type: 'textarea',
      required: true,
      maxLength: 4000,
    },
    { name: 'toAll', label: 'Усім активним клієнтам', type: 'checkbox', defaultValue: false },
    {
      name: 'clients',
      label: 'Клієнти',
      type: 'relationship',
      relationTo: 'clients',
      hasMany: true,
      admin: { condition: (data) => !data?.toAll },
    },
    {
      name: 'report',
      label: 'Кому надіслано',
      type: 'textarea',
      access: { create: () => false, update: () => false },
      admin: { readOnly: true, condition: (data) => Boolean(data?.report) },
    },
    {
      name: 'status',
      label: 'Статус',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      options: [
        { label: 'Чернетка', value: 'draft' },
        { label: 'Надіслано', value: 'sent' },
      ],
      access: { create: () => false, update: () => false },
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      name: 'sentAt',
      label: 'Коли надіслано',
      type: 'date',
      access: { create: () => false, update: () => false },
      admin: {
        position: 'sidebar',
        readOnly: true,
        condition: (data) => Boolean(data?.sentAt),
        date: { pickerAppearance: 'dayAndTime', displayFormat: 'dd.MM.yyyy HH:mm' },
      },
    },
    {
      name: 'sendButton',
      type: 'ui',
      admin: { position: 'sidebar', components: { Field: '@/messages/SendButton#SendButton' } },
    },
  ],
}
