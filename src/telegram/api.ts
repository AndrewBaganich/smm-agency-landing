import { createHmac, timingSafeEqual } from 'crypto'

const ATTEMPTS = 3
const TIMEOUT_MS = 8000
const MAX_WAIT_MS = 5000

type TelegramResponse<T> = {
  ok: boolean
  result: T
  description?: string
  parameters?: { retry_after?: number; migrate_to_chat_id?: number }
}

export class TelegramError extends Error {
  constructor(
    message: string,
    /** New ID of a group that Telegram has upgraded to a supergroup. */
    readonly migratedTo?: number,
  ) {
    super(message)
  }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Calls a Bot API method, retrying when Telegram is unreachable, overloaded or rate limiting. */
export async function callTelegram<T = unknown>(
  method: string,
  body: Record<string, unknown> = {},
): Promise<T> {
  const token = process.env.TELEGRAM_BOT_TOKEN
  if (!token) throw new TelegramError('TELEGRAM_BOT_TOKEN is not set')

  let error = new TelegramError('Telegram is unreachable')

  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    let pause = attempt * 500

    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      const data = (await res.json()) as TelegramResponse<T>
      if (data.ok) return data.result

      error = new TelegramError(
        `${method}: ${data.description || res.status}`,
        data.parameters?.migrate_to_chat_id,
      )
      if (res.status !== 429 && res.status < 500) throw error
      if (data.parameters?.retry_after) pause = data.parameters.retry_after * 1000
    } catch (err) {
      if (err === error) throw err
      // The original error can hold the request address, which contains the token
      error = new TelegramError(`${method}: Telegram is unreachable`)
    }

    if (attempt < ATTEMPTS && pause <= MAX_WAIT_MS) await wait(pause)
    else break
  }

  throw error
}

/** Telegram repeats this value with every update, which proves that the update came from Telegram. */
export const webhookSecret = () =>
  createHmac('sha256', process.env.PAYLOAD_SECRET || '')
    .update('telegram-webhook')
    .digest('hex')

export const isTelegramRequest = (header: string | null): boolean => {
  const expected = Buffer.from(webhookSecret())
  const received = Buffer.from(header || '')

  return expected.length === received.length && timingSafeEqual(expected, received)
}

export const escapeHTML = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
