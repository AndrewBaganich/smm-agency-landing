import type { Payload } from 'payload'

/** Clients and colleagues to choose from when adding a task or a shoot. */
export const loadChoices = async (payload: Payload) => {
  const options = { sort: 'name', depth: 0, pagination: false } as const
  const [clients, team] = await Promise.all([
    payload.find({
      collection: 'clients',
      where: { status: { equals: 'active' } },
      select: { name: true },
      ...options,
    }),
    payload.find({ collection: 'team', select: { name: true }, ...options }),
  ])
  return { clients: clients.docs, team: team.docs }
}
