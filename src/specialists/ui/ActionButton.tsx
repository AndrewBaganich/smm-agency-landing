'use client'

import { useRouter } from 'next/navigation'
import React, { useState, useTransition } from 'react'

import { post } from './post'

type Props = { path: string; body?: object; plain?: boolean; label?: string; children: string }

export const ActionButton = ({ path, body, plain, label, children }: Props) => {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [busy, startTransition] = useTransition()

  const run = () =>
    startTransition(async () => {
      const problem = await post(path, body)
      setError(problem)
      if (!problem) router.refresh()
    })

  return (
    <div>
      <button aria-label={label} className={plain ? 'plain' : ''} disabled={busy} onClick={run}>
        {children}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
