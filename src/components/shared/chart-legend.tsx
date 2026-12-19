export interface ChartLegendProps {
  items: { label: string; color: string }[]
}

/** Inline legend for charts. Recharts' own legend does not follow the glass theme well. */
export function ChartLegend({ items }: ChartLegendProps) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-1.5">
          <span
            className="size-2.5 shrink-0 rounded-sm"
            style={{ background: item.color }}
            aria-hidden="true"
          />
          {item.label}
        </span>
      ))}
    </div>
  )
}
