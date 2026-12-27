import type { Plugin } from 'payload'

/** Keeps the CRM first in the admin menu, with everything else under one heading. */
export const groupSiteContent: Plugin = (config) => ({
  ...config,
  collections: config.collections?.map((collection) => ({
    ...collection,
    admin: { ...collection.admin, group: collection.admin?.group ?? 'Сайт' },
  })),
  globals: config.globals?.map((global) => ({
    ...global,
    admin: { ...global.admin, group: global.admin?.group ?? 'Сайт' },
  })),
})
