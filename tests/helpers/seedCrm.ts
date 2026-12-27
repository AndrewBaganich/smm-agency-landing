import type { CollectionSlug } from 'payload'

import { sql } from '@payloadcms/db-postgres'
import { getPayload } from 'payload'

import config from '../../src/payload.config.js'

export const PASSWORD = 'e2e-password'
const DAY_MS = 86400000
const inDays = (days: number) => new Date(Date.now() + days * DAY_MS).toISOString()

/** Fills an empty test database with one small agency. */
export const seedCrm = async () => {
  if (!process.env.TEST_DATABASE_URL) throw new Error('Set TEST_DATABASE_URL')
  const payload = await getPayload({ config })

  const collections: CollectionSlug[] = [
    'reminders',
    'expenses',
    'payments',
    'tasks',
    'shoots',
    'references',
    'messages',
    'clients',
    'inquiries',
    'push-subscriptions',
    'users',
  ]
  const context = { disableRevalidate: true }
  for (const collection of collections) {
    await payload.delete({ collection, where: { id: { exists: true } }, context })
  }
  await payload.delete({ collection: 'team', where: { name: { contains: 'Е2Е' } }, context })

  /** Team members need a photo, so they are added past the upload. */
  const addMember = async (name: string) => {
    const { rows } = await payload.db.drizzle.execute(sql`
      WITH photo AS (INSERT INTO "media" ("filename") VALUES (${`${crypto.randomUUID()}.png`}) RETURNING "id")
      INSERT INTO "team" ("name", "position", "photo_id") SELECT ${name}, 'SMM', "id" FROM photo
      RETURNING "id"`)
    return Number(rows[0].id)
  }
  const smm = await addMember('Олена Е2Е')
  const photographer = await addMember('Ігор Е2Е')

  const addUser = (
    email: string,
    role: 'admin' | 'editor' | 'manager' | 'specialist',
    member?: number,
  ) =>
    payload.create({
      collection: 'users',
      data: { name: email, email: `${email}@example.com`, password: PASSWORD, role, member },
      context,
    })
  await addUser('admin', 'admin')
  await addUser('editor', 'editor')
  await addUser('manager', 'manager')
  await addUser('smm', 'specialist', smm)
  await addUser('photographer', 'specialist', photographer)

  const addClient = (name: string, manager: number) =>
    payload.create({ collection: 'clients', data: { name, manager, status: 'active' } })
  const cafe = await addClient('Кав’ярня', smm)
  const bar = await addClient('Чужий бар', photographer)

  const addTask = (title: string, assignee: number, client: number) =>
    payload.create({
      collection: 'tasks',
      data: { title, assignee, client, status: 'todo', dueDate: inDays(0) },
    })
  await addTask('Сторіс про меню', smm, cafe.id)
  await addTask('Чужа задача', photographer, bar.id)

  const shoot = await payload.create({
    collection: 'shoots',
    data: {
      title: 'Зимове меню',
      client: cafe.id,
      startsAt: inDays(1),
      people: [photographer],
      status: 'planned',
      props: [{ name: 'Скатертина' }, { name: 'Чашки' }],
    },
  })
  await payload.create({
    collection: 'inquiries',
    data: { name: 'Ірина Е2Е', phone: '+380670000002', channel: 'site', status: 'new' },
  })
  await payload.create({
    collection: 'payments',
    data: {
      client: cafe.id,
      service: 'Додаткова зйомка',
      amount: 5000,
      dueDate: inDays(1),
      status: 'unpaid',
      partner: photographer,
      shareType: 'percent',
      shareValue: 60,
    },
  })
  return { shoot: shoot.id }
}
