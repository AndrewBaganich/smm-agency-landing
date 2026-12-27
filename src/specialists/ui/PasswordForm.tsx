'use client'

import React, { useState } from 'react'

import { post } from './post'

export const PasswordForm = () => {
  const [result, setResult] = useState<{ text: string; failed: boolean } | null>(null)
  const [busy, setBusy] = useState(false)

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    setBusy(true)
    const problem = await post('/app/password', Object.fromEntries(new FormData(form)))
    setBusy(false)
    setResult({ text: problem || 'Пароль змінено.', failed: Boolean(problem) })
    if (!problem) form.reset()
  }

  return (
    <form className="card" method="post" onSubmit={save}>
      <label style={{ marginTop: 0 }}>
        Поточний пароль
        <input autoComplete="current-password" name="current" required type="password" />
      </label>
      <label>
        Новий пароль, щонайменше 8 символів
        <input autoComplete="new-password" minLength={8} name="password" required type="password" />
      </label>
      <div className="actions">
        <button className="plain" disabled={busy} type="submit">
          Змінити пароль
        </button>
      </div>
      <p className={result?.failed ? 'error' : 'meta'} role="status">
        {result?.text}
      </p>
    </form>
  )
}
