import configPromise from '@payload-config'
import Link from 'next/link'
import { getPayload } from 'payload'
import { mixProjects } from '@/utilities/mixProjects'

import { ProjectCard } from '@/components/ProjectCard'

type Props = {
  eyebrow?: string | null
  title?: string | null
}

export const PortfolioBlock: React.FC<Props> = async ({ eyebrow, title }) => {
  const payload = await getPayload({ config: configPromise })

  const projects = await payload.find({
    collection: 'projects',
    where: {
      featured: {
        equals: true,
      },
    },
    limit: 24,
    sort: '-createdAt',
  })

  return (
    <section id="portfolio" className="my-16 scroll-mt-24 rounded-[2.5rem] bg-greige py-20">
      <div className="container">
        <div className="mb-12 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            {eyebrow && <p className="note -rotate-2">{eyebrow}</p>}
            {title && <h2 className="title mt-2">{title}</h2>}
          </div>

          <Link href="/portfolio" className="btn btn-line self-start md:self-auto">
            Дивитися всі →
          </Link>
        </div>

        {projects.docs.length > 0 && (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {mixProjects(projects.docs).map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
