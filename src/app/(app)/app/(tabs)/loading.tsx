import React from 'react'

/** Shown at once after a tap, while the page loads its data. */
export default function Loading() {
  return (
    <div aria-label="Завантаження" role="status">
      <div className="skeleton heading" />
      <div className="skeleton" />
      <div className="skeleton" />
      <div className="skeleton" />
    </div>
  )
}
