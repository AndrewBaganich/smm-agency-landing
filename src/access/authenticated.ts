import type { AccessArgs } from 'payload'

import type { User } from '@/payload-types'

type isAuthenticated = (args: AccessArgs<User>) => boolean

const hasRole = (user: unknown, roles: User['role'][]) =>
  Boolean(user) && roles.includes((user as User).role)

/** People who work on the site's content. */
export const isStaff = (user: unknown) => hasRole(user, ['admin', 'editor'])

/** People who handle requests and payments. */
export const isOffice = (user: unknown) => hasRole(user, ['admin', 'manager'])

/** Everyone who may open the admin. Specialists use only the app, which has its own checks. */
export const canOpenAdmin = (user: unknown) => isStaff(user) || isOffice(user)

export const authenticated: isAuthenticated = ({ req: { user } }) => isStaff(user)

export const office: isAuthenticated = ({ req: { user } }) => isOffice(user)

export const adminUsers: isAuthenticated = ({ req: { user } }) => canOpenAdmin(user)
