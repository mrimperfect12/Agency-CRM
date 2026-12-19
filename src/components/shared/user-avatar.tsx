import { cn, hashString } from '@/lib/utils'
import { initials } from '@/lib/format'

const TONES = [
  'bg-[#5558cf]',
  'bg-[#117c6b]',
  'bg-[#a8660f]',
  'bg-[#b0507a]',
  'bg-[#2f72ab]',
  'bg-[#6a55b8]',
]

const SIZES = {
  xs: 'size-6 text-[10px]',
  sm: 'size-8 text-[11px]',
  md: 'size-10 text-xs',
  lg: 'size-12 text-sm',
} as const

export interface UserAvatarProps {
  name: string
  size?: keyof typeof SIZES
  className?: string
}

/** Deterministic initials avatar. No external images. */
export function UserAvatar({ name, size = 'sm', className }: UserAvatarProps) {
  const tone = TONES[hashString(name) % TONES.length]
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-grid shrink-0 select-none place-items-center rounded-full font-semibold text-white ring-2 ring-white/80 dark:ring-white/10',
        tone,
        SIZES[size],
        className,
      )}
    >
      {initials(name)}
    </span>
  )
}
