import type { Access, FieldAccess } from 'payload'

import type { User } from '@/payload-types'

export const isAdmin = (user: unknown): boolean => (user as User | null)?.role === 'admin'

export const admin: Access = ({ req: { user } }) => isAdmin(user)

export const adminField: FieldAccess = ({ req: { user } }) => isAdmin(user)

export const adminOrSelf: Access = ({ req: { user } }) =>
  isAdmin(user) || (user ? { id: { equals: user.id } } : false)
