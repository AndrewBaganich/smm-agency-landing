import { ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

export const Back = ({ href, children }: { href: string; children: string }) => (
  <Link className="back" href={href}>
    <ChevronLeft aria-hidden size={20} />
    {children}
  </Link>
)
