'use client'
import { Button, useDocumentInfo, useFormModified } from '@payloadcms/ui'
import React, { useState } from 'react'

/** Sends the saved payment's reminder to the internal team group, to see how it looks. */
export const TestButton: React.FC = () => {
  const { id } = useDocumentInfo()
  const modified = useFormModified()
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const send = async () => {
    setBusy(true)
    setNote('')
    try {
      const res = await fetch(`/api/payments/${id}/test`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setNote('Надіслано в групу команди.')
    } catch (err) {
      setNote(`Не вдалося: ${(err as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="field-type">
      <Button
        buttonStyle="secondary"
        disabled={!id || modified || busy}
        onClick={send}
        size="small"
      >
        Надіслати тест у групу команди
      </Button>
      <p role="status">
        {note || (!id || modified ? 'Спершу збережіть платіж.' : 'Клієнт цього не побачить.')}
      </p>
    </div>
  )
}
