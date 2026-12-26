import configPromise from '@payload-config'
import { getPayload } from 'payload'
import React from 'react'

import { CONTACT_FORM_TITLE, INSTAGRAM_URL } from '@/utilities/site'
import { ContactForm } from './ContactForm'

type Props = {
  title?: string
  text?: string
  defaultMessage?: string
}

export async function ContactSection({
  title = 'Обговорімо ваш проєкт',
  text = 'Залиште заявку: ми зателефонуємо, розпитаємо про ваш бренд і запропонуємо формат співпраці.',
  defaultMessage,
}: Props) {
  const payload = await getPayload({ config: configPromise })
  const forms = await payload.find({
    collection: 'forms',
    where: { title: { equals: CONTACT_FORM_TITLE } },
    limit: 1,
    depth: 0,
  })
  const form = forms.docs[0]

  return (
    <section id="contact" className="container scroll-mt-24 py-8">
      <div className="grid grid-cols-1 gap-10 rounded-[2.5rem] bg-wine p-6 text-white md:grid-cols-2 md:p-12">
        <div className="max-w-md">
          <p className="note mb-4 -rotate-2 !text-blush">напишіть нам</p>
          <h2 className="title mb-6">{title}</h2>
          <p className="leading-8 text-white/80">{text}</p>
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-8 inline-block border-b border-white/50 pb-1 text-sm font-medium hover:border-white"
          >
            Або напишіть в Instagram →
          </a>
        </div>

        {form && <ContactForm formID={form.id} defaultMessage={defaultMessage} />}
      </div>
    </section>
  )
}
