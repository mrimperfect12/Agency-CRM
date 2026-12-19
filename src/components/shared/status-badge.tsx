import { cn } from '@/lib/utils'
import { humanizeStatus, statusTone, TONE_CHIP, TONE_DOT, type Tone } from '@/lib/status'

export interface StatusBadgeProps {
  status: string
  label?: string
  tone?: Tone
  dot?: boolean
  className?: string
}

/** Status pill with text + dot, so status never depends on color only. */
export function StatusBadge({ status, label, tone, dot = true, className }: StatusBadgeProps) {
  const resolved = tone ?? statusTone(status)
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4',
        TONE_CHIP[resolved],
        className,
      )}
    >
      {dot && <span className={cn('size-1.5 shrink-0 rounded-full', TONE_DOT[resolved])} aria-hidden="true" />}
      {label ?? humanizeStatus(status)}
    </span>
  )
}
