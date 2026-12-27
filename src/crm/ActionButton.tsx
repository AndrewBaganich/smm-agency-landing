'use client'
import { Button, useDocumentInfo, useFormModified } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import React, { useState } from 'react'

type Props = {
  /** What the button does, in the address after the record: `/api/tasks/5/approval` */
  action: string
  label: string
  hint: string
  /** When set, the button has to be pressed twice, and this is its text in between. */
  confirm?: string
  disabled?: boolean
  onDone: (data: Record<string, number | string>) => string
}

/** A button for the saved record. It stays off while the form has changes that are not saved. */
export const ActionButton: React.FC<Props> = (props) => {
  const { action, label, hint, confirm, disabled, onDone } = props
  const { id, collectionSlug } = useDocumentInfo()
  const modified = useFormModified()
  const router = useRouter()
  const [note, setNote] = useState('')
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const unsaved = !id || modified

  const press = async () => {
    if (confirm && !asking) return setAsking(true)

    setAsking(false)
    setBusy(true)
    setNote('')
    try {
      const res = await fetch(`/api/${collectionSlug}/${id}/${action}`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setNote(onDone(data))
      router.refresh()
    } catch (err) {
      setNote(`Не вдалося: ${(err as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="field-type">
      <Button
        buttonStyle={asking ? 'primary' : 'secondary'}
        disabled={unsaved || disabled || busy}
        onClick={press}
        size="small"
      >
        {asking && !unsaved ? confirm : label}
      </Button>
      <p role="status">{note || (unsaved ? 'Спершу збережіть зміни.' : hint)}</p>
    </div>
  )
}
