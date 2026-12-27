'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React from 'react'

const TABS = [
  { href: '/app', label: 'Задачі' },
  { href: '/app/shoots', label: 'Зйомки' },
  { href: '/app/clients', label: 'Клієнти' },
  { href: '/app/requests', label: 'Заявки' },
]

export const Tabs = () => {
  const pathname = usePathname()
  const isCurrent = (href: string) =>
    href === '/app'
      ? pathname === href || pathname.startsWith('/app/tasks')
      : pathname.startsWith(href)

  return (
    <nav aria-label="Розділи" className="tabs">
      {TABS.map(({ href, label }) => (
        <Link aria-current={isCurrent(href) ? 'page' : undefined} href={href} key={href}>
          {label}
        </Link>
      ))}
    </nav>
  )
}
