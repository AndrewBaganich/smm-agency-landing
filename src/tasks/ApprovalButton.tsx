'use client'
import React from 'react'

import { ActionButton } from '@/crm/ActionButton'

export const ApprovalButton: React.FC = () => (
  <ActionButton
    action="approval"
    confirm="Точно надіслати клієнту?"
    hint="Клієнт отримає текст і посилання з кнопками «Погоджено» та «Потрібні правки»."
    label="Надіслати клієнту на погодження"
    onDone={() => 'Надіслано в групу клієнта.'}
  />
)
