import configPromise from '@payload-config'
import { getPayload } from 'payload'
import React from 'react'

import { Media } from '@/components/Media'

// Logos whose artwork touches the edges would be cut off by the circle
const PADDED_LOGOS = ['karpatia', 'sobi']

/** "Who we work with": client logos in an endless side scroll. */
export async function ClientLogos() {
  const payload = await getPayload({ config: configPromise })
  const projects = await payload.find({ collection: 'projects', sort: 'createdAt', limit: 40 })
  const clients = projects.docs.filter((project) => project.logo && typeof project.logo === 'object')

  if (clients.length === 0) return null

  return (
    <section className="py-16 text-center">
      <h2 className="title container mb-10">З ким ми співпрацюємо</h2>
      <div className="overflow-hidden">
        <div className="marquee-x flex w-max py-2">
          {[0, 1].map((copy) => (
            <ul key={copy} className="flex" aria-hidden={copy === 1}>
              {clients.map(({ id, logo, title, slug }) => (
                <li key={id} className="pr-5">
                  <a
                    href={`/portfolio/${slug}`}
                    tabIndex={copy === 1 ? -1 : undefined}
                    className="relative block size-28 overflow-hidden rounded-full border border-wine/10 bg-white md:size-36"
                  >
                    {logo && typeof logo === 'object' && (
                      <Media
                        resource={logo}
                        alt={title}
                        fill
                        size="144px"
                        imgClassName={
                          PADDED_LOGOS.includes(slug!) ? 'object-contain p-4' : 'object-cover'
                        }
                      />
                    )}
                  </a>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </section>
  )
}
