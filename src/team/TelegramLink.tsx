'use client'
import React, { useState } from 'react'

import { ActionButton } from '@/crm/ActionButton'

/** Creates the link that a colleague opens to get their own reminders. */
export const TelegramLink: React.FC = () => {
  const [url, setUrl] = useState('')

  return (
    <>
      <ActionButton
        action="telegram-link"
        hint="Надішліть посилання працівнику. Воно діє 7 днів і лише один раз."
        label="Посилання для нагадувань у Telegram"
        onDone={(data) => {
          setUrl(String(data.url))
          return 'Посилання створено. Надішліть його працівнику:'
        }}
      />
      {url && <p style={{ overflowWrap: 'anywhere' }}>{url}</p>}
    </>
  )
}
