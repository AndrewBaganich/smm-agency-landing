'use client'

import React, { useState } from 'react'

import type { Team } from '@/payload-types'

import { Media } from '@/components/Media'
import { Works } from '@/components/Works'

/** Pick a photographer by photo to see their works. */
export const PhotographerTabs: React.FC<{ members: Team[] }> = ({ members }) => {
  const [active, setActive] = useState(0)
  const member = members[active]

  return (
    <>
      <div className="mb-12 flex flex-wrap justify-center gap-4 md:gap-8">
        {members.map(({ id, name, photo }, i) => (
          <button
            key={id}
            type="button"
            aria-pressed={i === active}
            onClick={() => setActive(i)}
            className="group flex w-24 flex-col items-center gap-3 md:w-40"
          >
            <span
              className={`relative block size-24 overflow-hidden rounded-full border-4 bg-greige transition md:size-36 ${
                i === active ? 'border-wine' : 'border-white opacity-60 group-hover:opacity-100'
              }`}
            >
              {photo && typeof photo === 'object' && (
                <Media resource={photo} fill size="144px" imgClassName="object-cover object-top" />
              )}
            </span>
            <span className={`text-sm font-semibold ${i === active ? 'text-wine' : ''}`}>{name}</span>
          </button>
        ))}
      </div>

      <div className="rounded-[2.5rem] bg-white p-6 md:p-10">
        {member && (
          <div className="mb-8 text-center">
            <h2 className="text-2xl font-semibold">{member.name}</h2>
            <p className="mt-1 text-sm text-ink/70">{member.position}</p>
            {member.bio && (
              <p className="mx-auto mt-4 max-w-2xl whitespace-pre-line leading-7">{member.bio}</p>
            )}
            {member.instagramUrl && (
              <a
                href={member.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-block text-sm text-wine underline underline-offset-4"
              >
                Instagram
              </a>
            )}
          </div>
        )}

        {member?.works?.length ? (
          <Works key={member.id} works={member.works} />
        ) : (
          <p className="py-16 text-center text-ink/70">Роботи скоро з’являться тут.</p>
        )}
      </div>
    </>
  )
}
