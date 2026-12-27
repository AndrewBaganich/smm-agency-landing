import type { Payload } from 'payload'

import { after } from 'next/server'

/** Runs work once the response is sent, so that a visitor does not wait for it. */
export const afterResponse = (payload: Payload, task: () => Promise<unknown>) => {
  const run = async () => {
    try {
      await task()
    } catch (err) {
      payload.logger.error({ err, msg: 'Background task failed' })
    }
  }

  try {
    after(run)
  } catch {
    // Outside a request, for example in a script
    void run()
  }
}
