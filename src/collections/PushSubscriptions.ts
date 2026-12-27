import type { CollectionConfig } from 'payload'

/** Phones that receive notifications from the app. Managed only by the app itself. */
export const PushSubscriptions: CollectionConfig = {
  slug: 'push-subscriptions',
  access: {
    create: () => false,
    delete: () => false,
    read: () => false,
    update: () => false,
  },
  admin: { hidden: true },
  fields: [
    { name: 'user', type: 'relationship', relationTo: 'users', required: true },
    { name: 'endpoint', type: 'text', required: true, unique: true },
    { name: 'p256dh', type: 'text', required: true },
    { name: 'auth', type: 'text', required: true },
  ],
}
