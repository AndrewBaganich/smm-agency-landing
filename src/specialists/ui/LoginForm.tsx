'use client'

import React, { useState } from 'react'

export const LoginForm = () => {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const login = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    try {
      const response = await fetch('/api/users/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: form.get('email'), password: form.get('password') }),
      })
      if (response.ok) return window.location.replace('/app')
      setError('Пошта або пароль не підходять.')
    } catch {
      setError('Немає зв’язку. Спробуйте ще раз.')
    }
    setBusy(false)
  }

  return (
    <form method="post" onSubmit={login}>
      <label>
        Пошта
        <input autoComplete="username" name="email" required type="email" />
      </label>
      <label>
        Пароль
        <input autoComplete="current-password" name="password" required type="password" />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button disabled={busy} type="submit">
          Увійти
        </button>
      </div>
    </form>
  )
}
