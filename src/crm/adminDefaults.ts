import type { Plugin } from 'payload'

import { authenticated, isStaff } from '@/access/authenticated'

/** Managers have no use for the site's content. */
const hideSite =
  (group?: unknown) =>
  ({ user }: { user: unknown }) =>
    !group && !isStaff(user)

/**
 * Keeps the CRM first in the admin menu, with everything else under one heading. Where a collection
 * sets no access rule, Payload lets in every login, so specialists are kept out here.
 */
export const adminDefaults: Plugin = (config) => ({
  ...config,
  collections: config.collections?.map((collection) => ({
    ...collection,
    access: {
      create: authenticated,
      delete: authenticated,
      read: authenticated,
      update: authenticated,
      ...collection.access,
    },
    admin: {
      hidden: hideSite(collection.admin?.group),
      ...collection.admin,
      group: collection.admin?.group ?? 'Сайт',
    },
  })),
  globals: config.globals?.map((global) => ({
    ...global,
    access: { read: authenticated, update: authenticated, ...global.access },
    admin: { hidden: hideSite(), ...global.admin, group: global.admin?.group ?? 'Сайт' },
  })),
})
