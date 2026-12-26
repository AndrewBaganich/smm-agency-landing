import configPromise from '@payload-config'
import Link from 'next/link'
import { getPayload } from 'payload'

import { Media } from '@/components/Media'
import { TEAM_ROLES } from '@/utilities/site'

type Props = {
  eyebrow?: string | null
  title?: string | null
}

export const TeamBlock: React.FC<Props> = async ({ eyebrow, title }) => {
  const payload = await getPayload({ config: configPromise })

  const team = await payload.find({
    collection: 'team',
    where: {
      featured: {
        equals: true,
      },
    },
    limit: 24,
    sort: 'createdAt',
  })

  return (
    <section id="team" className="container scroll-mt-24 py-16">
      <div className="mb-12 text-center">
        {eyebrow && <p className="note -rotate-2">{eyebrow}</p>}
        {title && <h2 className="title mx-auto mt-2 max-w-3xl">{title}</h2>}
      </div>

      <ul className="mb-14 grid grid-cols-1 gap-4 md:grid-cols-3">
        {TEAM_ROLES.map((role) => (
          <li key={role.title} className="rounded-[2rem] bg-blush/60 p-8 text-center">
            <p className="font-display text-5xl font-bold text-wine">
              {team.docs.filter((m) => m.specialty && role.values.includes(m.specialty)).length}
            </p>
            <h3 className="mt-3 text-lg font-semibold">{role.title}</h3>
            <p className="mt-2 text-sm leading-6 text-ink/70">{role.text}</p>
            {role.href && (
              <Link href={role.href} className="btn btn-line mt-6">
                Портфоліо
              </Link>
            )}
          </li>
        ))}
      </ul>

      <ul className="flex flex-wrap justify-center gap-x-4 gap-y-10 md:gap-x-8">
        {team.docs.map((member) => (
          <li key={member.id} className="w-40 text-center md:w-52">
            <Link href={`/team/${member.id}`} className="group block">
              <div className="relative mx-auto size-36 overflow-hidden rounded-full border-4 border-white bg-greige shadow-lg">
                {member.photo && typeof member.photo === 'object' && (
                  <Media
                    resource={member.photo}
                    fill
                    size="144px"
                    imgClassName="object-cover object-top transition duration-500 group-hover:scale-105"
                  />
                )}
              </div>
              <h3 className="note mt-4 !text-2xl">{member.name}</h3>
            </Link>
            <p className="mt-2 text-xs uppercase tracking-[0.14em]">{member.position}</p>
            {member.instagramUrl && (
              <a
                href={member.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-block text-sm text-wine underline underline-offset-4"
              >
                Instagram
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
