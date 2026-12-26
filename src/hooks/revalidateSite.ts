import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, PayloadRequest } from 'payload'

import { revalidatePath, revalidateTag } from 'next/cache'

// Services, projects and team members appear on several static pages, so refresh all of them.
const revalidate = ({ payload, context }: PayloadRequest) => {
  if (context.disableRevalidate) return

  payload.logger.info('Revalidating site')
  revalidatePath('/', 'layout')
  revalidateTag('pages-sitemap', 'max')
}

export const revalidateSite: CollectionAfterChangeHook = ({ doc, req }) => {
  revalidate(req)
  return doc
}

export const revalidateSiteAfterDelete: CollectionAfterDeleteHook = ({ doc, req }) => {
  revalidate(req)
  return doc
}
