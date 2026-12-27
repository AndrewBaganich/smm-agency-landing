'use client'
import React from 'react'

import { ActionButton } from '@/crm/ActionButton'

/** Sends the saved payment's reminder to the internal team group, to see how it looks. */
export const TestButton: React.FC = () => (
  <ActionButton
    action="test"
    hint="Клієнт цього не побачить."
    label="Надіслати тест у групу команди"
    onDone={() => 'Надіслано в групу команди.'}
  />
)
