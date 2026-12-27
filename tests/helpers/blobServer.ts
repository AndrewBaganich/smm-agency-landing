import { randomBytes } from 'crypto'
import { createServer, type IncomingMessage } from 'http'

const PORT = 4000
export const blobURL = `http://localhost:${PORT}`

const read = async (req: IncomingMessage) => {
  const parts: Buffer[] = []
  for await (const part of req) parts.push(part as Buffer)
  return Buffer.concat(parts)
}

/** The upload token that the site gives to a browser holds the limits as plain JSON. */
const tokenOptions = (authorization = '') => {
  const encoded = authorization.match(/vercel_blob_client_[^_]+_(.+)$/)?.[1]
  if (!encoded) return null
  const [, options] = Buffer.from(encoded, 'base64').toString().split('.')
  return JSON.parse(Buffer.from(options, 'base64').toString()) as { addRandomSuffix?: boolean }
}

/** A stand-in for Vercel Blob that keeps files in memory. */
export const startBlobServer = async () => {
  const files = new Map<string, { data: Buffer; type: string; uploadedAt: string }>()
  const uploads: { pathname: string; fromBrowser: boolean }[] = []

  const describe = (pathname: string) => {
    const { data, type, uploadedAt } = files.get(pathname)!
    const url = `${blobURL}/${pathname.split('/').map(encodeURIComponent).join('/')}`
    return {
      url,
      downloadUrl: `${url}?download=1`,
      pathname,
      contentType: type,
      contentDisposition: 'inline',
      cacheControl: 'public, max-age=31536000',
      size: data.length,
      uploadedAt,
      etag: 'test',
    }
  }

  const server = createServer(async (req, res) => {
    const { pathname, searchParams } = new URL(req.url!, blobURL)
    const json = (body: object, status = 200) => {
      res.writeHead(status, { 'content-type': 'application/json' })
      res.end(JSON.stringify(body))
    }
    res.setHeader('access-control-allow-origin', '*')
    res.setHeader('access-control-allow-headers', '*')
    res.setHeader('access-control-allow-methods', '*')
    if (req.method === 'OPTIONS') return res.writeHead(204).end()

    if (req.method === 'PUT') {
      const options = tokenOptions(req.headers.authorization)
      const suffix = options?.addRandomSuffix || req.headers['x-add-random-suffix'] === '1'
      const wanted = searchParams.get('pathname')!
      const name = suffix
        ? wanted.replace(/(\.\w+)?$/, (end) => `-${randomBytes(15).toString('hex')}${end}`)
        : wanted
      files.set(name, {
        data: await read(req),
        type: String(req.headers['x-content-type'] || 'application/octet-stream'),
        uploadedAt: new Date().toISOString(),
      })
      uploads.push({ pathname: name, fromBrowser: Boolean(options) })
      return json(describe(name))
    }
    if (req.method === 'GET' && searchParams.has('url')) {
      const name = decodeURIComponent(new URL(searchParams.get('url')!).pathname.slice(1))
      if (files.has(name)) return json(describe(name))
      return json({ error: { code: 'not_found', message: 'not found' } }, 404)
    }
    if (req.method === 'POST') return json({})

    const file = files.get(decodeURIComponent(pathname.slice(1)))
    if (!file) return res.writeHead(404).end()
    const range = req.headers.range?.match(/bytes=(\d+)-(\d*)/)
    const end = range?.[2] ? Number(range[2]) + 1 : file.data.length
    res.writeHead(range ? 206 : 200, { 'content-type': file.type })
    res.end(range ? file.data.subarray(Number(range[1]), end) : file.data)
  })
  await new Promise<void>((resolve) => server.listen(PORT, resolve))
  return { uploads, stop: () => new Promise((resolve) => server.close(resolve)) }
}
