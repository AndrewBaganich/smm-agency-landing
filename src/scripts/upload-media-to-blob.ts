import config from '@payload-config'
import { put } from '@vercel/blob'
import { readFile } from 'fs/promises'
import path from 'path'
import { getPayload } from 'payload'

// Copies the images already in public/media to Vercel Blob under the same names.
// Safe to run repeatedly. Without BLOB_READ_WRITE_TOKEN it only checks the files.
const token = process.env.BLOB_READ_WRITE_TOKEN
const payload = await getPayload({ config })
const media = await payload.find({ collection: 'media', pagination: false, depth: 0 })

let found = 0
const missing: string[] = []

for (const doc of media.docs) {
  const files = [doc, ...Object.values(doc.sizes || {})]

  for (const { filename, mimeType } of files) {
    if (!filename) continue

    let buffer: Buffer
    try {
      buffer = await readFile(path.resolve(process.cwd(), 'public/media', filename))
    } catch {
      missing.push(filename)
      continue
    }

    if (token) {
      await put(filename, buffer, {
        access: 'public',
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: mimeType || undefined,
        token,
      })
    }
    found++
  }
}

payload.logger.info(`${token ? 'Uploaded' : 'No token, would upload'}: ${found} files`)
if (missing.length) payload.logger.warn(`Missing locally: ${missing.join(', ')}`)

process.exit(missing.length ? 1 : 0)
