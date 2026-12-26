import type { Metadata } from 'next'

import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { mixProjects } from '@/utilities/mixProjects'
import React from 'react'

import { ClientLogos } from '@/components/ClientLogos'
import { ContactSection } from '@/components/Contact'
import { Slider } from '@/components/Slider'
import { ProjectCard } from '@/components/ProjectCard'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import { SITE_NAME } from '@/utilities/site'

export default async function PortfolioPage() {
  const payload = await getPayload({ config: configPromise })
  const projects = await payload.find({
    collection: 'projects',
    sort: '-createdAt',
    pagination: false,
  })

  return (
    <>
      <div className="container pb-4 pt-16">
        <p className="note -rotate-2">Портфоліо</p>
        <h1 className="title mb-12 mt-2">Наші проєкти</h1>

        {projects.docs.length > 0 ? (
          <Slider>
            {mixProjects(projects.docs).map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </Slider>
        ) : (
          <p className="text-lg text-[#555]">Незабаром тут з’являться наші роботи.</p>
        )}
      </div>
      <ClientLogos />
      <ContactSection />
    </>
  )
}

const title = `Портфоліо | ${SITE_NAME}`

export const metadata: Metadata = {
  title,
  openGraph: mergeOpenGraph({ title, url: '/portfolio' }),
}
