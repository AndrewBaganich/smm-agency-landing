'use client'

import { ArrowLeft, ArrowRight } from 'lucide-react'
import React, { useRef } from 'react'

/** Side-scrolling row with arrow buttons; swipes on touch screens. */
export const Slider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const track = useRef<HTMLDivElement>(null)

  const scroll = (direction: 1 | -1) => {
    const element = track.current
    element?.scrollBy({ left: direction * element.clientWidth * 0.8, behavior: 'smooth' })
  }

  const buttonClassName =
    'flex size-12 items-center justify-center rounded-full border border-wine text-wine transition hover:bg-wine hover:text-white'

  return (
    <>
      <div
        ref={track}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 pt-1 [scrollbar-width:none] [&>*]:w-64 [&>*]:shrink-0 [&>*]:snap-start"
      >
        {children}
      </div>
      <div className="mt-4 flex justify-end gap-3">
        <button type="button" aria-label="Назад" className={buttonClassName} onClick={() => scroll(-1)}>
          <ArrowLeft className="size-5" />
        </button>
        <button type="button" aria-label="Далі" className={buttonClassName} onClick={() => scroll(1)}>
          <ArrowRight className="size-5" />
        </button>
      </div>
    </>
  )
}
