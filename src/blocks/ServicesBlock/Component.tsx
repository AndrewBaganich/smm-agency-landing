import configPromise from '@payload-config'
import { getPayload } from 'payload'

type Props = {
  eyebrow?: string | null
  title?: string | null
}

export const ServicesBlock: React.FC<Props> = async ({ eyebrow, title }) => {
  const payload = await getPayload({ config: configPromise })

  const services = await payload.find({
    collection: 'services',
    limit: 12,
    sort: 'createdAt',
  })

  return (
    <section id="services" className="container scroll-mt-24 py-16">
      <div className="mb-12 text-center">
        {eyebrow && <p className="note -rotate-2">{eyebrow}</p>}
        {title && <h2 className="title mt-2">{title}</h2>}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {services.docs.map((service, index) => (
          <article
            key={service.id}
            className="group rounded-[2rem] bg-white p-7 transition duration-300 hover:-translate-y-1 hover:bg-blush"
          >
            <span className="mb-8 inline-block rounded-full border border-wine/30 px-4 py-1 text-xs text-wine">
              {String(index + 1).padStart(2, '0')}
            </span>
            <h3 className="mb-3 text-lg font-semibold">{service.title}</h3>
            <p className="text-sm leading-6 text-ink/70">{service.shortDescription}</p>
          </article>
        ))}
      </div>
    </section>
  )
}
