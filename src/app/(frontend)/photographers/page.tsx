import type { Metadata } from 'next'

import configPromise from '@payload-config'
import { getPayload } from 'payload'
import React from 'react'

import { ContactSection } from '@/components/Contact'
import { PhotographerTabs } from '@/components/PhotographerTabs'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import { SITE_NAME } from '@/utilities/site'

export default async function PhotographersPage() {
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'team',
    where: { specialty: { in: ['photographer', 'videographer'] } },
    sort: 'createdAt',
    pagination: false,
  })

  return (
    <>
      <section className="container py-20">
        <div className="mb-14 text-center">
          <p className="note -rotate-2">наші фотографи та відеограф</p>
          <h1 className="title mt-2">Фото та відео</h1>
        </div>

        <PhotographerTabs members={docs} />
      </section>
      <ContactSection
        title="Замовити зйомку"
        text="Залиште заявку, і ми підберемо фотографа під ваше завдання."
        defaultMessage="Хочу замовити фотозйомку."
      />
    </>
  )
}

const title = `Фото та відео | ${SITE_NAME}`

export const metadata: Metadata = {
  title,
  openGraph: mergeOpenGraph({ title, url: '/photographers' }),
}
