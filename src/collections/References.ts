import type { Access, CollectionConfig } from 'payload'

import { sql } from '@payloadcms/db-postgres'
import { APIError } from 'payload'
import path from 'path'
import { fileURLToPath } from 'url'

import type { User } from '@/payload-types'

import { adminUsers, canOpenAdmin } from '../access/authenticated'
import { ownShoots } from '../specialists/scope'

const dirname = path.dirname(fileURLToPath(import.meta.url))

const MB = 1024 * 1024
const MAX_FILE_MB = 100
// The site's own images share this storage. On Vercel's free plan, going over 1 GB would take them
// offline for a month, so references stop well before that.
const MAX_TOTAL_MB = 600

/** People see the references of their own shoots only. */
const read: Access = async ({ req: { payload, user } }) => {
  if (canOpenAdmin(user)) return true
  if (!user) return false

  const { docs } = await payload.find({
    collection: 'shoots',
    where: ownShoots(user as User),
    depth: 0,
    pagination: false,
    select: { references: true },
  })
  const ids = docs.flatMap(({ references }) => (references || []) as number[])
  return { id: { in: ids.length ? ids : [0] } }
}

/** Photos and videos that show a photographer what a shoot should look like. */
export const References: CollectionConfig = {
  slug: 'references',
  labels: { singular: 'Референс', plural: 'Референси' },
  access: { create: adminUsers, delete: adminUsers, read, update: adminUsers },
  admin: {
    group: 'CRM',
    description: `Фото (JPEG, PNG, WebP, GIF) або відео (MP4, MOV, WebM) до ${MAX_FILE_MB} МБ.`,
  },
  hooks: {
    beforeOperation: [
      async ({ operation, req }) => {
        if ((operation !== 'create' && operation !== 'update') || !req.file) return
        const refuse = (message: string) => new APIError(message, 400, null, true)

        if (req.file.size > MAX_FILE_MB * MB) {
          throw refuse(`Файл більший за ${MAX_FILE_MB} МБ. Додайте посилання в деталі зйомки.`)
        }
        const { rows } = await req.payload.db.drizzle.execute(
          sql`SELECT coalesce(sum("filesize"), 0) AS "total" FROM "references"`,
        )
        if (Number(rows[0].total) + req.file.size > MAX_TOTAL_MB * MB) {
          throw refuse('Місце для референсів закінчилося. Видаліть старі файли в «Референси».')
        }
      },
    ],
  },
  fields: [{ name: 'caption', label: 'Підпис', type: 'text' }],
  upload: {
    // Used only without Vercel Blob. Not in public/, because these files are for the team.
    staticDir: path.resolve(dirname, '../../uploads/references'),
    crop: false,
    focalPoint: false,
    mimeTypes: [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
      'video/mp4',
      'video/quicktime',
      'video/webm',
    ],
    modifyResponseHeaders: ({ headers }) => {
      headers.set('Cache-Control', 'private, max-age=86400')
      return headers
    },
  },
}
