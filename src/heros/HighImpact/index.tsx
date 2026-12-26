import Image from 'next/image'
import React from 'react'

import type { Page } from '@/payload-types'

import { CMSLink } from '@/components/Link'
import RichText from '@/components/RichText'

// Photos from the agency's Instagram, stored in public/hero
const columns = [
  { photos: [1, 2, 3], reverse: false },
  { photos: [4, 5, 6], reverse: true },
]

export const HighImpactHero: React.FC<Page['hero']> = ({ links, richText }) => (
  <section className="px-3 pt-3">
    <div className="mx-auto grid max-w-7xl overflow-hidden rounded-[2.5rem] bg-wine-dark text-paper lg:grid-cols-[1.1fr_0.9fr]">
      <div className="flex flex-col justify-center p-7 py-14 md:p-14">
        <p className="mb-8 inline-flex items-center gap-2 self-start rounded-full border border-white/20 px-4 py-2 text-xs uppercase tracking-[0.2em]">
          <span aria-hidden className="size-2 rounded-full bg-blush" />
          smm &amp; content agency
        </p>

        {richText && (
          <RichText
            className="mx-0 [&_br]:hidden [&_h1:empty]:hidden [&_h1]:mb-0 [&_h1]:text-[clamp(2.1rem,6.2vw,5rem)] [&_h1]:font-bold [&_h1]:uppercase [&_h1]:leading-[0.98] [&_h1]:tracking-tight [&_h1]:text-paper [&_h3:empty]:hidden [&_h3]:mt-6 [&_h3]:max-w-md [&_h3]:font-sans [&_h3]:text-lg [&_h3]:font-normal [&_h3]:leading-8 [&_h3]:text-paper/75 md:[&_h3]:text-xl"
            data={richText}
            enableGutter={false}
          />
        )}

        {Array.isArray(links) && links.length > 0 && (
          <ul className="mt-10 flex flex-col gap-3 sm:flex-row">
            {links.map(({ link }, i) => (
              <li key={i}>
                <CMSLink
                  {...link}
                  appearance="inline"
                  // Buttons still pointing at the home page lead to the contact form
                  url={link.url === '/' ? '/#contact' : link.url}
                  className={`btn w-full ${i === 0 ? 'btn-light' : 'border border-white/30 text-white hover:bg-white/10'}`}
                />
              </li>
            ))}
          </ul>
        )}

        <p className="mt-12 text-sm text-paper/60">Фото та відео · Ужгород · Україна та Європа</p>
      </div>

      <div
        aria-hidden
        className="grid h-[24rem] grid-cols-2 gap-3 overflow-hidden px-3 lg:h-[40rem]"
      >
        {columns.map(({ photos, reverse }) => (
          <div key={photos[0]} className="min-w-0">
            <div className="marquee-y" style={{ animationDirection: reverse ? 'reverse' : 'normal' }}>
              {[...photos, ...photos].map((photo, i) => (
                <div key={i} className="pb-3">
                  <div className="relative aspect-[4/5] overflow-hidden rounded-3xl">
                    <Image
                      src={`/hero/${photo}.jpg`}
                      alt=""
                      fill
                      priority={i === 0}
                      quality={100}
                      sizes="(max-width: 1024px) 50vw, 280px"
                      className="object-cover"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  </section>
)
