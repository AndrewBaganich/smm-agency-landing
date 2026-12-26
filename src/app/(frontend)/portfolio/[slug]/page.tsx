import type { Metadata } from 'next'

import configPromise from '@payload-config'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React, { cache } from 'react'

import { ContactSection } from '@/components/Contact'
import { Media } from '@/components/Media'
import { getServerSideURL } from '@/utilities/getURL'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import { PROJECT_CATEGORIES, SITE_NAME } from '@/utilities/site'

type Args = {
  params: Promise<{ slug: string }>
}

export async function generateStaticParams() {
  const payload = await getPayload({ config: configPromise })
  const projects = await payload.find({
    collection: 'projects',
    pagination: false,
    select: { slug: true },
  })

  return projects.docs.map(({ slug }) => ({ slug }))
}

const queryProject = cache(async (slug: string) => {
  const payload = await getPayload({ config: configPromise })
  const result = await payload.find({
    collection: 'projects',
    where: { slug: { equals: decodeURIComponent(slug) } },
    limit: 1,
    pagination: false,
  })

  return result.docs[0] || null
})

export default async function ProjectPage({ params }: Args) {
  const project = await queryProject((await params).slug)

  if (!project) notFound()

  const { title, client, category, coverImage, logo, shortDescription, instagramUrl } = project

  return (
    <>
      <article className="container py-16">
        <Link href="/portfolio" className="text-sm font-medium text-[#6F1D2B]">
          ← Усі проєкти
        </Link>

        <div className="mt-10 grid grid-cols-1 items-start gap-12 md:grid-cols-2">
          <div className="polaroid !pb-3">
            {coverImage && typeof coverImage === 'object' && (
              <Media
                resource={coverImage}
                priority
                size="(max-width: 768px) 100vw, 50vw"
                imgClassName="h-auto w-full"
              />
            )}
          </div>

          <div>
            {logo && typeof logo === 'object' && (
              <div className="relative mb-8 size-24 overflow-hidden rounded-full bg-white">
                <Media resource={logo} fill size="96px" imgClassName="object-contain" />
              </div>
            )}

            {category && (
              <p className="mb-4 text-xs font-medium uppercase tracking-[0.28em] text-[#6F1D2B]">
                {PROJECT_CATEGORIES[category]}
              </p>
            )}

            <h1 className="title mb-6 text-wine">{title}</h1>
            {client && client !== title && <p className="mb-4 text-[#555]">Клієнт: {client}</p>}
            <p className="max-w-xl whitespace-pre-line text-lg leading-8 text-[#4A4A4A]">
              {shortDescription}
            </p>

            {instagramUrl && (
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-line mt-8"
              >
                Переглянути в Instagram →
              </a>
            )}
          </div>
        </div>
      </article>
      <ContactSection />
    </>
  )
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const project = await queryProject((await params).slug)

  if (!project) return {}

  const title = `${project.title} | ${SITE_NAME}`
  const image = typeof project.coverImage === 'object' ? project.coverImage?.url : null

  return {
    title,
    description: project.shortDescription,
    openGraph: mergeOpenGraph({
      title,
      description: project.shortDescription,
      url: `/portfolio/${project.slug}`,
      images: image ? [{ url: getServerSideURL() + image }] : undefined,
    }),
  }
}
