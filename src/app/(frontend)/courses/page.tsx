import type { Metadata } from 'next'

import React from 'react'

import { ContactSection } from '@/components/Contact'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import { SITE_NAME } from '@/utilities/site'

const topics = [
  { title: 'SMM з нуля', text: 'Як вести сторінку бренду: цілі, аудиторія, контент-план.' },
  { title: 'Мобільна зйомка', text: 'Світло, кадр і обробка фото та відео з телефона.' },
  { title: 'Reels та stories', text: 'Ідеї, сценарії та монтаж коротких відео.' },
  { title: 'Контент-стратегія', text: 'Як перетворити публікації на систему, що продає.' },
]

export default function CoursesPage() {
  return (
    <>
      <section className="container py-20 text-center">
        <p className="note -rotate-2">скоро відкриття</p>
        <h1 className="mt-3 text-[clamp(2.2rem,8vw,5rem)] font-bold uppercase leading-tight text-wine">
          Курси з SMM
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg leading-8">
          Ми готуємо навчання на основі нашої щоденної роботи з брендами. Залиште контакти, і ви
          дізнаєтеся про старт першими.
        </p>
        <a href="#contact" className="btn btn-wine mt-9">
          Хочу на курс
        </a>

        <div className="mt-16 grid grid-cols-1 gap-4 text-left sm:grid-cols-2 lg:grid-cols-4">
          {topics.map((topic) => (
            <article key={topic.title} className="rounded-[2rem] bg-white p-7">
              <span className="rounded-full bg-blush px-4 py-1 text-xs text-wine">скоро</span>
              <h2 className="mb-3 mt-6 text-lg font-semibold">{topic.title}</h2>
              <p className="text-sm leading-6 text-ink/70">{topic.text}</p>
            </article>
          ))}
        </div>
      </section>

      <ContactSection
        title="Список очікування"
        text="Залиште заявку, і ми напишемо, щойно відкриємо набір на курси."
        defaultMessage="Хочу дізнатися про старт курсів."
      />
    </>
  )
}

const title = `Курси з SMM | ${SITE_NAME}`

export const metadata: Metadata = {
  title,
  openGraph: mergeOpenGraph({ title, url: '/courses' }),
}
