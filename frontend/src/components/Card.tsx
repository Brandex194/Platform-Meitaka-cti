import type { ReactNode } from 'react'

interface CardProps {
  title: string
  children: ReactNode
  className?: string
  'data-testid'?: string
}

export function Card({ title, children, className, 'data-testid': testId }: CardProps) {
  return (
    <div
      data-testid={testId}
      className={`rounded-xl border border-slate-200 bg-white shadow-sm${className ? ` ${className}` : ''}`}
    >
      <div className="border-b border-slate-100 px-5 py-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          {title}
        </h2>
      </div>
      <div className="p-5">{children}</div>
    </div>
  )
}
