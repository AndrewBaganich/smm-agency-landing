'use client'
import { Button, useAuth, useDocumentInfo, useFormModified } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import React, { useState } from 'react'

import type { User } from '@/payload-types'

import { isOffice } from '@/access/authenticated'

/** Turns a saved inquiry into a client and opens that client. */
export const ClientButton: React.FC = () => {
  const { id } = useDocumentInfo()
  const { user } = useAuth<User>()
  const modified = useFormModified()
  const router = useRouter()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (!id || !isOffice(user)) return null

  const create = async () => {
    setBusy(true)
    setError('')
    try {
      const res = await fetch(`/api/inquiries/${id}/client`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      router.push(`/admin/collections/clients/${data.id}`)
    } catch (err) {
      setError(`Не вдалося: ${(err as Error).message}`)
      setBusy(false)
    }
  }

  return (
    <div className="field-type">
      <Button buttonStyle="secondary" disabled={modified || busy} onClick={create} size="small">
        Зробити клієнтом
      </Button>
      {modified && <p>Спершу збережіть заявку.</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
