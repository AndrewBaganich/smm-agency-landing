'use client'

import { useRouter } from 'next/navigation'
import React, { useState } from 'react'

import { post } from './post'

type Props = { id: number; clientText: string; link: string; canAskClient: boolean }

/** What the client gets to approve. Sending saves the text first. */
export const TaskForm = ({ id, clientText, link, canAskClient }: Props) => {
  const router = useRouter()
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const send = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'send'
    if (send && !window.confirm('Надіслати це в Telegram-групу клієнта?')) return

    const form = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true)
    let problem = await post(`/app/tasks/${id}`, form)
    if (!problem && send) problem = await post(`/app/tasks/${id}/approval`)
    setBusy(false)
    setFailed(Boolean(problem))
    setMessage(problem || (send ? 'Надіслано клієнту.' : 'Збережено.'))
    router.refresh()
  }

  return (
    <form onSubmit={submit}>
      <label>
        Текст для клієнта
        <textarea defaultValue={clientText} maxLength={3500} name="clientText" rows={5} />
      </label>
      <label>
        Посилання на матеріали
        <input defaultValue={link} inputMode="url" maxLength={500} name="link" />
      </label>
      <div className="actions">
        {canAskClient && (
          <button disabled={busy} type="submit" value="send">
            Надіслати на погодження
          </button>
        )}
        <button className="plain" disabled={busy} type="submit" value="save">
          Зберегти
        </button>
      </div>
      <p className={failed ? 'error' : 'text'} role="status">
        {message}
      </p>
    </form>
  )
}
