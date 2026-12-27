import type { CollectionConfig } from 'payload'

import { authenticated } from '../access/authenticated'

/** What was written in the clients' Telegram groups since each group was linked. */
export const ChatMessages: CollectionConfig = {
  slug: 'chat-messages',
  labels: { singular: 'Повідомлення з чату', plural: 'Повідомлення з чатів' },
  access: {
    create: () => false,
    delete: () => false,
    read: authenticated,
    update: () => false,
  },
  // Shown on the client's page instead
  admin: { hidden: true },
  indexes: [{ fields: ['chatId', 'messageId'], unique: true }],
  fields: [
    { name: 'client', type: 'relationship', relationTo: 'clients', required: true },
    { name: 'chatId', type: 'text', required: true },
    { name: 'messageId', type: 'text', required: true },
    { name: 'author', type: 'text', required: true },
    {
      name: 'side',
      type: 'select',
      required: true,
      options: ['client', 'team', 'bot'],
    },
    { name: 'text', type: 'textarea', required: true },
    { name: 'sentAt', type: 'date', required: true, index: true },
  ],
}
