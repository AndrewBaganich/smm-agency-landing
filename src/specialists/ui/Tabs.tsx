'use client'

import { Camera, CircleCheckBig, Inbox, Store, Wallet } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { useEffect } from 'react'

import { useSwipe } from './useSwipe'

const TASKS = { href: '/app', label: 'Задачі', Icon: CircleCheckBig }
const SPECIALIST = [
  { href: '/app/shoots', label: 'Зйомки', Icon: Camera },
  { href: '/app/clients', label: 'Клієнти', Icon: Store },
]
const OFFICE = [
  { href: '/app/requests', label: 'Заявки', Icon: Inbox },
  { href: '/app/payments', label: 'Платежі', Icon: Wallet },
]

const TABS = {
  specialist: [TASKS, ...SPECIALIST],
  editor: [TASKS, ...SPECIALIST],
  manager: [...OFFICE, TASKS],
  admin: [TASKS, ...SPECIALIST, ...OFFICE],
}

export const Tabs = ({ role }: { role: keyof typeof TABS }) => {
  const pathname = usePathname()
  const isCurrent = (href: string) =>
    href === '/app'
      ? pathname === href || pathname.startsWith('/app/tasks')
      : pathname.startsWith(href)

  useEffect(() => {
    // Keeps people logged in while they use the app, if they asked for it
    if (localStorage.getItem('remember') !== 'yes') return
    void fetch('/api/users/refresh-token', { method: 'POST' }).catch(() => null)
  }, [])

  const tabs = TABS[role]
  const current = tabs.findIndex(({ href }) => isCurrent(href))

  // Only on the sections themselves: pages inside them have a link back
  const open = tabs.findIndex(({ href }) => href === pathname)
  useSwipe(pathname, tabs[open - 1]?.href, open < 0 ? undefined : tabs[open + 1]?.href)

  return (
    <nav aria-label="Розділи" className="tabs">
      {current >= 0 && (
        <span
          aria-hidden
          className="pill"
          style={{ transform: `translateX(${current * 100}%)`, width: `${100 / tabs.length}%` }}
        />
      )}
      {tabs.map(({ href, label, Icon }) => (
        <Link aria-current={isCurrent(href) ? 'page' : undefined} href={href} key={href}>
          <Icon aria-hidden size={22} />
          {label}
        </Link>
      ))}
    </nav>
  )
}
