import React from 'react'

import { appSession } from '@/specialists/session'
import { Tabs } from '@/specialists/ui/Tabs'

export default async function TabsLayout({ children }: { children: React.ReactNode }) {
  const { user } = await appSession()

  return (
    <>
      <main>{children}</main>
      <Tabs role={user.role} />
    </>
  )
}
