'use client'

import React, { useState } from 'react'

import { post } from './post'

export const LoginForm = () => {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const login = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const remember = form.has('remember')
    setBusy(true)
    const problem = await post('/app/login', {
      email: form.get('email'),
      password: form.get('password'),
      remember,
    })
    if (problem) {
      setError(problem)
      setBusy(false)
      return
    }
    localStorage.setItem('remember', remember ? 'yes' : 'no')
    window.location.replace('/app')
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
      <label className="remember">
        <input defaultChecked name="remember" type="checkbox" />
        Запам’ятати мене
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button disabled={busy} type="submit">
        Увійти
      </button>
    </form>
  )
}
