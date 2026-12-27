import type { CollectionConfig } from 'payload'

import { admin } from '../access/admin'
import { keepDates } from '../payments/monthly'
import { PAYMENT_STATUSES, toOptions } from '../payments/statuses'

const KINDS = {
  salary: 'Зарплата',
  tax: 'Податки',
  ads: 'Реклама',
  props: 'Реквізит',
  travel: 'Дорога',
  share: 'Частка виконавця',
  tools: 'Сервіси та програми',
  other: 'Інше',
}

/** Money that one person receives. */
const forPerson = (kind?: string) => kind === 'salary' || kind === 'share'

/** Payroll, taxes and other costs. Only admins see them, and the bot never mentions them. */
export const Expenses: CollectionConfig = {
  slug: 'expenses',
  labels: { singular: 'Витрата', plural: 'Витрати й зарплати' },
  access: { create: admin, delete: admin, read: admin, update: admin },
  admin: {
    defaultColumns: ['title', 'kind', 'employee', 'amount', 'dueDate', 'status'],
    group: 'CRM',
    hidden: ({ user }) => user?.role !== 'admin',
    useAsTitle: 'title',
  },
  defaultSort: 'dueDate',
  hooks: { beforeChange: [keepDates] },
  fields: [
    { name: 'title', label: 'Назва', type: 'text', required: true },
    {
      name: 'kind',
      label: 'Вид',
      type: 'select',
      required: true,
      index: true,
      options: toOptions(KINDS),
    },
    {
      name: 'employee',
      label: 'Працівник',
      type: 'relationship',
      relationTo: 'team',
      admin: { condition: (data) => forPerson(data?.kind) },
      validate: (value: unknown, { data }: { data: { kind?: string } }) =>
        !forPerson(data?.kind) || Boolean(value) || 'Виберіть працівника',
    },
    { name: 'amount', label: 'Сума, грн', type: 'number', min: 0, required: true },
    {
      name: 'dueDate',
      label: 'Сплатити до',
      type: 'date',
      required: true,
      index: true,
      admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'dd.MM.yyyy' } },
    },
    {
      name: 'client',
      label: 'Клієнт',
      type: 'relationship',
      relationTo: 'clients',
      admin: { description: 'Якщо витрата стосується одного клієнта.' },
    },
    { name: 'notes', label: 'Нотатки', type: 'textarea' },
    {
      name: 'status',
      label: 'Статус',
      type: 'select',
      required: true,
      defaultValue: 'unpaid',
      index: true,
      options: toOptions({ ...PAYMENT_STATUSES, unpaid: 'Не сплачено', paid: 'Сплачено' }),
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
          'Наступна витрата створиться сама в день оплати. Щоб зупинити, зніміть позначку в останній.',
      },
    },
    {
      name: 'paidAt',
      label: 'Коли сплачено',
      type: 'date',
      admin: {
        position: 'sidebar',
        readOnly: true,
        condition: (data) => data?.status === 'paid',
      },
    },
    // The client's payment that this share comes from
    {
      name: 'payment',
      type: 'relationship',
      relationTo: 'payments',
      unique: true,
      admin: { hidden: true },
    },
    { name: 'repeatDay', type: 'number', admin: { hidden: true } },
    { name: 'repeatedAt', type: 'date', admin: { hidden: true } },
  ],
}
