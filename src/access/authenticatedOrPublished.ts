import type { Access } from 'payload'

import { isStaff } from './authenticated'

export const authenticatedOrPublished: Access = ({ req: { user } }) => {
  if (isStaff(user)) {
    return true
  }

  return {
    _status: {
      equals: 'published',
    },
  }
}
