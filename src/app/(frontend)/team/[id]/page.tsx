import type { Metadata } from 'next'

import configPromise from '@payload-config'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React, { cache } from 'react'

import { ContactSection } from '@/components/Contact'
import { Media } from '@/components/Media'
import { Works } from '@/components/Works'
import { SITE_NAME } from '@/utilities/site'

type Args = {
  params: Promise<{ id: string }>
}

export async function generateStaticParams() {
  const payload = await getPayload({ config: configPromise })
  const team = await payload.find({ collection: 'team', pagination: false, depth: 0 })

  return team.docs.map(({ id }) => ({ id: String(id) }))
}

const queryMember = cache(async (id: string) => {
  if (!/^\d{1,9}$/.test(id)) return null

  const payload = await getPayload({ config: configPromise })
  const result = await payload.find({
    collection: 'team',
    where: { id: { equals: Number(id) } },
    limit: 1,
    pagination: false,
  })

  return result.docs[0] || null
})

export default async function MemberPage({ params }: Args) {
  const member = await queryMember((await params).id)

  if (!member) notFound()

  return (
    <>
      <section className="container py-16">
        <div className="mb-14 flex flex-col items-center text-center">
          {member.photo && typeof member.photo === 'object' && (
            <div className="relative mb-8 size-40 overflow-hidden rounded-full border-4 border-white shadow-lg">
              <Media resource={member.photo} fill size="160px" imgClassName="object-cover object-top" />
            </div>
          )}
          <h1 className="title text-wine">{member.name}</h1>
          <p className="mt-3 text-sm uppercase tracking-[0.18em]">{member.position}</p>
          {member.bio && (
            <p className="mt-6 max-w-2xl whitespace-pre-line leading-8">{member.bio}</p>
          )}
          {member.instagramUrl && (
            <a
              href={member.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-line mt-7"
            >
              Instagram
            </a>
          )}
        </div>
        <Works works={member.works} />
      </section>
      <ContactSection />
    </>
  )
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const member = await queryMember((await params).id)

  return member ? { title: `${member.name} | ${SITE_NAME}` } : {}
}
