import type { CollectionConfig } from 'payload'

import { APIError } from 'payload'

import { admin } from '../access/admin'
import { authenticated } from '../access/authenticated'
import { createGroupLink, unlinkGroup } from '../clients/endpoints'

export const Clients: CollectionConfig = {
  slug: 'clients',
  labels: { singular: 'Клієнт', plural: 'Клієнти' },
  access: { create: admin, delete: admin, read: authenticated, update: admin },
  admin: {
    defaultColumns: ['name', 'contact', 'manager', 'status', 'telegramChatTitle'],
    useAsTitle: 'name',
  },
  endpoints: [createGroupLink, unlinkGroup],
  hooks: {
    beforeDelete: [
      async ({ id, req }) => {
        const { totalDocs } = await req.payload.count({
          collection: 'payments',
          where: { client: { equals: id } },
          req,
        })
        if (totalDocs > 0) {
          throw new APIError(
            'У клієнта є платежі. Змініть статус на «Завершено» замість видалення.',
            400,
            null,
            true,
          )
        }
      },
    ],
  },
  fields: [
    { name: 'name', label: 'Назва', type: 'text', required: true },
    { name: 'contact', label: 'Контактна особа', type: 'text' },
    { name: 'phone', label: 'Телефон', type: 'text' },
    { name: 'manager', label: 'SMM-спеціаліст', type: 'relationship', relationTo: 'team' },
    { name: 'inquiry', label: 'Заявка з сайту', type: 'relationship', relationTo: 'inquiries' },
    { name: 'notes', label: 'Нотатки', type: 'textarea' },
    {
      name: 'status',
      label: 'Статус',
      type: 'select',
      required: true,
      defaultValue: 'active',
      options: [
        { label: 'Активний', value: 'active' },
        { label: 'На паузі', value: 'paused' },
        { label: 'Завершено', value: 'finished' },
      ],
      admin: {
        position: 'sidebar',
        description: 'Нагадування надходять лише активним клієнтам.',
      },
    },
    {
      name: 'showAmount',
      label: 'Показувати суму в Telegram',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        description: 'Суму побачать усі учасники групи клієнта та групи команди.',
      },
    },
    {
      name: 'groupLink',
      type: 'ui',
      admin: { position: 'sidebar', components: { Field: '@/clients/GroupLink#GroupLink' } },
    },
    // The group changes only through the one-time link, so nobody can mistype an ID
    {
      name: 'telegramChatTitle',
      label: 'Група Telegram',
      type: 'text',
      access: { create: () => false, update: () => false },
      admin: { hidden: true },
    },
    {
      name: 'telegramChatId',
      type: 'text',
      unique: true,
      access: { create: () => false, update: () => false },
      admin: { hidden: true },
    },
    {
      name: 'linkCode',
      type: 'text',
      unique: true,
      access: { create: () => false, read: () => false, update: () => false },
      admin: { hidden: true },
    },
    {
      name: 'linkExpiresAt',
      type: 'date',
      access: { create: () => false, read: () => false, update: () => false },
      admin: { hidden: true },
    },
  ],
}
