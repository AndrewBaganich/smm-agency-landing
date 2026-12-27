import type { Payload, Where } from 'payload'

import { createECDH, createHmac } from 'crypto'
import { sendNotification, WebPushError } from 'web-push'

import { getServerSideURL } from '@/utilities/getURL'

const DAY_SECONDS = 24 * 60 * 60

type Notice = { title: string; body?: string; url: string }

/** The key pair that proves to phones who sends. Made from PAYLOAD_SECRET, so there is one secret less. */
const vapidKeys = () => {
  const privateKey = createHmac('sha256', process.env.PAYLOAD_SECRET || '')
    .update('web-push')
    .digest()
  const pair = createECDH('prime256v1')
  pair.setPrivateKey(privateKey)
  return {
    publicKey: pair.getPublicKey().toString('base64url'),
    privateKey: privateKey.toString('base64url'),
  }
}

export const publicPushKey = () => vapidKeys().publicKey

const send = async (payload: Payload, where: Where, notice: Notice) => {
  const { docs } = await payload.find({
    collection: 'push-subscriptions',
    where,
    depth: 0,
    pagination: false,
  })
  const site = getServerSideURL()
  // Phones need an https address or an e-mail to complain to
  const subject = site.startsWith('https:') ? site : 'mailto:test@example.com'

  await Promise.all(
    docs.map(async ({ id, endpoint, p256dh, auth }) => {
      try {
        await sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(notice), {
          vapidDetails: { subject, ...vapidKeys() },
          TTL: DAY_SECONDS,
          timeout: 8000,
        })
      } catch (err) {
        const gone = err instanceof WebPushError && [404, 410].includes(err.statusCode)
        // The app was deleted or notifications were turned off on that phone
        if (gone) await payload.delete({ collection: 'push-subscriptions', id })
        else payload.logger.error({ err, msg: `Notification ${id} was not sent` })
      }
    }),
  )
}

/** Notifies the phones of one team member. */
export const notifyMember = (payload: Payload, member: number, notice: Notice) =>
  send(payload, { 'user.member': { equals: member } }, notice)

/** Notifies the people who handle requests and payments. */
export const notifyOffice = (payload: Payload, notice: Notice) =>
  send(payload, { 'user.role': { in: ['admin', 'manager'] } }, notice)
