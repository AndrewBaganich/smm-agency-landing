import { revalidateSite, revalidateSiteAfterDelete } from '../hooks/revalidateSite'
import { createTeamLink } from '../team/link'
import type { CollectionConfig } from 'payload'

export const Team: CollectionConfig = {
  slug: 'team',
  endpoints: [createTeamLink],
  admin: {
    useAsTitle: 'name',
  },
  hooks: {
    afterChange: [revalidateSite],
    afterDelete: [revalidateSiteAfterDelete],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'position',
      type: 'text',
      required: true,
    },
    {
      name: 'specialty',
      label: 'Напрям',
      type: 'select',
      options: [
        { label: 'Фотограф', value: 'photographer' },
        { label: 'Графічний дизайнер', value: 'designer' },
        { label: 'SMM-менеджер', value: 'smm' },
        { label: 'Відеограф', value: 'videographer' },
        { label: 'Таргетолог', value: 'targeting' },
      ],
    },
    {
      name: 'bio',
      label: 'Про себе',
      type: 'textarea',
    },
    {
      name: 'works',
      label: 'Портфоліо (роботи)',
      type: 'upload',
      relationTo: 'media',
      hasMany: true,
    },
    {
      name: 'photo',
      type: 'upload',
      relationTo: 'media',
      required: true,
    },
    {
      name: 'instagramUrl',
      type: 'text',
    },
    {
      name: 'featured',
      type: 'checkbox',
      defaultValue: true,
    },
    {
      name: 'telegramLinked',
      label: 'Отримує нагадування в Telegram',
      type: 'checkbox',
      defaultValue: false,
      access: { create: () => false, update: () => false },
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      name: 'telegramLink',
      type: 'ui',
      admin: {
        position: 'sidebar',
        components: { Field: '@/team/TelegramLink#TelegramLink' },
      },
    },
    // Hidden from every normal read, because the site's pages load team members
    { name: 'telegramChatId', type: 'text', hidden: true, index: true },
    { name: 'linkCode', type: 'text', hidden: true, unique: true },
    { name: 'linkExpiresAt', type: 'date', hidden: true },
  ],
}
