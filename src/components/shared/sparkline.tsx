import { useId } from 'react'
import { Area, AreaChart, ResponsiveContainer } from 'recharts'
import { cn } from '@/lib/utils'

const TONE_COLOR: Record<string, string> = {
  primary: 'var(--primary)',
  success: 'var(--success)',
  danger: 'var(--destructive)',
  warning: 'var(--warning)',
  info: 'var(--info)',
  feature: 'var(--feature-accent)',
}

export interface SparklineProps {
  data: number[]
  tone?: 'primary' | 'success' | 'danger' | 'warning' | 'info' | 'feature'
  className?: string
}

/** Tiny decorative trend chart. The number beside it carries the real value. */
export function Sparkline({ data, tone = 'primary', className }: SparklineProps) {
  const gradientId = `spark-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const color = TONE_COLOR[tone] ?? TONE_COLOR.primary
  const points = data.map((value, index) => ({ index, value }))

  return (
    <div className={cn('h-10 w-24', className)} aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.35} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area animationDuration={650}
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={1.7}
            fill={`url(#${gradientId})`}
            isAnimationActive={false}
            dot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
