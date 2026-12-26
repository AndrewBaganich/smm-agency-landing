import type { Project } from '@/payload-types'

/** Alternates restaurant and other projects, keeping the order within each group. */
export const mixProjects = (projects: Project[]): Project[] => {
  const gastro = projects.filter((project) => project.category === 'restaurant')
  const rest = projects.filter((project) => project.category !== 'restaurant')
  const length = Math.max(gastro.length, rest.length)

  return Array.from({ length }, (_, i) => [gastro[i], rest[i]])
    .flat()
    .filter(Boolean)
}
