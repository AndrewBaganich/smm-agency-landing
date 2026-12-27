'use client'
import { useFormFields } from '@payloadcms/ui'
import React from 'react'

import { ActionButton } from '@/crm/ActionButton'

export const SendButton: React.FC = () => {
  const sent = useFormFields(([fields]) => fields.status?.value === 'sent')
  if (sent) return null

  return (
    <ActionButton
      action="send"
      confirm="Точно надіслати клієнтам?"
      hint="Бот напише в групу кожного вибраного клієнта."
      label="Надіслати"
      onDone={({ sent, failed }) => `Надіслано: ${sent}. Не надіслано: ${failed}.`}
    />
  )
}
