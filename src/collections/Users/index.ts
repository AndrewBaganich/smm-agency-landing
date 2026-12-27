import { APIError, type Access, type CollectionConfig } from 'payload'

import { admin, adminField, adminOrSelf } from '../../access/admin'
import { adminUsers, canOpenAdmin } from '../../access/authenticated'

export const MIN_PASSWORD_LENGTH = 8

const staffOrSelf: Access = ({ req: { user } }) =>
  canOpenAdmin(user) || (user ? { id: { equals: user.id } } : false)

export const Users: CollectionConfig = {
  slug: 'users',
  access: {
    admin: adminUsers,
    create: admin,
    delete: admin,
    read: staffOrSelf,
    update: adminOrSelf,
  },
  admin: {
    defaultColumns: ['name', 'email', 'role'],
    useAsTitle: 'name',
  },
  // For "Remember me" in the app. Without it, the login ends when the browser closes.
  auth: {
    tokenExpiration: 30 * 24 * 60 * 60,
    cookies: { sameSite: 'Lax', secure: Boolean(process.env.VERCEL) },
  },
  hooks: {
    beforeValidate: [
      ({ data }) => {
        const password = data?.password
        if (typeof password === 'string' && password && password.length < MIN_PASSWORD_LENGTH) {
          const message = `Пароль має містити щонайменше ${MIN_PASSWORD_LENGTH} символів`
          throw new APIError(message, 400, null, true)
        }
        return data
      },
    ],
    beforeDelete: [
      async ({ id, req }) => {
        await req.payload.delete({
          collection: 'push-subscriptions',
          where: { user: { equals: id } },
          req,
        })
      },
    ],
    beforeChange: [
      // Someone has to be able to manage the others, so the first user is always an admin
      async ({ data, operation, req }) => {
        if (operation === 'create') {
          const { totalDocs } = await req.payload.count({ collection: 'users', req })
          if (totalDocs === 0) data.role = 'admin'
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
    },
    {
      name: 'role',
      label: 'Роль',
      type: 'select',
      required: true,
      defaultValue: 'editor',
      saveToJWT: true,
      access: {
        create: adminField,
        update: adminField,
      },
      options: [
        { label: 'Адміністратор', value: 'admin' },
        { label: 'Редактор', value: 'editor' },
        { label: 'SMM-спеціаліст (лише застосунок)', value: 'specialist' },
        { label: 'Менеджер (заявки та платежі)', value: 'manager' },
      ],
    },
    {
      name: 'member',
      label: 'Хто це в команді',
      type: 'relationship',
      relationTo: 'team',
      access: { create: adminField, update: adminField },
      admin: {
        description:
          'У застосунку людина побачить задачі, зйомки та клієнтів, закріплені за цим працівником.',
      },
    },
  ],
  timestamps: true,
}
