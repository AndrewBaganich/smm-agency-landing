'use client'

import Link from 'next/link'
import React from 'react'

import type { Header as HeaderType } from '@/payload-types'

import { CMSLink } from '@/components/Link'
import { DEFAULT_NAV } from '@/utilities/site'

type Props = {
  data: HeaderType
  className?: string
  onNavigate?: () => void
}

export const HeaderNav: React.FC<Props> = ({ data, className, onNavigate }) => {
  const navItems = data?.navItems || []
  const linkClassName = 'text-sm font-medium transition hover:text-[#6F1D2B]'

  return (
    <nav className={className} onClick={onNavigate}>
      {navItems.length > 0
        ? navItems.map(({ link }, i) => (
            <CMSLink key={i} {...link} appearance="inline" className={linkClassName} />
          ))
        : DEFAULT_NAV.map(({ href, label }) => (
            <Link key={href} href={href} className={linkClassName}>
              {label}
            </Link>
          ))}

      <Link
        href="/#contact"
        className="btn btn-wine py-3"
      >
        Обговорити проєкт
      </Link>
    </nav>
  )
}
