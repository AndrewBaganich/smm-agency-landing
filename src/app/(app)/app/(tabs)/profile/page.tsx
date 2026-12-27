import React from 'react'

import { publicPushKey } from '@/push/send'
import { appSession } from '@/specialists/session'
import { Back } from '@/specialists/ui/Back'
import { LogoutButton } from '@/specialists/ui/LogoutButton'
import { Notifications } from '@/specialists/ui/Notifications'
import { PasswordForm } from '@/specialists/ui/PasswordForm'

export default async function ProfilePage() {
  const { user } = await appSession()

  return (
    <>
      <Back href="/app">Задачі</Back>
      <h1>{user.name || 'Мій профіль'}</h1>
      <p className="meta" style={{ marginBottom: 20 }}>
        {user.email}
      </p>
      <Notifications publicKey={publicPushKey()} />
      <h2>Пароль</h2>
      <PasswordForm />
      <div className="actions">
        <LogoutButton />
      </div>
    </>
  )
}
