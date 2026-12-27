import React from 'react'

import { loadChoices } from '@/specialists/choices'
import { planningSession } from '@/specialists/session'
import { AddForm } from '@/specialists/ui/AddForm'
import { Back } from '@/specialists/ui/Back'

export default async function NewTaskPage() {
  const { payload } = await planningSession()
  const { clients, team } = await loadChoices(payload)

  return (
    <>
      <Back href="/app">Задачі</Back>
      <h1>Нова задача</h1>
      <AddForm
        done="Задачу додано. Відповідальний побачить її у своєму застосунку."
        path="/app/tasks"
        submit="Додати задачу"
      >
        <label>
          Що зробити
          <input maxLength={200} name="title" required />
        </label>
        <label>
          Відповідальний
          <select defaultValue="" name="assignee" required>
            <option disabled value="">
              Виберіть працівника
            </option>
            {team.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Клієнт
          <select name="client">
            <option value="">Без клієнта</option>
            {clients.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Зробити до
          <input name="dueDate" type="date" />
        </label>
        <label>
          Деталі, лише для команди
          <textarea maxLength={3500} name="notes" rows={4} />
        </label>
      </AddForm>
    </>
  )
}
