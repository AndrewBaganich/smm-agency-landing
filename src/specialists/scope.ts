import type { Where } from 'payload'

import type { User } from '@/payload-types'

import { isAdmin } from '@/access/admin'

/** The team member behind a login, set by an admin in Users. */
export const memberOf = (user: User) =>
  typeof user.member === 'object' ? user.member?.id : user.member

/**
 * Limits a query to what belongs to the person. An admin who isn't a team member sees everything,
 * and any other login without a team member sees nothing.
 */
export const ownOnly = (user: User, field: 'assignee' | 'manager' | 'people'): Where => {
  const member = memberOf(user)
  if (!member && isAdmin(user)) return {}
  return { [field]: { in: [member ?? 0] } }
}

/** Shoots that the person takes part in, and all shoots of their own clients. */
export const ownShoots = (user: User): Where => {
  const member = memberOf(user)
  if (!member && isAdmin(user)) return {}
  return { or: [{ people: { in: [member ?? 0] } }, { 'client.manager': { equals: member ?? 0 } }] }
}
