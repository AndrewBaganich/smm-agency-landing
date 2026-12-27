import type { AccessArgs } from 'payload'

import type { User } from '@/payload-types'

type isAuthenticated = (args: AccessArgs<User>) => boolean

export const isStaff = (user: unknown): boolean =>
  Boolean(user) && (user as User).role !== 'specialist'

/** Everyone who works in the admin. Specialists use the app, which has its own checks. */
export const authenticated: isAuthenticated = ({ req: { user } }) => isStaff(user)
