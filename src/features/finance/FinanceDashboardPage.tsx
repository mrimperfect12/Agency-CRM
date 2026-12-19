import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ArrowDownLeft, ArrowUpRight, CircleDollarSign, PiggyBank, ReceiptText, Wallet } from 'lucide-react'
import { formatDate } from '@/lib/dates'
import { formatCurrency } from '@/lib/format'
import { cn } from '@/lib/utils'
import { financeApi } from '@/services'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ChartCard } from '@/components/shared/chart-card'
import { ChartLegend } from '@/components/shared/chart-legend'
import { ChartTooltip } from '@/components/shared/chart-tooltip'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { MetricCard } from '@/components/shared/metric-card'
import { PageHeader } from '@/components/shared/page-header'

const PIE_COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', '#94a3b8', '#f472b6']

export function FinanceDashboardPage() {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['finance-dashboard'],
    queryFn: financeApi.dashboard,
  })

  const expenseTotal = data?.expenseBreakdown.reduce((sum, entry) => sum + entry.amount, 0) ?? 0

  return (
    <div className="space-y-6">
      <PageHeader
        title="Finance Dashboard"
        description="Revenue, expenses, profit, and cash position for the agency."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" asChild><Link to="/app/finance/transactions">Transactions</Link></Button>
            <Button asChild><Link to="/app/finance/invoices?new=1">New invoice</Link></Button>
          </div>
        }
      />

      {isPending && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-28 rounded-2xl" />)}
          </div>
          <div className="grid gap-4 lg:grid-cols-12">
            <Skeleton className="h-80 rounded-2xl lg:col-span-8" />
            <Skeleton className="h-80 rounded-2xl lg:col-span-4" />
          </div>
        </div>
      )}
      {isError && <ErrorState description="The finance dashboard could not be loaded." onRetry={() => refetch()} />}

      {data && (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Finance metrics">
            <MetricCard featured label="Revenue (this month)" value={formatCurrency(data.revenue.value, { compact: true })} icon={CircleDollarSign} delta={data.revenue.delta} trend={data.revenue.trend} trendTone="success" />
            <MetricCard label="Expenses (this month)" value={formatCurrency(data.expenses.value, { compact: true })} icon={Wallet} delta={data.expenses.delta} deltaLabel="vs last month" trend={data.expenses.trend} trendTone="warning" />
            <MetricCard label="Net profit" value={formatCurrency(data.netProfit.value, { compact: true })} icon={PiggyBank} delta={data.netProfit.delta} trend={data.netProfit.trend} trendTone="success" />
            <MetricCard label="Receivables outstanding" value={formatCurrency(data.receivables.value, { compact: true })} icon={ReceiptText} delta={data.receivables.delta} trend={data.receivables.trend} trendTone="success" />
          </section>

          <section className="grid gap-4 lg:grid-cols-12">
            <ChartCard className="lg:col-span-8" title="Cashflow" description="Revenue, expenses, and profit by month">
              <ChartLegend
                items={[
                  { label: 'Revenue', color: 'var(--chart-1)' },
                  { label: 'Expenses', color: 'var(--chart-4)' },
                  { label: 'Profit', color: 'var(--chart-3)' },
                ]}
              />
              <ResponsiveContainer width="100%" height={268}>
                <ComposedChart data={data.cashflow} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} dy={8} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} />
                  <YAxis width={50} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickFormatter={(value) => formatCurrency(Number(value), { compact: true })} />
                  <Tooltip
                    content={<ChartTooltip formatter={(value) => formatCurrency(value)} />}
                    cursor={{ fill: 'color-mix(in srgb, var(--primary) 8%, transparent)' }}
                  />
                  <Bar animationDuration={650} dataKey="revenue" name="Revenue" fill="var(--chart-1)" radius={[5, 5, 0, 0]} barSize={14} />
                  <Bar animationDuration={650} dataKey="expenses" name="Expenses" fill="var(--chart-4)" radius={[5, 5, 0, 0]} barSize={14} />
                  <Line animationDuration={650} type="monotone" dataKey="profit" name="Profit" stroke="var(--chart-3)" strokeWidth={2.4} dot={{ r: 3, fill: 'var(--chart-3)', strokeWidth: 0 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard className="lg:col-span-4" title="Invoice status" description="Count of invoices in each state">
              <ul className="space-y-2.5">
                {[
                  { label: 'Paid', value: data.invoiceSummary.paid, tone: 'bg-success' },
                  { label: 'Partial', value: data.invoiceSummary.partial, tone: 'bg-warning' },
                  { label: 'Outstanding (sent)', value: data.invoiceSummary.outstanding, tone: 'bg-info' },
                  { label: 'Overdue', value: data.invoiceSummary.overdue, tone: 'bg-destructive' },
                ].map((row) => (
                  <li key={row.label} className="glass-subtle flex items-center justify-between gap-3 rounded-xl px-3 py-3">
                    <span className="flex items-center gap-2.5 text-sm text-foreground">
                      <span className={cn('size-2 rounded-full', row.tone)} aria-hidden="true" />
                      {row.label}
                    </span>
                    <span className="text-lg font-semibold tabular-nums">{row.value}</span>
                  </li>
                ))}
              </ul>
              <Button variant="outline" className="mt-4 w-full" asChild>
                <Link to="/app/finance/invoices">View invoices</Link>
              </Button>
              <p className="mt-3 text-xs text-muted-foreground">
                Outstanding balance: <span className="font-medium text-foreground">{formatCurrency(data.receivables.value)}</span>
              </p>
            </ChartCard>
          </section>

          <section className="grid gap-4 lg:grid-cols-12">
            <ChartCard className="lg:col-span-6" title="Expenses by category" description="This month, preview allocation">
              <div className="flex flex-col items-center gap-4 sm:flex-row">
                <div className="relative h-[200px] w-[200px] shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Tooltip content={<ChartTooltip formatter={(value) => formatCurrency(value)} />} />
                      <Pie animationDuration={650} data={data.expenseBreakdown} dataKey="amount" nameKey="category" innerRadius={58} outerRadius={86} paddingAngle={2} strokeWidth={0}>
                        {data.expenseBreakdown.map((entry, index) => (
                          <Cell key={entry.category} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-lg font-semibold tabular-nums">{formatCurrency(expenseTotal, { compact: true })}</span>
                    <span className="text-[11px] text-muted-foreground">Total</span>
                  </div>
                </div>
                <ul className="w-full min-w-0 flex-1 space-y-2">
                  {data.expenseBreakdown.map((entry, index) => (
                    <li key={entry.category} className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
                        <span className="size-2.5 shrink-0 rounded-sm" style={{ background: PIE_COLORS[index % PIE_COLORS.length] }} aria-hidden="true" />
                        <span className="truncate">{entry.category}</span>
                      </span>
                      <span className="shrink-0 font-medium tabular-nums">{formatCurrency(entry.amount, { compact: true })}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </ChartCard>

            <ChartCard className="lg:col-span-6" title="Revenue by client" description="Top clients, preview allocation">
              <ResponsiveContainer width="100%" height={262}>
                <ComposedChart data={data.revenueByClient} layout="vertical" margin={{ top: 0, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                  <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickFormatter={(value) => formatCurrency(Number(value), { compact: true })} />
                  <YAxis type="category" dataKey="client" width={118} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} />
                  <Tooltip content={<ChartTooltip formatter={(value) => formatCurrency(value)} />} cursor={{ fill: 'color-mix(in srgb, var(--primary) 8%, transparent)' }} />
                  <Bar animationDuration={650} dataKey="amount" name="Revenue" fill="var(--chart-1)" radius={[0, 6, 6, 0]} barSize={16} />
                </ComposedChart>
              </ResponsiveContainer>
            </ChartCard>
          </section>

          <ChartCard title="Recent transactions" description="Latest income and expenses">
            {data.recentTransactions.length === 0 ? (
              <EmptyState title="No transactions yet" description="Recorded payments and expenses appear here." className="py-8" />
            ) : (
              <ul className="divide-y divide-border/60">
                {data.recentTransactions.map((txn) => (
                  <li key={txn.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl', txn.type === 'income' ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive')}>
                      {txn.type === 'income' ? <ArrowDownLeft className="size-4" aria-hidden="true" /> : <ArrowUpRight className="size-4" aria-hidden="true" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{txn.description}</p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">{formatDate(txn.date)} · {txn.client} · {txn.category}</p>
                    </div>
                    <span className={cn('shrink-0 text-sm font-semibold tabular-nums', txn.type === 'income' ? 'text-success' : 'text-destructive')}>
                      {txn.type === 'income' ? '+' : '−'}{formatCurrency(txn.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </ChartCard>
        </>
      )}
    </div>
  )
}
