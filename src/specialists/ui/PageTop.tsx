import Link from 'next/link'
import React from 'react'

import { appSession } from '../session'

/** A page's heading with the way to one's own profile. */
export const PageTop = async ({ title }: { title: string }) => {
  const { user } = await appSession()

  return (
    <header className="top">
      <h1>{title}</h1>
      <Link aria-label="Мій профіль" className="avatar" href="/app/profile">
        {(user.name || user.email).charAt(0).toUpperCase()}
      </Link>
    </header>
  )
}
