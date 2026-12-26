import React from 'react'

import type { Team } from '@/payload-types'

import { Media } from '@/components/Media'

/** Masonry gallery of a team member's works. */
export const Works: React.FC<{ works: Team['works']; limit?: number }> = ({ works, limit }) => (
  <div className="columns-2 gap-4 md:columns-3">
    {(works || []).slice(0, limit).map(
      (work) =>
        typeof work === 'object' && (
          <a
            key={work.id}
            href={work.url || undefined}
            target="_blank"
            rel="noopener noreferrer"
            className="mb-4 block break-inside-avoid overflow-hidden rounded-3xl bg-greige"
          >
            <Media
              resource={work}
              size="(max-width: 768px) 50vw, 33vw"
              imgClassName="h-auto w-full transition duration-500 hover:scale-105"
            />
          </a>
        ),
    )}
  </div>
)
