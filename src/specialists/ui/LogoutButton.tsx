'use client'

import React from 'react'

import { post } from './post'

export const LogoutButton = () => {
  const logout = async () => {
    const registration = await navigator.serviceWorker?.getRegistration('/app')
    const subscription = await registration?.pushManager?.getSubscription()
    if (subscription) {
      await post('/app/push/off', { endpoint: subscription.endpoint })
      await subscription.unsubscribe()
    }
    await fetch('/api/users/logout', { method: 'POST' })
    window.location.replace('/app/login')
  }

  return (
    <button className="plain" onClick={logout} type="button">
      Вийти
    </button>
  )
}
