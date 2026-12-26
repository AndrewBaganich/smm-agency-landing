import config from '@payload-config'
import { getPayload } from 'payload'

import { CONTACT_FORM_TITLE } from '@/utilities/site'

// Creates the site's contact form if it is missing. Safe to run repeatedly.
const payload = await getPayload({ config })

const existing = await payload.find({
  collection: 'forms',
  where: { title: { equals: CONTACT_FORM_TITLE } },
  limit: 1,
})

if (existing.docs.length === 0) {
  await payload.create({
    collection: 'forms',
    data: {
      title: CONTACT_FORM_TITLE,
      fields: [
        { blockType: 'text', name: 'name', label: 'Ім’я', required: true },
        { blockType: 'text', name: 'phone', label: 'Телефон', required: true },
        { blockType: 'textarea', name: 'message', label: 'Про ваш проєкт' },
      ],
      submitButtonLabel: 'Надіслати заявку',
      confirmationType: 'message',
      confirmationMessage: {
        root: {
          type: 'root',
          version: 1,
          direction: 'ltr',
          format: '',
          indent: 0,
          children: [
            {
              type: 'paragraph',
              version: 1,
              children: [{ type: 'text', version: 1, text: 'Дякуємо за заявку!' }],
            },
          ],
        },
      },
    },
  })
  payload.logger.info('Contact form created')
} else {
  payload.logger.info('Contact form already exists')
}

process.exit(0)
