import type { ReactNode } from 'react'

interface CardProps {
  title: string
  children: ReactNode
  className?: string
  'data-testid'?: string
}

export function Card({ title, children, className, 'data-testid': testId }: CardProps) {
  return (
    <div data-testid={testId} className={`cti-card${className ? ` ${className}` : ''}`}>
      <div className="cti-card-header">
        <h2 className="cti-card-title">{title}</h2>
      </div>
      <div className="cti-card-body">{children}</div>
    </div>
  )
}
