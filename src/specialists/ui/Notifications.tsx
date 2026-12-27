'use client'

import React, { useEffect, useState } from 'react'

import { post } from './post'

type State = 'checking' | 'on' | 'off' | 'blocked' | 'install' | 'unsupported'

const subscribe = async (publicKey: string) => {
  await navigator.serviceWorker.register('/app-sw.js', { scope: '/app' })
  // A new registration has to be active before it can receive notifications
  const registration = (await navigator.serviceWorker.getRegistration('/app'))!
  const worker = registration.installing || registration.waiting
  if (!registration.active && worker) {
    await new Promise<void>((resolve) =>
      worker.addEventListener('statechange', () => worker.state === 'activated' && resolve()),
    )
  }

  const options = { userVisibleOnly: true, applicationServerKey: publicKey }
  const subscription = await registration.pushManager.subscribe(options).catch(async () => {
    // The phone may still hold a subscription that was made with an older key
    await (await registration.pushManager.getSubscription())?.unsubscribe()
    return registration.pushManager.subscribe(options)
  })
  const problem = await post('/app/push', subscription.toJSON())
  if (problem) throw new Error(problem)
}

const currentState = (): State => {
  if (!('PushManager' in window) || !('Notification' in window)) {
    // iPhones allow notifications only for apps on the Home Screen
    return /iPhone|iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 0
      ? 'install'
      : 'unsupported'
  }
  return Notification.permission === 'denied' ? 'blocked' : 'off'
}

export const Notifications = ({ publicKey }: { publicKey: string }) => {
  const [state, setState] = useState<State>('checking')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const check = async () => {
      // Keeps people logged in while they use the app
      void fetch('/api/users/refresh-token', { method: 'POST' }).catch(() => null)

      const state = currentState()
      if (state !== 'off' || Notification.permission !== 'granted') return setState(state)
      await subscribe(publicKey).then(
        () => setState('on'),
        () => setState('off'),
      )
    }
    void check()
  }, [publicKey])

  const enable = async () => {
    setBusy(true)
    setError('')
    try {
      if ((await Notification.requestPermission()) === 'granted') {
        await subscribe(publicKey)
        setState('on')
      } else {
        setState(currentState())
      }
    } catch {
      setError('Не вдалося увімкнути сповіщення. Спробуйте ще раз.')
    }
    setBusy(false)
  }

  if (state === 'checking' || state === 'on') return null

  return (
    <section className="notice">
      {state === 'off' && (
        <>
          <p>Отримуйте на телефон нові задачі, заявки та нагадування.</p>
          <button disabled={busy} onClick={enable} type="button">
            Увімкнути сповіщення
          </button>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </>
      )}
      {state === 'install' && (
        <p>
          Щоб отримувати сповіщення на iPhone, додайте застосунок на головний екран: відкрийте цю
          сторінку в Safari, натисніть «Поділитися», потім «На початковий екран». Далі відкрийте
          його з іконки.
        </p>
      )}
      {state === 'blocked' && (
        <p>Сповіщення вимкнено в налаштуваннях телефону. Дозвольте їх для цього застосунку.</p>
      )}
      {state === 'unsupported' && <p>Цей браузер не підтримує сповіщень. Спробуйте Chrome.</p>}
    </section>
  )
}
