import clsx from 'clsx'
import React from 'react'

export const Logo = ({ className }: { className?: string }) => (
  <span className={clsx('inline-flex items-end leading-none', className)}>
    <span className="font-logo text-4xl">kachkovska</span>
    <span className="-ml-3 translate-y-2 text-[0.6rem] tracking-[0.2em]">agency</span>
  </span>
)
