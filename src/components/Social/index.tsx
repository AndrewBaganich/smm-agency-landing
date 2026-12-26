import React from 'react'

import { ClientLogos } from '@/components/ClientLogos'
import { INSTAGRAM_URL } from '@/utilities/site'

/** Client logos and an invitation to the agency's Instagram. */
export function Social() {
  return (
    <>
      <ClientLogos />

      <section className="container py-8">
        <div className="rounded-[2.5rem] bg-gradient-to-br from-blush via-paper to-blush px-8 py-16 text-center">
          <p className="note -rotate-2">backstage, ідеї та кейси</p>
          <h2 className="title mx-auto mb-6 mt-3 max-w-3xl">Ми в Instagram</h2>
          <p className="mx-auto mb-8 max-w-xl leading-7">
            Показуємо, як народжується контент: зйомки, тренди та роботи нашої команди.
          </p>
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="btn btn-wine">
            @kachkovska.agency
          </a>
        </div>
      </section>
    </>
  )
}
