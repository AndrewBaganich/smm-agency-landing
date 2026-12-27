'use client'
import { useRouter } from 'next/navigation'
import React, { useState } from 'react'

import { INQUIRY_STATUSES } from './statuses'

type Props = { id: number; name: string; status: keyof typeof INQUIRY_STATUSES }

/** Moves an inquiry to another stage of the pipeline. */
export const StageSelect: React.FC<Props> = ({ id, name, status }) => {
  const router = useRouter()
  const [value, setValue] = useState(status)
  const [error, setError] = useState('')

  const move = async (next: Props['status']) => {
    setValue(next)
    setError('')
    const res = await fetch(`/api/inquiries/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: next }),
    }).catch(() => null)

    if (res?.ok) return router.refresh()
    setValue(status)
    setError('Не вдалося змінити етап')
  }

  return (
    <>
      <select
        aria-label={`Етап: ${name}`}
        onChange={(event) => move(event.target.value as Props['status'])}
        value={value}
      >
        {Object.entries(INQUIRY_STATUSES).map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
      {error && <small role="alert">{error}</small>}
    </>
  )
}
