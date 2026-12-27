import type { CollectionConfig } from 'payload'

import { APIError } from 'payload'

import { admin, adminField } from '../access/admin'
import { authenticated } from '../access/authenticated'
import { markAnswered, replyToClient } from '../chat/endpoints'
import { createGroupLink, unlinkGroup } from '../clients/endpoints'

export const Clients: CollectionConfig = {
  slug: 'clients',
  labels: { singular: 'Клієнт', plural: 'Клієнти' },
  access: { create: admin, delete: admin, read: authenticated, update: admin },
  admin: {
    defaultColumns: ['name', 'waitingSince', 'manager', 'status', 'contact'],
    group: 'CRM',
    useAsTitle: 'name',
  },
  endpoints: [createGroupLink, unlinkGroup, replyToClient, markAnswered],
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
      async ({ id, req }) => {
        await req.payload.delete({
          collection: 'chat-messages',
          where: { client: { equals: id } },
          req,
        })
      },
    ],
  },
  fields: [
    { name: 'name', label: 'Назва', type: 'text', required: true },
    {
      name: 'chat',
      type: 'ui',
      admin: { components: { Field: '@/chat/ClientChat#ClientChat' } },
    },
    { name: 'contact', label: 'Контактна особа', type: 'text' },
    { name: 'phone', label: 'Телефон', type: 'text' },
    { name: 'links', label: 'Instagram та інші сторінки', type: 'textarea' },
    { name: 'manager', label: 'SMM-спеціаліст', type: 'relationship', relationTo: 'team' },
    {
      name: 'inquiry',
      label: 'Заявка',
      type: 'relationship',
      relationTo: 'inquiries',
      unique: true,
    },
    { name: 'services', label: 'Послуги та умови', type: 'textarea' },
    { name: 'notes', label: 'Нотатки', type: 'textarea' },
    {
      name: 'tasks',
      label: 'Задачі',
      type: 'join',
      collection: 'tasks',
      on: 'client',
      admin: { defaultColumns: ['title', 'assignee', 'dueDate', 'status'] },
    },
    {
      name: 'payments',
      label: 'Платежі',
      type: 'join',
      collection: 'payments',
      on: 'client',
      access: { read: adminField },
      admin: { defaultColumns: ['service', 'amount', 'dueDate', 'status'] },
    },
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
      defaultValue: true,
      admin: {
        position: 'sidebar',
        description: 'Суму побачать усі учасники групи клієнта та групи команди.',
      },
    },
    {
      name: 'waitingSince',
      label: 'Чекає на відповідь',
      type: 'date',
      index: true,
      access: { create: () => false, update: () => false },
      admin: {
        position: 'sidebar',
        readOnly: true,
        condition: (data) => Boolean(data?.waitingSince),
        date: { pickerAppearance: 'dayAndTime', displayFormat: 'dd.MM.yyyy HH:mm' },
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
