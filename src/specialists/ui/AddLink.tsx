import { Plus } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import type { User } from '@/payload-types'

import { canOpenAdmin } from '@/access/authenticated'

/** Shown only to people who may add tasks and shoots. */
export const AddLink = ({ href, user, children }: { href: string; user: User; children: string }) =>
  canOpenAdmin(user) && (
    <Link className="button plain add" href={href}>
      <Plus aria-hidden size={20} />
      {children}
    </Link>
  )
