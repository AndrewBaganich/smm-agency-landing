import Link from 'next/link'
import React from 'react'

const columns = [
  {
    badge: 'скоро',
    title: 'Навчаємо',
    text: 'Готуємо курси для тих, хто хоче вести соцмережі професійно.',
    items: ['SMM з нуля', 'Мобільна фото- та відеозйомка', 'Reels та stories', 'Контент-стратегія'],
    href: '/courses',
    cta: 'Дізнатися про курси',
    className: 'bg-blush',
  },
  {
    badge: 'агенція',
    title: 'Співпраця',
    text: 'Беремо на себе контент і соцмережі вашого бренду.',
    items: ['SMM-ведення під ключ', 'Фото та рекламні відео', 'SMM-стратегії', 'Запуск таргету'],
    href: '/#contact',
    cta: 'Замовити послуги',
    className: 'bg-greige',
  },
]

export const Directions = () => (
  <section className="container grid grid-cols-1 gap-5 py-8 lg:grid-cols-2">
    {columns.map((column) => (
      <div key={column.title} className={`flex flex-col rounded-[2.5rem] p-8 md:p-12 ${column.className}`}>
        <p className="note -rotate-3 self-start">{column.badge}</p>
        <h2 className="title mb-4 mt-2 text-wine">{column.title}</h2>
        <p className="mb-8 max-w-md leading-7">{column.text}</p>
        <ul className="mb-10 space-y-3">
          {column.items.map((item) => (
            <li key={item} className="flex items-center gap-3 border-b border-wine/15 pb-3">
              <span aria-hidden className="text-wine">
                ✦
              </span>
              {item}
            </li>
          ))}
        </ul>
        <Link href={column.href} className="btn btn-wine mt-auto self-start">
          {column.cta}
        </Link>
      </div>
    ))}
  </section>
)
