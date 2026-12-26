import { getCachedGlobal } from '@/utilities/getGlobals'
import Link from 'next/link'
import React from 'react'

import { CMSLink } from '@/components/Link'
import { Logo } from '@/components/Logo/Logo'
import { DEFAULT_NAV, INSTAGRAM_URL, SITE_NAME } from '@/utilities/site'

export async function Footer() {
  const footerData = await getCachedGlobal('footer', 1)()

  const navItems = footerData?.navItems || []
  const linkClassName = 'text-sm text-white/80 transition hover:text-white'

  return (
    <footer className="mt-8 rounded-t-[2.5rem] bg-wine-dark text-white">
      <div className="container flex flex-col gap-10 py-14 md:flex-row md:items-center md:justify-between">
        <div>
          <Link href="/">
            <Logo />
          </Link>
          <p className="mt-5 text-sm text-white/70">Ужгород · Україна та Європа</p>
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-block text-sm underline underline-offset-4"
          >
            Instagram
          </a>
        </div>

        <nav className="flex flex-col gap-4 md:flex-row md:gap-8">
          {navItems.length > 0
            ? navItems.map(({ link }, i) => (
                <CMSLink key={i} {...link} className={linkClassName} />
              ))
            : DEFAULT_NAV.map(({ href, label }) => (
                <Link key={href} href={href} className={linkClassName}>
                  {label}
                </Link>
              ))}
        </nav>
      </div>

      <div className="border-t border-white/10">
        <p className="container py-5 text-xs text-white/60">
          © {new Date().getFullYear()} {SITE_NAME}
        </p>
      </div>
    </footer>
  )
}
