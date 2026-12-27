import type { Endpoint } from 'payload'

import { createHmac } from 'crypto'

import { notifyEveryone } from '@/push/send'
import { afterResponse } from '@/utilities/afterResponse'
import { sendPendingAlerts } from './telegram'

const WINDOW_MS = 10 * 60 * 1000
const MAX_PER_WINDOW = 5

const text = (value: unknown, maxLength: number) =>
  typeof value === 'string' ? value.trim().slice(0, maxLength) : ''

/** The visitor's address is needed only to count requests, so just its hash is kept. */
const hashIP = (headers: Headers) => {
  const ip = headers.get('x-real-ip') || headers.get('x-forwarded-for')?.split(',')[0].trim()

  return (
    ip &&
    createHmac('sha256', process.env.PAYLOAD_SECRET || '')
      .update(ip)
      .digest('hex')
  )
}

/** POST /api/inquiries/submit: receives the contact form. */
export const submitInquiry: Endpoint = {
  path: '/submit',
  method: 'post',
  handler: async (req) => {
    const { payload } = req
    const body = await req.json?.().catch(() => null)

    const name = text(body?.name, 100)
    const phone = text(body?.phone, 30)
    const source = text(body?.source, 200)

    if (!name || phone.replace(/\D/g, '').length < 7) {
      return Response.json({ error: 'invalid' }, { status: 400 })
    }

    const ipHash = hashIP(req.headers)
    if (ipHash) {
      const { totalDocs } = await payload.count({
        collection: 'inquiries',
        where: {
          ipHash: { equals: ipHash },
          createdAt: { greater_than: new Date(Date.now() - WINDOW_MS).toISOString() },
        },
      })
      if (totalDocs >= MAX_PER_WINDOW) {
        return Response.json({ error: 'too-many' }, { status: 429 })
      }
    }

    // People never see this field. What fills it in is kept as spam, not lost, in case we are wrong.
    const isSpam = Boolean(text(body?.extra, 100))

    await payload.create({
      collection: 'inquiries',
      data: {
        name,
        phone,
        message: text(body?.message, 2000) || undefined,
        source: source.startsWith('/') ? source : undefined,
        channel: 'site',
        status: isSpam ? 'spam' : 'new',
        ipHash,
      },
    })

    if (!isSpam) {
      afterResponse(payload, () => sendPendingAlerts(payload))
      afterResponse(payload, () =>
        notifyEveryone(payload, { title: 'Нова заявка з сайту', body: name, url: '/app/requests' }),
      )
    }

    return Response.json({ ok: true })
  },
}
