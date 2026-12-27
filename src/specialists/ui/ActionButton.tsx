'use client'

import { useRouter } from 'next/navigation'
import React, { useState, useTransition } from 'react'

import { post } from './post'

type Props = {
  path: string
  body?: object
  className?: 'plain' | 'check'
  label?: string
  confirm?: string
  children: React.ReactNode
}

export const ActionButton = ({ path, body, className, label, confirm, children }: Props) => {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [busy, startTransition] = useTransition()

  const run = () => {
    if (confirm && !window.confirm(confirm)) return
    startTransition(async () => {
      const problem = await post(path, body)
      setError(problem)
      if (!problem) router.refresh()
    })
  }

  return (
    <div>
      <button aria-label={label} className={className} disabled={busy} onClick={run} type="button">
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
