import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Download, LineChart, PieChart, TrendingUp, Wallet } from 'lucide-react'
import { downloadCsv } from '@/lib/csv'
import { formatCurrency, formatPercent } from '@/lib/format'
import { financeApi } from '@/services'
import { Button } from '@/components/ui/button'
import { ChartCard } from '@/components/shared/chart-card'
import { ChartLegend } from '@/components/shared/chart-legend'
import { ChartTooltip } from '@/components/shared/chart-tooltip'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { MetricCard } from '@/components/shared/metric-card'
import { PageHeader } from '@/components/shared/page-header'
import { SegmentedControl } from '@/components/shared/segmented-control'

type Range = '3' | '6' | '12'

export function ReportsPage() {
  const [range, setRange] = useState<Range>('6')
  const months = Number(range)

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['finance-report', months],
    queryFn: () => financeApi.report(months),
  })

  const handleExport = () => {
    if (!data) return
    downloadCsv(
      `northstar-financial-report-${months}m.csv`,
      [
        ['Month', 'Revenue', 'Expenses', 'Profit'],
        ...data.series.map((point) => [point.month, point.revenue, point.expenses, point.profit]),
      ],
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description="Revenue, expenses, and profit over time, with breakdowns by client and category."
        actions={
          <Button variant="outline" onClick={handleExport} disabled={!data || data.series.length === 0}>
            <Download aria-hidden="true" />
            Export CSV
          </Button>
        }
      />

      <SegmentedControl
        ariaLabel="Report range"
        value={range}
        onChange={setRange}
        options={[
          { value: '3', label: 'Last 3 months' },
          { value: '6', label: 'Last 6 months' },
          { value: '12', label: 'Last 12 months' },
        ]}
      />

      {isError && <ErrorState description="The report could not be loaded." onRetry={() => refetch()} />}

      {!isError && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard compact label="Total revenue" value={formatCurrency(data?.totals.revenue ?? 0)} icon={TrendingUp} hint={`Last ${months} months`} loading={isPending} />
            <MetricCard compact label="Total expenses" value={formatCurrency(data?.totals.expenses ?? 0)} icon={Wallet} hint={`Last ${months} months`} loading={isPending} />
            <MetricCard compact label="Net profit" value={formatCurrency(data?.totals.profit ?? 0)} icon={LineChart} hint="Revenue minus expenses" loading={isPending} />
            <MetricCard compact label="Profit margin" value={formatPercent(data?.totals.margin ?? 0)} icon={PieChart} hint="Profit ÷ revenue" loading={isPending} />
          </div>

          <ChartCard title="Revenue, expenses, and profit" description={`Monthly totals for the last ${months} months`}>
            <ChartLegend
              items={[
                { label: 'Revenue', color: 'var(--chart-1)' },
                { label: 'Expenses', color: 'var(--chart-4)' },
                { label: 'Profit', color: 'var(--chart-3)' },
              ]}
            />
            <ResponsiveContainer width="100%" height={280}>
              <ComposedChart data={data?.series ?? []} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis dataKey="month" tickLine={false} axisLine={false} dy={8} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} />
                <YAxis width={52} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickFormatter={(value) => formatCurrency(Number(value), { compact: true })} />
                <Tooltip
                  content={<ChartTooltip formatter={(value) => formatCurrency(value)} />}
                  cursor={{ fill: 'color-mix(in srgb, var(--primary) 8%, transparent)' }}
                />
                <Bar animationDuration={650} dataKey="revenue" name="Revenue" fill="var(--chart-1)" radius={[5, 5, 0, 0]} barSize={16} />
                <Bar animationDuration={650} dataKey="expenses" name="Expenses" fill="var(--chart-4)" radius={[5, 5, 0, 0]} barSize={16} />
                <Line animationDuration={650} type="monotone" dataKey="profit" name="Profit" stroke="var(--chart-3)" strokeWidth={2.4} dot={{ r: 3, fill: 'var(--chart-3)', strokeWidth: 0 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartCard>

          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard title="Revenue by client" description="Preview allocation across top clients">
              {isPending && <div className="h-[260px] animate-pulse rounded-xl bg-muted/60" />}
              {data && (
                <ResponsiveContainer width="100%" height={260}>
                  <ComposedChart data={data.byClient} layout="vertical" margin={{ top: 0, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                    <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickFormatter={(value) => formatCurrency(Number(value), { compact: true })} />
                    <YAxis type="category" dataKey="client" width={118} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} />
                    <Tooltip content={<ChartTooltip formatter={(value) => formatCurrency(value)} />} cursor={{ fill: 'color-mix(in srgb, var(--primary) 8%, transparent)' }} />
                    <Bar animationDuration={650} dataKey="amount" name="Revenue" fill="var(--chart-1)" radius={[0, 6, 6, 0]} barSize={16} />
                  </ComposedChart>
                </ResponsiveContainer>
              )}
            </ChartCard>

            <ChartCard title="Expenses by category" description="Preview allocation across expense categories">
              {isPending && <div className="h-[260px] animate-pulse rounded-xl bg-muted/60" />}
              {data && data.byCategory.length === 0 && <EmptyState icon={Wallet} title="No expense data" description="Expense categories appear here." className="py-10" />}
              {data && data.byCategory.length > 0 && (
                <ResponsiveContainer width="100%" height={260}>
                  <ComposedChart data={data.byCategory} layout="vertical" margin={{ top: 0, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                    <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickFormatter={(value) => formatCurrency(Number(value), { compact: true })} />
                    <YAxis type="category" dataKey="category" width={92} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} />
                    <Tooltip content={<ChartTooltip formatter={(value) => formatCurrency(value)} />} cursor={{ fill: 'color-mix(in srgb, var(--primary) 8%, transparent)' }} />
                    <Bar animationDuration={650} dataKey="amount" name="Expenses" fill="var(--chart-4)" radius={[0, 6, 6, 0]} barSize={16} />
                  </ComposedChart>
                </ResponsiveContainer>
              )}
            </ChartCard>
          </div>
        </>
      )}
    </div>
  )
}
