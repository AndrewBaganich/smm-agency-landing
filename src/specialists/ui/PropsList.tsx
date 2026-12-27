'use client'

import { useRouter } from 'next/navigation'
import React, { useOptimistic, useState, useTransition } from 'react'

import { post } from './post'

type Item = { id?: string | null; name: string; ready?: boolean | null }

export const PropsList = ({ shoot, items }: { shoot: number; items: Item[] }) => {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const [shown, change] = useOptimistic(items, (list, { id, ready }: Item) =>
    list.map((item) => (item.id === id ? { ...item, ready } : item)),
  )

  const tick = (item: Item) =>
    startTransition(async () => {
      change({ ...item, ready: !item.ready })
      const body = { item: item.id, ready: !item.ready }
      const problem = await post(`/app/shoots/${shoot}/props`, body)
      setError(problem)
      router.refresh()
    })

  return (
    <div className="card props">
      {shown.map((item) => (
        <label className="remember" key={item.id}>
          <input checked={Boolean(item.ready)} onChange={() => tick(item)} type="checkbox" />
          <span className={item.ready ? 'meta' : ''}>{item.name}</span>
        </label>
      ))}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
