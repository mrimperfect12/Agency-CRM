export interface TooltipEntry {
  name?: string | number
  value?: number | string
  color?: string
  dataKey?: string | number
}

export interface ChartTooltipProps {
  active?: boolean
  payload?: readonly TooltipEntry[]
  label?: string | number
  formatter?: (value: number, name?: string) => string
  labelFormatter?: (label: string | number) => string
}

/** Clean solid tooltip for all Recharts charts. */
export function ChartTooltip({ active, payload, label, formatter, labelFormatter }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  return (
    <div className="pointer-events-none min-w-[9rem] rounded-[10px] border border-border bg-popover px-3 py-2 text-xs shadow-pop">
      {label !== undefined && (
        <p className="mb-1.5 font-semibold text-foreground">
          {labelFormatter ? labelFormatter(label) : label}
        </p>
      )}
      <div className="space-y-1">
        {payload.map((entry, index) => (
          <div
            key={`${entry.dataKey ?? entry.name ?? index}`}
            className="flex items-center justify-between gap-4"
          >
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2 shrink-0 rounded-full" style={{ background: entry.color }} aria-hidden="true" />
              {entry.name}
            </span>
            <span className="font-medium tabular-nums text-foreground">
              {typeof entry.value === 'number' && formatter
                ? formatter(entry.value, typeof entry.name === 'string' ? entry.name : undefined)
                : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
