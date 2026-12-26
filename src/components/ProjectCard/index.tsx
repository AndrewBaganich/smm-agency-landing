import Link from 'next/link'
import React from 'react'

import type { Project } from '@/payload-types'

import { Media } from '@/components/Media'
import { PROJECT_CATEGORIES } from '@/utilities/site'

export const ProjectCard: React.FC<{ project: Project }> = ({ project }) => (
  <article className="group rounded-[2rem] bg-white p-3 pb-7 transition duration-300 hover:-translate-y-1">
    <Link href={`/portfolio/${project.slug}`} className="block">
      <div className="relative mb-5 aspect-[3/4] overflow-hidden rounded-3xl bg-greige">
        {project.coverImage && typeof project.coverImage === 'object' && (
          <Media
            resource={project.coverImage}
            fill
            size="256px"
            imgClassName="object-cover object-top transition duration-500 group-hover:scale-105"
          />
        )}
      </div>

      {project.category && (
        <p className="mx-3 mb-3 inline-block rounded-full bg-blush px-4 py-1 text-xs text-wine">
          {PROJECT_CATEGORIES[project.category]}
        </p>
      )}

      <h3 className="px-3 text-2xl font-semibold group-hover:text-wine">{project.title}</h3>

      <p className="mx-3 mt-3 line-clamp-3 whitespace-pre-line text-sm leading-6 text-ink/70">
        {project.shortDescription}
      </p>
    </Link>
  </article>
)
