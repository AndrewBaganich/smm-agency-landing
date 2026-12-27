'use client'
import { Button, useDocumentInfo } from '@payloadcms/ui'
import React, { useCallback, useEffect, useRef, useState } from 'react'

import type { ChatMessage } from '@/payload-types'

import './ClientChat.scss'

const REFRESH_MS = 15_000

const formatTime = (date: string) =>
  new Date(date).toLocaleString('uk-UA', { dateStyle: 'short', timeStyle: 'short' })

/** The client's Telegram group: the latest messages and an answer from the bot. */
export const ClientChat: React.FC = () => {
  const { id, initialData } = useDocumentInfo()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [text, setText] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const linked = Boolean(initialData?.telegramChatId)

  const load = useCallback(async () => {
    const query = new URLSearchParams({
      'where[client][equals]': String(id),
      sort: '-sentAt',
      limit: '50',
      depth: '0',
    })
    const res = await fetch(`/api/chat-messages?${query}`)
    if (res.ok) setMessages((await res.json()).docs.reverse())
  }, [id])

  useEffect(() => {
    if (!id) return
    const refresh = () => void load().catch(() => undefined)
    refresh()
    const timer = setInterval(refresh, REFRESH_MS)
    return () => clearInterval(timer)
  }, [id, load])

  const lastId = messages.at(-1)?.id
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight })
  }, [lastId])

  const call = async (action: 'answered' | 'reply', done: string) => {
    setBusy(true)
    setNote('')
    try {
      const res = await fetch(`/api/clients/${id}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      })
      if (!res.ok) throw new Error((await res.json()).error)
      if (action === 'reply') setText('')
      setNote(done)
      await load()
    } catch (err) {
      setNote(`Не вдалося: ${(err as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  if (!id) return null

  return (
    <section aria-label="Чат у Telegram" className="client-chat field-type">
      <h3>Чат у Telegram</h3>
      {!linked && <p>Підключіть групу, щоб бачити повідомлення клієнта й відповідати тут.</p>}
      {messages.length > 0 && (
        <div className="client-chat__list" ref={list}>
          {messages.map((message) => (
            <div
              className={`client-chat__message client-chat__message--${message.side}`}
              key={message.id}
            >
              <small>
                {message.author} · {formatTime(message.sentAt)}
              </small>
              <p>{message.text}</p>
            </div>
          ))}
        </div>
      )}
      {linked && (
        <>
          {messages.length === 0 && <p>Нові повідомлення з групи з’являться тут.</p>}
          <textarea
            aria-label="Відповідь клієнту"
            className="client-chat__answer"
            maxLength={4000}
            onChange={(event) => setText(event.target.value)}
            placeholder="Відповідь побачать усі в групі клієнта"
            value={text}
          />
          <div className="client-chat__buttons">
            <Button
              disabled={busy || !text.trim()}
              onClick={() => call('reply', 'Надіслано.')}
              size="small"
            >
              Відповісти
            </Button>
            <Button
              buttonStyle="secondary"
              disabled={busy}
              onClick={() => call('answered', 'Позначено.')}
              size="small"
            >
              Відповідь не потрібна
            </Button>
          </div>
        </>
      )}
      <p role="status">{note}</p>
    </section>
  )
}
