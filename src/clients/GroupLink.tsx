'use client'
import { Button, useAuth, useDocumentInfo } from '@payloadcms/ui'
import React, { useState } from 'react'

import type { User } from '@/payload-types'

/** Shows which Telegram group belongs to the client and creates the one-time link to connect it. */
export const GroupLink: React.FC = () => {
  const { id, initialData } = useDocumentInfo()
  const { user } = useAuth<User>()
  const [group, setGroup] = useState<string | null>(initialData?.telegramChatTitle || null)
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const call = async (action: 'group-link' | 'group-unlink') => {
    setBusy(true)
    setError('')
    try {
      const res = await fetch(`/api/clients/${id}/${action}`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)

      setUrl(data.url || '')
      if (action === 'group-unlink') setGroup(null)
    } catch (err) {
      setError(`Не вдалося: ${(err as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="field-type">
      <p>
        <strong>Група Telegram:</strong> {group || 'не підключена'}
      </p>
      {!id && <p>Спершу збережіть клієнта.</p>}
      {id && user?.role === 'admin' && (
        <>
          <Button
            buttonStyle="secondary"
            disabled={busy}
            onClick={() => call('group-link')}
            size="small"
          >
            {group ? 'Підключити іншу групу' : 'Підключити групу'}
          </Button>
          {group && (
            <Button
              buttonStyle="secondary"
              disabled={busy}
              onClick={() => call('group-unlink')}
              size="small"
            >
              Від’єднати
            </Button>
          )}
        </>
      )}
      {url && (
        <p>
          Відкрийте в Telegram і виберіть групу з клієнтом. Посилання діє 7 днів і лише один раз:{' '}
          <a href={url} rel="noreferrer" style={{ overflowWrap: 'anywhere' }} target="_blank">
            {url}
          </a>
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
