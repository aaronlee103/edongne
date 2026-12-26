import Link from 'next/link'
import type { ReactNode } from 'react'

export default function ServiceHeader({title, description, category, action}: {
  title: string; description?: string; category?: string; action?: ReactNode
}) {
  return <header className="service-heading">
    <div>
      {category && <nav className="service-breadcrumb" aria-label="현재 위치"><Link href="/">홈</Link><span aria-hidden="true"> / </span><span>{category}</span></nav>}
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </div>
    {action && <div className="service-heading-action">{action}</div>}
  </header>
}
