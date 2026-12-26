import type { Metadata } from 'next'

import type { Media, Page, Post, Config } from '../payload-types'

import { mergeOpenGraph } from './mergeOpenGraph'
import { getServerSideURL } from './getURL'
import { SITE_DESCRIPTION, SITE_NAME } from './site'

const getImageURL = (image?: Media | Config['db']['defaultIDType'] | null) => {
  const serverUrl = getServerSideURL()

  let url: string | undefined

  if (image && typeof image === 'object' && 'url' in image) {
    const ogUrl = image.sizes?.og?.url

    url = ogUrl ? serverUrl + ogUrl : serverUrl + image.url
  }

  return url
}

export const generateMeta = async (args: {
  doc: Partial<Page> | Partial<Post> | null
}): Promise<Metadata> => {
  const { doc } = args

  const heroImage = doc && 'hero' in doc ? doc.hero?.media : undefined
  const ogImage = getImageURL(doc?.meta?.image || heroImage)

  const pageTitle = doc?.meta?.title || (doc?.slug === 'home' ? null : doc?.title)
  const title = pageTitle ? `${pageTitle} | ${SITE_NAME}` : SITE_NAME
  const description = doc?.meta?.description || SITE_DESCRIPTION

  return {
    description,
    openGraph: mergeOpenGraph({
      description,
      images: ogImage
        ? [
            {
              url: ogImage,
            },
          ]
        : undefined,
      title,
      url: Array.isArray(doc?.slug) ? doc?.slug.join('/') : '/',
    }),
    title,
  }
}
