'use client'

import React, { useState } from 'react'

import { getClientSideURL } from '@/utilities/getURL'

type Status = 'idle' | 'sending' | 'sent' | 'error' | 'too-many'

const inputClassName =
  'mt-1 w-full rounded-2xl border border-border bg-white px-4 py-3 text-base text-ink outline-none focus:border-wine'

export const ContactForm: React.FC<{ defaultMessage?: string }> = ({ defaultMessage }) => {
  const [status, setStatus] = useState<Status>('idle')

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setStatus('sending')

    const fields = Object.fromEntries(new FormData(event.currentTarget))

    try {
      const res = await fetch(`${getClientSideURL()}/api/inquiries/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, source: window.location.pathname }),
      })

      if (res.ok) setStatus('sent')
      else setStatus(res.status === 429 ? 'too-many' : 'error')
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
        <input
          name="name"
          required
          maxLength={100}
          autoComplete="name"
          className={inputClassName}
        />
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
        <textarea
          name="message"
          defaultValue={defaultMessage}
          rows={4}
          maxLength={2000}
          className={inputClassName}
        />
      </label>

      {/* Hidden from people: only spam bots fill it in */}
      <div className="hidden" aria-hidden>
        <input name="extra" tabIndex={-1} autoComplete="off" />
      </div>

      {(status === 'error' || status === 'too-many') && (
        <p role="alert" className="text-sm text-[#B00020]">
          {status === 'error'
            ? 'Не вдалося надіслати заявку. Перевірте номер телефону та спробуйте ще раз.'
            : 'Забагато заявок поспіль. Спробуйте за кілька хвилин або напишіть нам в Instagram.'}
        </p>
      )}

      <button type="submit" disabled={status === 'sending'} className="btn btn-wine w-full">
        {status === 'sending' ? 'Надсилаємо…' : 'Надіслати заявку'}
      </button>
    </form>
  )
}
