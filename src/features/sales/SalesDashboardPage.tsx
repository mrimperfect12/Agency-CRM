import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Kanban, Scale, Target, TrendingUp } from 'lucide-react'
import { formatShortDate } from '@/lib/dates'
import { formatCurrency, formatPercent } from '@/lib/format'
import { salesDashboardApi } from '@/services'
import { ChartCard } from '@/components/shared/chart-card'
import { ChartLegend } from '@/components/shared/chart-legend'
import { ChartTooltip } from '@/components/shared/chart-tooltip'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { MetricCard } from '@/components/shared/metric-card'
import { PageHeader } from '@/components/shared/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { StatusBadge } from '@/components/shared/status-badge'
import { UserAvatar } from '@/components/shared/user-avatar'
import { Progress } from '@/components/ui/progress'
import { Button } from '@/components/ui/button'
import { SalesGoalDialog } from './SalesGoalDialog'

const TONE_FILL: Record<string, string> = {
  info: 'var(--info)',
  primary: 'var(--primary)',
  violet: '#8b5cf6',
  warning: 'var(--warning)',
  success: 'var(--success)',
  danger: 'var(--destructive)',
}

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function SalesDashboardPage() {
  const [goalTarget, setGoalTarget] = useState(() => {
    const stored = localStorage.getItem('sales-goal-target')
    return stored ? Number(stored) : 0
  })
  const [goalOpen, setGoalOpen] = useState(false)
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['sales-dashboard'],
    queryFn: salesDashboardApi.get,
  })

  const dashboard = data
    ? { ...data, goal: { ...data.goal, target: goalTarget, percent: goalTarget > 0 ? (data.goal.achieved / goalTarget) * 100 : 0 } }
    : undefined

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales Dashboard"
        description="Revenue against target, pipeline health, and team performance at a glance."
        actions={
          <Button variant="outline" onClick={() => setGoalOpen(true)}>
            <Target aria-hidden="true" />
            Set goal
          </Button>
        }
      />

      {isPending && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-28 rounded-2xl" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-12">
            <Skeleton className="h-80 rounded-2xl lg:col-span-7" />
            <Skeleton className="h-80 rounded-2xl lg:col-span-5" />
          </div>
        </div>
      )}
      {isError && (
        <ErrorState description="The sales dashboard could not be loaded." onRetry={() => refetch()} />
      )}

      {dashboard && (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Sales metrics">
            <MetricCard
              label="Pipeline value"
              value={formatCurrency(dashboard.pipelineValue.value, { compact: true })}
              icon={Kanban}
              delta={dashboard.pipelineValue.delta}
              trend={dashboard.pipelineValue.trend}
            />
            <MetricCard
              label="Won this quarter"
              value={formatCurrency(dashboard.wonThisMonth.value, { compact: true })}
              icon={TrendingUp}
              delta={dashboard.wonThisMonth.delta}
              trend={dashboard.wonThisMonth.trend}
              trendTone="success"
            />
            <MetricCard
              label="Win rate"
              value={formatPercent(dashboard.winRate.value)}
              icon={Target}
              delta={dashboard.winRate.delta}
              deltaLabel="points vs last month"
              trend={dashboard.winRate.trend}
              trendTone="success"
            />
            <MetricCard
              label="Average deal size"
              value={formatCurrency(dashboard.avgDealSize.value)}
              icon={Scale}
              delta={dashboard.avgDealSize.delta}
              trend={dashboard.avgDealSize.trend}
            />
          </section>

          <section className="grid gap-4 lg:grid-cols-12">
            <ChartCard
              className="lg:col-span-7"
              title="Revenue vs target"
              description="Monthly revenue against the sales target"
            >
              <ChartLegend
                items={[
                  { label: 'Revenue', color: 'var(--chart-1)' },
                  { label: 'Target', color: 'var(--chart-3)' },
                ]}
              />
              <ResponsiveContainer width="100%" height={268}>
                <ComposedChart data={dashboard.revenueVsTarget} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis
                    dataKey="month"
                    tickLine={false}
                    axisLine={false}
                    dy={8}
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  />
                  <YAxis
                    width={52}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickFormatter={(value) => formatCurrency(Number(value), { compact: true })}
                  />
                  <Tooltip
                    content={<ChartTooltip formatter={(value) => formatCurrency(value)} />}
                    cursor={{ fill: 'color-mix(in srgb, var(--primary) 8%, transparent)' }}
                  />
                  <Bar animationDuration={650} dataKey="revenue" name="Revenue" fill="var(--chart-1)" radius={[6, 6, 0, 0]} barSize={22} />
                  <Line animationDuration={650}
                    type="monotone"
                    dataKey="target"
                    name="Target"
                    stroke="var(--chart-3)"
                    strokeWidth={2.4}
                    strokeDasharray="5 4"
                    dot={{ r: 3, fill: 'var(--chart-3)', strokeWidth: 0 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              className="lg:col-span-5"
              title="Quarterly revenue goal"
              description={`${formatCurrency(dashboard.goal.achieved)} of ${formatCurrency(dashboard.goal.target)}`}
            >
              <div className="relative mx-auto h-[210px] w-full max-w-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <RadialBarChart
                    cx="50%"
                    cy="55%"
                    innerRadius="72%"
                    outerRadius="100%"
                    barSize={16}
                    startAngle={210}
                    endAngle={-30}
                    data={[{ name: 'Goal', value: Math.min(100, dashboard.goal.percent), fill: 'var(--chart-1)' }]}
                  >
                    <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                    <RadialBar dataKey="value" background={{ fill: 'var(--muted)' }} cornerRadius={10} />
                  </RadialBarChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-4">
                  <span className="text-3xl font-semibold tracking-tight tabular-nums">
                    {formatPercent(dashboard.goal.percent)}
                  </span>
                  <span className="mt-0.5 text-xs text-muted-foreground">of quarterly goal</span>
                </div>
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-3 text-center">
                <div className="glass-subtle rounded-xl px-3 py-2.5">
                  <dt className="text-[11px] text-muted-foreground">Achieved</dt>
                  <dd className="mt-0.5 text-sm font-semibold tabular-nums">{formatCurrency(dashboard.goal.achieved, { compact: true })}</dd>
                </div>
                <div className="glass-subtle rounded-xl px-3 py-2.5">
                  <dt className="text-[11px] text-muted-foreground">Target</dt>
                  <dd className="mt-0.5 text-sm font-semibold tabular-nums">{formatCurrency(dashboard.goal.target, { compact: true })}</dd>
                </div>
              </dl>
            </ChartCard>
          </section>

          <section className="grid gap-4 lg:grid-cols-12">
            <ChartCard
              className="lg:col-span-5"
              title="Pipeline by stage"
              description="Open deal value in each stage"
            >
              <ResponsiveContainer width="100%" height={220}>
                <BarChart
                  data={dashboard.stageBreakdown}
                  layout="vertical"
                  margin={{ top: 0, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                  <XAxis
                    type="number"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickFormatter={(value) => formatCurrency(Number(value), { compact: true })}
                  />
                  <YAxis
                    type="category"
                    dataKey="stage"
                    width={86}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  />
                  <Tooltip
                    content={<ChartTooltip formatter={(value) => formatCurrency(value)} />}
                    cursor={{ fill: 'color-mix(in srgb, var(--primary) 8%, transparent)' }}
                  />
                  <Bar animationDuration={650} dataKey="value" name="Pipeline value" radius={[0, 6, 6, 0]} barSize={18}>
                    {dashboard.stageBreakdown.map((entry) => (
                      <Cell key={entry.stage} fill={TONE_FILL[entry.tone] ?? 'var(--chart-1)'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              className="lg:col-span-4"
              title="Team leaderboard"
              description="Closed won this quarter"
            >
              <div className="space-y-3.5">
                {dashboard.leaderboard.map((member, index) => {
                  const percent = Math.min(100, (member.won / member.target) * 100)
                  return (
                    <div key={member.name} className="flex items-start gap-3">
                      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-2">
                            <UserAvatar name={member.name} size="xs" />
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-medium text-foreground">{member.name}</span>
                              <span className="block truncate text-[11px] text-muted-foreground">{member.role}</span>
                            </span>
                          </span>
                          <span className="shrink-0 text-sm font-semibold tabular-nums">{formatCurrency(member.won, { compact: true })}</span>
                        </div>
                        <div className="mt-2 flex items-center gap-2">
                          <Progress value={percent} className="h-1.5" />
                          <span className="w-9 shrink-0 text-right text-[11px] tabular-nums text-muted-foreground">{Math.round(percent)}%</span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </ChartCard>

            <ChartCard
              className="lg:col-span-3"
              title="Activity heatmap"
              description="Sales activity by weekday and week"
            >
              <div role="img" aria-label="Heatmap of sales activity by weekday and week. Darker squares mean more activity.">
                <div className="flex gap-1.5">
                  <div className="flex flex-col justify-between pb-0.5 pt-0.5 text-[10px] leading-none text-muted-foreground">
                    {DAY_LABELS.map((day) => (
                      <span key={day} className="h-4 leading-4">{day[0]}</span>
                    ))}
                  </div>
                  <div className="grid flex-1 grid-cols-12 gap-1" aria-hidden="true">
                    {DAY_LABELS.map((day, dayIndex) =>
                      Array.from({ length: 12 }).map((_, weekIndex) => {
                        const level = dashboard.heatmap[dayIndex]?.[weekIndex] ?? 0
                        return (
                          <span
                            key={`${day}-${weekIndex}`}
                            className="aspect-square rounded-[4px]"
                            style={{
                              background: `color-mix(in srgb, var(--primary) ${level === 0 ? 6 : 14 + level * 22}%, transparent)`,
                            }}
                          />
                        )
                      }),
                    )}
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-end gap-1.5 text-[10px] text-muted-foreground">
                  Less
                  {[1, 2, 3, 4].map((level) => (
                    <span
                      key={level}
                      className="size-2.5 rounded-[3px]"
                      style={{ background: `color-mix(in srgb, var(--primary) ${14 + level * 22}%, transparent)` }}
                      aria-hidden="true"
                    />
                  ))}
                  More
                </div>
              </div>
            </ChartCard>
          </section>

          <ChartCard
            title="Deals closing soon"
            description="Open deals with an expected close date in the next 14 days"
          >
            {dashboard.closingSoon.length === 0 ? (
              <EmptyState title="No deals closing soon" description="Deals with a close date in the next 14 days appear here." className="py-8" />
            ) : (
              <div className="divide-y divide-border/60">
                {dashboard.closingSoon.map((deal) => (
                  <div key={deal.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{deal.title}</p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {deal.client} · {deal.owner}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <StatusBadge status={deal.stageId.replace('stage-', '')} />
                      <div className="text-right">
                        <p className="text-sm font-semibold tabular-nums">{formatCurrency(deal.value)}</p>
                        <p className="text-[11px] text-muted-foreground">Closes {formatShortDate(deal.expectedCloseAt)}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ChartCard>
        </>
      )}

      <SalesGoalDialog
        open={goalOpen}
        onOpenChange={setGoalOpen}
        current={goalTarget}
        onSave={(target) => {
          setGoalTarget(target)
          localStorage.setItem('sales-goal-target', String(target))
        }}
      />
    </div>
  )
}
