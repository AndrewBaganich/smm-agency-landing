/* eslint-disable @next/next/no-img-element */
import React from 'react'

import { LoginForm } from '@/specialists/ui/LoginForm'

export default function LoginPage() {
  return (
    <main className="login">
      <img alt="" className="logo" src="/app-icon-192.png" />
      <h1>Kachkovska CRM</h1>
      <LoginForm />
    </main>
  )
}
