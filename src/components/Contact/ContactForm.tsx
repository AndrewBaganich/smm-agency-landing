'use client'

import React, { useState } from 'react'

import { getClientSideURL } from '@/utilities/getURL'

type Status = 'idle' | 'sending' | 'sent' | 'error'

const inputClassName =
  'mt-1 w-full rounded-2xl border border-border bg-white px-4 py-3 text-base text-ink outline-none focus:border-wine'

export const ContactForm: React.FC<{ formID: number; defaultMessage?: string }> = ({
  formID,
  defaultMessage,
}) => {
  const [status, setStatus] = useState<Status>('idle')

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setStatus('sending')

    const submissionData = Array.from(new FormData(event.currentTarget).entries())
      .map(([field, value]) => ({ field, value: String(value).trim() }))
      // Payload rejects empty values
      .filter(({ value }) => value)

    try {
      const res = await fetch(`${getClientSideURL()}/api/form-submissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ form: formID, submissionData }),
      })

      setStatus(res.ok ? 'sent' : 'error')
    } catch {
      setStatus('error')
    }
  }

  if (status === 'sent') {
    return (
      <p role="status" className="self-start rounded-3xl bg-white p-8 text-lg text-ink">
        Дякуємо! Ми отримали вашу заявку та скоро зв’яжемося з вами.
      </p>
    )
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-3xl bg-paper p-6 text-ink md:p-8">
      <label className="block text-sm font-medium">
        Ім’я *
        <input name="name" required maxLength={100} autoComplete="name" className={inputClassName} />
      </label>

      <label className="block text-sm font-medium">
        Телефон *
        <input
          name="phone"
          type="tel"
          required
          minLength={7}
          maxLength={30}
          autoComplete="tel"
          className={inputClassName}
        />
      </label>

      <label className="block text-sm font-medium">
        Про ваш проєкт
        <textarea name="message" defaultValue={defaultMessage} rows={4} maxLength={2000} className={inputClassName} />
      </label>

      {status === 'error' && (
        <p role="alert" className="text-sm text-[#B00020]">
          Не вдалося надіслати заявку. Спробуйте ще раз.
        </p>
      )}

      <button
        type="submit"
        disabled={status === 'sending'}
        className="btn btn-wine w-full"
      >
        {status === 'sending' ? 'Надсилаємо…' : 'Надіслати заявку'}
      </button>
    </form>
  )
}
