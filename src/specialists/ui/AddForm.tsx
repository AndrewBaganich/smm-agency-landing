'use client'

import React, { useState } from 'react'

import { post } from './post'

type Props = { path: string; done: string; submit: string; children: React.ReactNode }

/** Adds one thing and stays open for the next one. Fields with several values are sent as lists. */
export const AddForm = ({ path, done, submit, children }: Props) => {
  const [result, setResult] = useState<{ text: string; failed: boolean } | null>(null)
  const [busy, setBusy] = useState(false)

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    setBusy(true)
    const problem = await post(path, { ...Object.fromEntries(data), people: data.getAll('people') })
    setBusy(false)
    setResult({ text: problem || done, failed: Boolean(problem) })
    if (!problem) form.reset()
  }

  return (
    <form method="post" onSubmit={save}>
      {children}
      <div className="actions">
        <button disabled={busy} type="submit">
          {submit}
        </button>
      </div>
      <p className={result?.failed ? 'error' : 'text'} role="status">
        {result?.text}
      </p>
    </form>
  )
}
