import Link from 'next/link'
import React from 'react'

export default function NotFound() {
  return (
    <div className="container py-28">
      <h1 className="text-7xl text-[#6F1D2B]">404</h1>
      <p className="mb-8 mt-4 text-lg">Такої сторінки не знайдено.</p>
      <Link href="/" className="btn btn-wine">
        На головну
      </Link>
    </div>
  )
}
