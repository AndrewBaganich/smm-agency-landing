import React from 'react'

import { loadChoices } from '@/specialists/choices'
import { planningSession } from '@/specialists/session'
import { AddForm } from '@/specialists/ui/AddForm'
import { Back } from '@/specialists/ui/Back'

export default async function NewShootPage() {
  const { payload } = await planningSession()
  const { clients, team } = await loadChoices(payload)

  return (
    <>
      <Back href="/app/shoots">Зйомки</Back>
      <h1>Нова зйомка</h1>
      {clients.length === 0 && (
        <p className="notice" style={{ marginTop: 16 }}>
          Спочатку <a href="/admin/collections/clients/create">додайте клієнта</a> зі статусом
          «Активний».
        </p>
      )}
      <AddForm
        done="Зйомку додано. Ті, хто знімає, побачать її у своєму застосунку."
        path="/app/shoots"
        submit="Додати зйомку"
      >
        <label>
          Що знімаємо
          <input maxLength={200} name="title" required />
        </label>
        <label>
          Клієнт
          <select defaultValue="" name="client" required>
            <option disabled value="">
              Виберіть клієнта
            </option>
            {clients.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Коли, за Києвом
          <input name="startsAt" required type="datetime-local" />
        </label>
        <label>
          Де
          <input maxLength={300} name="place" />
        </label>
        <fieldset>
          <legend>Хто знімає</legend>
          {team.map(({ id, name }) => (
            <label className="remember" key={id}>
              <input name="people" type="checkbox" value={id} />
              {name}
            </label>
          ))}
        </fieldset>
        <label>
          Реквізит, кожен предмет з нового рядка
          <textarea maxLength={3500} name="props" rows={4} />
        </label>
        <label>
          Деталі, лише для команди
          <textarea maxLength={3500} name="notes" rows={4} />
        </label>
        <label className="remember">
          <input defaultChecked name="remindClient" type="checkbox" value="yes" />
          Нагадати клієнту в Telegram напередодні
        </label>
      </AddForm>
    </>
  )
}
