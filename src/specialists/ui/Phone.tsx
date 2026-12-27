import { Phone as PhoneIcon } from 'lucide-react'
import React from 'react'

export const Phone = ({ number }: { number: string }) => (
  <a className="button plain" href={`tel:${number.replace(/[^+\d]/g, '')}`}>
    <PhoneIcon aria-hidden size={18} />
    {number}
  </a>
)
