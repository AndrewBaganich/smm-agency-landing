'use client'
import Link from 'next/link'
import { Menu, X } from 'lucide-react'
import { usePathname } from 'next/navigation'
import React, { useEffect, useState } from 'react'

import type { Header } from '@/payload-types'

import { Logo } from '@/components/Logo/Logo'
import { HeaderNav } from './Nav'

export const HeaderClient: React.FC<{ data: Header }> = ({ data }) => {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()

  useEffect(() => {
    setOpen(false)
  }, [pathname])

  return (
    <header className="sticky top-0 z-30 px-3 pt-3">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 rounded-full bg-white/90 py-2 pl-6 pr-2 shadow-[0_8px_30px_-12px_rgba(61,15,24,0.25)] backdrop-blur">
        <Link href="/" className="py-1 text-wine">
          <Logo />
        </Link>

        <HeaderNav data={data} className="hidden items-center gap-8 lg:flex" />

        <button
          type="button"
          className="p-3 lg:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? 'Закрити меню' : 'Відкрити меню'}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X className="size-6" /> : <Menu className="size-6" />}
        </button>
      </div>

      {open && (
        <div id="mobile-menu" className="mx-auto mt-2 max-w-7xl rounded-3xl bg-white shadow-lg lg:hidden">
          <HeaderNav
            data={data}
            className="container flex flex-col items-start gap-5 py-6"
            onNavigate={() => setOpen(false)}
          />
        </div>
      )}
    </header>
  )
}
