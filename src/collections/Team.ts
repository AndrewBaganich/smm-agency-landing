import { revalidateSite, revalidateSiteAfterDelete } from '../hooks/revalidateSite'
import type { CollectionConfig } from 'payload'

import { adminUsers } from '../access/authenticated'

export const Team: CollectionConfig = {
  slug: 'team',
  // Managers choose a client's specialist from this list
  access: { read: adminUsers },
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
  ],
}
