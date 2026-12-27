import type { LucideIcon } from 'lucide-react'

import React from 'react'

export const Empty = ({ icon: Icon, children }: { icon: LucideIcon; children: string }) => (
  <div className="card empty">
    <Icon aria-hidden size={36} strokeWidth={1.5} />
    <p>{children}</p>
  </div>
)
