import type { CollectionConfig } from 'payload'

import { APIError } from 'payload'

import { admin, adminField } from '../access/admin'
import { adminUsers, office } from '../access/authenticated'
import { createGroupLink, unlinkGroup } from '../clients/endpoints'

export const Clients: CollectionConfig = {
  slug: 'clients',
  labels: { singular: 'Клієнт', plural: 'Клієнти' },
  access: { create: office, delete: admin, read: adminUsers, update: office },
  admin: {
    defaultColumns: ['name', 'telegramChatTitle', 'manager', 'status', 'contact'],
    group: 'CRM',
    useAsTitle: 'name',
  },
  endpoints: [createGroupLink, unlinkGroup],
  hooks: {
    beforeDelete: [
      async ({ id, req }) => {
        const where = { client: { equals: id } }
        const payments = await req.payload.count({ collection: 'payments', where, req })
        const shoots = await req.payload.count({ collection: 'shoots', where, req })
        if (payments.totalDocs + shoots.totalDocs > 0) {
          throw new APIError(
            'У клієнта є платежі або зйомки. Змініть статус на «Завершено» замість видалення.',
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
      name: 'shoots',
      label: 'Зйомки',
      type: 'join',
      collection: 'shoots',
      on: 'client',
      admin: { defaultColumns: ['title', 'startsAt', 'people', 'status'] },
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
      name: 'planDay',
      label: 'Контент-план щотижня',
      type: 'select',
      options: [
        { label: 'Понеділок', value: '1' },
        { label: 'Вівторок', value: '2' },
        { label: 'Середа', value: '3' },
        { label: 'Четвер', value: '4' },
        { label: 'П’ятниця', value: '5' },
      ],
      admin: {
        position: 'sidebar',
        description:
          'Цього дня SMM-спеціаліст отримає задачу скласти план на наступний тиждень, і бот нагадає в групі команди.',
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
