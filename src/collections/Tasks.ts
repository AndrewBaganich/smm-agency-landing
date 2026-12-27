import type { CollectionConfig } from 'payload'

import { admin } from '../access/admin'
import { authenticated } from '../access/authenticated'
import { summaryCron } from '../crm/cron'
import { dayToISO, kyivDay } from '../payments/dates'
import { toOptions } from '../payments/statuses'
import { askApproval } from '../tasks/approval'
import { TASK_STATUSES } from '../tasks/statuses'

export const Tasks: CollectionConfig = {
  slug: 'tasks',
  labels: { singular: 'Задача', plural: 'Задачі' },
  access: { create: authenticated, delete: admin, read: authenticated, update: authenticated },
  admin: {
    defaultColumns: ['title', 'client', 'assignee', 'dueDate', 'status'],
    group: 'CRM',
    useAsTitle: 'title',
  },
  defaultSort: 'dueDate',
  endpoints: [summaryCron, askApproval],
  hooks: {
    beforeChange: [
      ({ data }) => {
        if (data.dueDate) data.dueDate = dayToISO(kyivDay(data.dueDate))
        return data
      },
    ],
  },
  fields: [
    { name: 'title', label: 'Що зробити', type: 'text', required: true },
    { name: 'client', label: 'Клієнт', type: 'relationship', relationTo: 'clients' },
    {
      name: 'notes',
      label: 'Деталі',
      type: 'textarea',
      admin: { description: 'Лише для команди.' },
    },
    {
      name: 'clientText',
      label: 'Текст для клієнта',
      type: 'textarea',
      maxLength: 3500,
      admin: { description: 'Наприклад, текст допису, який треба погодити.' },
    },
    { name: 'link', label: 'Посилання на матеріали', type: 'text' },
    {
      name: 'status',
      label: 'Статус',
      type: 'select',
      required: true,
      defaultValue: 'todo',
      index: true,
      options: toOptions(TASK_STATUSES),
      admin: { position: 'sidebar' },
    },
    {
      name: 'assignee',
      label: 'Відповідальний',
      type: 'relationship',
      relationTo: 'team',
      admin: { position: 'sidebar' },
    },
    {
      name: 'dueDate',
      label: 'Зробити до',
      type: 'date',
      index: true,
      admin: {
        position: 'sidebar',
        date: { pickerAppearance: 'dayOnly', displayFormat: 'dd.MM.yyyy' },
      },
    },
    {
      name: 'approval',
      type: 'ui',
      admin: {
        position: 'sidebar',
        condition: (data) => Boolean(data?.client),
        components: { Field: '@/tasks/ApprovalButton#ApprovalButton' },
      },
    },
    { name: 'approvalChatId', type: 'text', admin: { hidden: true } },
    { name: 'approvalMessageId', type: 'text', admin: { hidden: true } },
  ],
}
