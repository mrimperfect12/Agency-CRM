import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'
import { TONE_CHIP, type Tone } from '@/lib/status'

export interface BadgeProps extends ComponentProps<'span'> {
  tone?: Tone
}

export function Badge({ tone = 'neutral', className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4',
        TONE_CHIP[tone],
        className,
      )}
      {...props}
    />
  )
}
