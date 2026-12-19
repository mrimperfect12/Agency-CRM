import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Activity,
  CalendarClock,
  CircleDollarSign,
  FolderKanban,
  ListChecks,
  Percent,
  PieChart,
  Plus,
  ReceiptText,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react'
import { CURRENT_USER } from '@/config/site'
import { formatDate, formatDayLabel, formatRelative, formatTime, daysFromToday } from '@/lib/dates'
import { formatCurrency, formatPercent } from '@/lib/format'
import { cn } from '@/lib/utils'
import { dashboardApi } from '@/services'
import type { ActivityItem } from '@/types/models'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ChartCard } from '@/components/shared/chart-card'
import { ChartLegend } from '@/components/shared/chart-legend'
import { ChartTooltip } from '@/components/shared/chart-tooltip'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { MetricCard } from '@/components/shared/metric-card'
import { PageHeader } from '@/components/shared/page-header'
import { SegmentedControl } from '@/components/shared/segmented-control'

const ACTIVITY_ICON: Record<ActivityItem['type'], typeof Activity> = {
  lead: UserPlus,
  client: Users,
  project: FolderKanban,
  finance: CircleDollarSign,
  task: ListChecks,
  meeting: CalendarClock,
}

function dueLabel(date: string) {
  const days = daysFromToday(date)
  if (days < 0) return 'Overdue'
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return formatDayLabel(date)
}

function DashboardSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <Skeleton key={index} className="h-[7.5rem] rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-12">
        <Skeleton className="h-80 rounded-2xl lg:col-span-7" />
        <Skeleton className="h-80 rounded-2xl lg:col-span-5" />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-72 rounded-2xl" />
        ))}
      </div>
    </div>
  )
}

