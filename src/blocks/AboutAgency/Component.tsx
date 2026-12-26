import { Media } from '@/components/Media'
import type { AboutAgencyBlock as Props } from '@/payload-types'

export const AboutAgencyBlock: React.FC<Props> = ({
  eyebrow,
  title,
  description,
  image,
  stats,
}) => (
  <section id="about" className="my-16 scroll-mt-24 rounded-[2.5rem] bg-wine-dark py-20 text-paper">
    <div className="container grid grid-cols-1 items-center gap-14 md:grid-cols-2">
      <div>
        {eyebrow && <p className="note mb-4 -rotate-2 !text-blush">{eyebrow}</p>}
        {title && <h2 className="title mb-6">{title}</h2>}
        {description && <p className="max-w-xl text-lg leading-8 text-paper/80">{description}</p>}

        {Array.isArray(stats) && stats.length > 0 && (
          <div className="mt-10 grid grid-cols-3 gap-3">
            {stats.map((stat, index) => (
              <div key={index} className="rounded-3xl bg-blush p-5 text-wine-dark">
                <p className="font-display text-2xl font-bold">{stat.value}</p>
                <p className="mt-1 text-sm">{stat.label}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {image && typeof image === 'object' && (
        <div className="polaroid mx-auto w-full max-w-md rotate-2">
          <div className="relative aspect-square">
            <Media
              resource={image}
              fill
              size="(max-width: 768px) 100vw, 448px"
              imgClassName="object-cover"
            />
          </div>
        </div>
      )}
    </div>
  </section>
)
