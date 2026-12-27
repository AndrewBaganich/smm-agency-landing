import React from 'react'

import { appSession } from '@/specialists/session'
import { memberOf } from '@/specialists/scope'
import { LogoutButton } from '@/specialists/ui/LogoutButton'
import { Tabs } from '@/specialists/ui/Tabs'

export default async function TabsLayout({ children }: { children: React.ReactNode }) {
  const { user } = await appSession()

  return (
    <>
      <main>
        <div className="top">
          <span>{user.name || user.email}</span>
          <LogoutButton />
        </div>
        {!memberOf(user) && user.role !== 'admin' && (
          <p className="notice">
            Ваш логін ще не пов’язаний із працівником. Попросіть адміністратора вказати це в розділі
            «Users».
          </p>
        )}
        {children}
      </main>
      <Tabs />
    </>
  )
}