export function DashboardPage() {
  const [range, setRange] = useState<'6' | '12'>('12')
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['dashboard'],
    queryFn: dashboardApi.get,
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description={`Welcome back, ${CURRENT_USER.name.split(' ')[0]}. Here is how ${'the agency'} is doing today.`}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/app/finance/reports">
                <PieChart aria-hidden="true" />
                View reports
              </Link>
            </Button>
            <Button asChild>
              <Link to="/app/sales/leads?new=1">
                <Plus aria-hidden="true" />
                New lead
              </Link>
            </Button>
          </>
        }
      />

      {isPending && <DashboardSkeleton />}
      {isError && (
        <ErrorState description="The dashboard data could not be loaded." onRetry={() => refetch()} />
      )}

      {data && (
        <>
          <section aria-label="Key metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              featured
              label="Total revenue"
              value={formatCurrency(data.totalRevenue.value, { compact: true })}
              icon={Wallet}
              delta={data.totalRevenue.delta}
              deltaLabel="vs last year"
              trend={data.totalRevenue.trend}
              hint="Last 12 months"
            />
            <MetricCard
              label="Monthly recurring revenue"
              value={formatCurrency(data.mrr.value)}
              icon={TrendingUp}
              delta={data.mrr.delta}
              trend={data.mrr.trend}
              trendTone="success"
            />
            <MetricCard
              label="Total clients"
              value={String(data.totalClients.value)}
              icon={Users}
              delta={data.totalClients.delta}
              trend={data.totalClients.trend}
              trendTone="info"
            />
            <MetricCard
              label="Active projects"
              value={String(data.activeProjects.value)}
              icon={FolderKanban}
              delta={data.activeProjects.delta}
              trend={data.activeProjects.trend}
            />
            <MetricCard
              label="New leads"
              value={String(data.newLeads.value)}
              icon={UserPlus}
              delta={data.newLeads.delta}
              deltaLabel="in the last 30 days"
              trend={data.newLeads.trend}
            />
            <MetricCard
              label="Lead conversion rate"
              value={formatPercent(data.conversionRate.value)}
              icon={Percent}
              delta={data.conversionRate.delta}
              deltaLabel="points vs last month"
              trend={data.conversionRate.trend}
              trendTone="success"
            />
            <MetricCard
              label="Pending invoices"
              value={String(data.pendingInvoices.value)}
              icon={ReceiptText}
              delta={data.pendingInvoices.delta}
              goodDirection="down"
              trend={data.pendingInvoices.trend}
              trendTone="warning"
            />
            <MetricCard
              label="Outstanding payments"
              value={formatCurrency(data.outstandingPayments.value)}
              icon={CircleDollarSign}
              delta={data.outstandingPayments.delta}
              goodDirection="down"
              trend={data.outstandingPayments.trend}
              trendTone="warning"
            />
          </section>

          <section aria-label="Charts" className="grid gap-4 lg:grid-cols-12">
            <ChartCard
              className="lg:col-span-7"
              title="Revenue analytics"
              description="Revenue and expenses by month"
              action={
                <SegmentedControl
                  ariaLabel="Revenue chart range"
                  size="sm"
                  value={range}
                  onChange={setRange}
                  options={[
                    { value: '6', label: '6M' },
                    { value: '12', label: '12M' },
                  ]}
                />
              }
            >
              <ChartLegend
                items={[
                  { label: 'Revenue', color: 'var(--chart-1)' },
                  { label: 'Expenses', color: 'var(--chart-3)' },
                ]}
              />
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart
                  data={data.revenueSeries.slice(-Number(range))}
                  margin={{ top: 6, right: 6, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="dash-revenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.34} />
                      <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="dash-expenses" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--chart-3)" stopOpacity={0.22} />
                      <stop offset="100%" stopColor="var(--chart-3)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis
                    dataKey="month"
                    tickLine={false}
                    axisLine={false}
                    dy={8}
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={52}
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickFormatter={(value) => formatCurrency(Number(value), { compact: true })}
                  />
                  <Tooltip
                    content={<ChartTooltip formatter={(value) => formatCurrency(value)} />}
                    cursor={{ stroke: 'var(--border)' }}
                  />
                  <Area animationDuration={650}
                    type="monotone"
                    dataKey="revenue"
                    name="Revenue"
                    stroke="var(--chart-1)"
                    strokeWidth={2.4}
                    fill="url(#dash-revenue)"
                  />
                  <Area animationDuration={650}
                    type="monotone"
                    dataKey="expenses"
                    name="Expenses"
                    stroke="var(--chart-3)"
                    strokeWidth={2}
                    fill="url(#dash-expenses)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              className="lg:col-span-5"
              title="Lead acquisition"
              description="New leads and qualified leads by month"
            >
              <ChartLegend
                items={[
                  { label: 'New leads', color: 'var(--chart-1)' },
                  { label: 'Qualified', color: 'var(--chart-2)' },
                ]}
              />
              <ResponsiveContainer width="100%" height={260}>
                <ComposedChart data={data.leadSeries} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis
                    dataKey="month"
                    tickLine={false}
                    axisLine={false}
                    dy={8}
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  />
                  <YAxis
                    width={30}
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  />
                  <Tooltip
                    content={<ChartTooltip />}
                    cursor={{ fill: 'color-mix(in srgb, var(--primary) 8%, transparent)' }}
                  />
                  <Bar animationDuration={650} dataKey="leads" name="New leads" fill="var(--chart-1)" radius={[6, 6, 0, 0]} barSize={16} />
                  <Line animationDuration={650}
                    type="monotone"
                    dataKey="qualified"
                    name="Qualified"
                    stroke="var(--chart-2)"
                    strokeWidth={2.4}
                    dot={{ r: 3, fill: 'var(--chart-2)', strokeWidth: 0 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </ChartCard>
          </section>

          <section className="grid gap-4 lg:grid-cols-3">
            <ChartCard
              title="Recent activities"
              description="Latest actions across the agency"
              action={
                <Link to="/app/system/notifications" className="text-xs font-medium text-primary hover:underline">
                  View all
                </Link>
              }
              bodyClassName="space-y-0.5"
            >
              {data.activities.map((item) => {
                const Icon = ACTIVITY_ICON[item.type]
                return (
                  <div key={item.id} className="flex items-start gap-3 rounded-xl px-1.5 py-2">
                    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-snug text-foreground">
                        <span className="font-medium">{item.actor}</span>{' '}
                        <span className="text-muted-foreground">{item.action}</span>
                      </p>
                      <p className="mt-0.5 truncate text-xs font-medium text-foreground/80">{item.target}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{formatRelative(item.createdAt)}</p>
                    </div>
                  </div>
                )
              })}
            </ChartCard>

            <ChartCard
              title="Upcoming tasks"
              description="Open tasks due soon"
              action={
                <Link to="/app/operations/tasks" className="text-xs font-medium text-primary hover:underline">
                  View tasks
                </Link>
              }
              bodyClassName="space-y-1"
            >
              {data.upcomingTasks.length === 0 ? (
                <EmptyState icon={ListChecks} title="No upcoming tasks" description="New tasks appear here." className="py-8" />
              ) : (
                data.upcomingTasks.map((task) => {
                  const label = dueLabel(task.dueDate)
                  const late = daysFromToday(task.dueDate) <= 0
                  return (
                    <Link
                      key={task.id}
                      to="/app/operations/tasks"
                      className="flex items-start gap-3 rounded-xl px-1.5 py-2 transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="grid w-10 shrink-0 place-items-center rounded-lg bg-primary/10 px-1 py-1 text-center text-primary">
                        <span className="block text-[10px] font-medium uppercase leading-none">
                          {formatDate(task.dueDate, 'MMM')}
                        </span>
                        <span className="mt-0.5 block text-sm font-semibold leading-none tabular-nums">
                          {formatDate(task.dueDate, 'd')}
                        </span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-foreground">{task.title}</span>
                        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                          {task.assignee} · {task.project}
                        </span>
                        <span
                          className={cn(
                            'mt-1 inline-block text-[11px] font-medium',
                            late ? 'text-destructive' : 'text-muted-foreground',
                          )}
                        >
                          {label}
                        </span>
                      </span>
                    </Link>
                  )
                })
              )}
            </ChartCard>

            <ChartCard
              title="Upcoming meetings"
              description="Next calls on the calendar"
              action={
                <Link to="/app/sales/meetings" className="text-xs font-medium text-primary hover:underline">
                  View meetings
                </Link>
              }
              bodyClassName="space-y-1"
            >
              {data.upcomingMeetings.length === 0 ? (
                <EmptyState icon={CalendarClock} title="No meetings scheduled" description="New meetings appear here." className="py-8" />
              ) : (
                data.upcomingMeetings.map((meeting) => (
                  <Link
                    key={meeting.id}
                    to="/app/sales/meetings"
                    className="flex items-start gap-3 rounded-xl px-1.5 py-2 transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="grid w-10 shrink-0 place-items-center rounded-lg bg-chart-2/15 px-1 py-1 text-center text-[color:var(--chart-2)]">
                      <span className="block text-[10px] font-medium uppercase leading-none">
                        {formatDate(meeting.startsAt, 'MMM')}
                      </span>
                      <span className="mt-0.5 block text-sm font-semibold leading-none tabular-nums">
                        {formatDate(meeting.startsAt, 'd')}
                      </span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-foreground">{meeting.title}</span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                        {formatTime(meeting.startsAt)} · {meeting.location}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{meeting.company}</span>
                    </span>
                  </Link>
                ))
              )}
            </ChartCard>
          </section>
        </>
      )}
    </div>
  )
}
