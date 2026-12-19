import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface ChartCardProps {
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
  footer?: ReactNode
  className?: string
  bodyClassName?: string
}

/** Solid panel with a compact header. Used for charts, lists, and info panels. */
export function ChartCard({
  title,
  description,
  action,
  children,
  footer,
  className,
  bodyClassName,
}: ChartCardProps) {
  return (
    <section className={cn('surface flex min-w-0 flex-col rounded-2xl p-4 sm:p-5', className)}>
      <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h3 className="type-card-title text-foreground">{title}</h3>
          {description && <p className="type-description mt-1 text-muted-foreground">{description}</p>}
        </div>
        {action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
      </div>
      <div className={cn('min-w-0 flex-1', bodyClassName)}>{children}</div>
      {footer && <div className="mt-4 border-t border-border/70 pt-3">{footer}</div>}
    </section>
  )
}
