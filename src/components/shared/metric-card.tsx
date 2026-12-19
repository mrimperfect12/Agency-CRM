import { motion, useReducedMotion } from 'framer-motion'
import type { LucideIcon } from 'lucide-react'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Skeleton } from '@/components/ui/skeleton'
import { Sparkline } from './sparkline'

export interface MetricCardProps {
  label: string
  value: string
  icon?: LucideIcon
  delta?: number
  deltaLabel?: string
  goodDirection?: 'up' | 'down'
  trend?: number[]
  trendTone?: 'primary' | 'success' | 'danger' | 'warning' | 'info'
  hint?: string
  loading?: boolean
  compact?: boolean
  /** Dark ink card for the one primary metric of a dashboard. */
  featured?: boolean
  className?: string
}

/** KPI card with optional delta pill and sparkline. Glass by default, ink when featured. */
export function MetricCard({
  label,
  value,
  icon: Icon,
  delta,
  deltaLabel = 'vs last month',
  goodDirection = 'up',
  trend,
  trendTone,
  hint,
  loading = false,
  compact = false,
  featured = false,
  className,
}: MetricCardProps) {
  const reduceMotion = useReducedMotion()

  if (loading) {
    return (
      <div className={cn('glass rounded-2xl', compact ? 'p-4' : 'p-4 sm:p-5', className)}>
        <div className="flex items-start justify-between gap-3">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="size-8 rounded-[10px]" />
        </div>
        <Skeleton className="mt-4 h-7 w-28" />
        <Skeleton className="mt-3 h-3 w-32" />
      </div>
    )
  }

  const isGood =
    delta === undefined ? undefined : goodDirection === 'up' ? delta >= 0 : delta <= 0
  const DeltaIcon = delta !== undefined && delta < 0 ? ArrowDownRight : ArrowUpRight
  const tone = isGood === undefined ? 'neutral' : isGood ? 'success' : 'danger'
  const mutedText = featured ? 'text-[var(--feature-muted)]' : 'text-muted-foreground'

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduceMotion ? { duration: 0 } : { duration: 0.24, ease: 'easeOut' }}
      className={cn(
        'flex min-w-0 flex-col rounded-2xl p-4 transition-transform duration-200 hover:-translate-y-px sm:p-5',
        featured ? 'feature-card' : 'glass',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className={cn('text-[12.5px] font-medium leading-none', mutedText)}>{label}</p>
        {Icon && (
          <span
            className={cn(
              'grid size-8 shrink-0 place-items-center rounded-[10px]',
              featured ? 'bg-[var(--feature-tile)] text-[var(--feature-accent)]' : 'bg-muted text-muted-foreground',
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
          </span>
        )}
      </div>

      <p
        className={cn(
          'type-metric mt-3',
          featured ? 'text-[var(--feature-fg)]' : 'text-foreground',
          compact && !featured && 'text-[1.5rem]',
        )}
      >
        {value}
      </p>

      <div className="mt-3 flex min-w-0 items-end justify-between gap-3">
        <div className="min-w-0">
          {delta !== undefined ? (
            <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs">
              <span
                className={cn(
                  'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-4 tabular-nums',
                  featured
                    ? tone === 'success'
                      ? 'bg-[var(--feature-tile)] text-[var(--feature-success)]'
                      : tone === 'danger'
                        ? 'bg-[var(--feature-tile)] text-[var(--feature-danger)]'
                        : 'bg-[var(--feature-tile)] text-[var(--feature-muted)]'
                    : tone === 'success'
                      ? 'bg-success/10 text-success'
                      : tone === 'danger'
                        ? 'bg-destructive/10 text-destructive'
                        : 'bg-muted text-muted-foreground',
                )}
              >
                <DeltaIcon className="size-3" aria-hidden="true" />
                {Math.abs(delta).toFixed(1)}%
              </span>
              <span className={cn('truncate', mutedText)}>{deltaLabel}</span>
            </span>
          ) : hint ? (
            <span className={cn('text-xs', mutedText)}>{hint}</span>
          ) : null}
        </div>
        {trend && trend.length > 1 && (
          <Sparkline
            data={trend}
            tone={featured ? 'feature' : (trendTone ?? (tone === 'danger' ? 'danger' : 'primary'))}
            className="h-8 w-20 shrink-0"
          />
        )}
      </div>
    </motion.div>
  )
}
