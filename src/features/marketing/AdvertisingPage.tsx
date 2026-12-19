import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Megaphone, Plus } from 'lucide-react'
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatDate } from '@/lib/dates'
import { formatCurrency, formatNumber } from '@/lib/format'
import { marketingApi } from '@/services'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { ChartCard } from '@/components/shared/chart-card'
import { ChartLegend } from '@/components/shared/chart-legend'
import { ChartTooltip } from '@/components/shared/chart-tooltip'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { MetricCard } from '@/components/shared/metric-card'
import { PageHeader } from '@/components/shared/page-header'
import { StatusBadge } from '@/components/shared/status-badge'

export function AdvertisingPage() {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['campaigns'],
    queryFn: async () => {
      const [campaigns, series] = await Promise.all([marketingApi.campaigns(), marketingApi.adSeries()])
      return { campaigns, series }
    },
  })

  const stats = useMemo(() => {
    const campaigns = data?.campaigns ?? []
    const spend = campaigns.reduce((sum, campaign) => sum + campaign.spend, 0)
    const revenue = campaigns.reduce((sum, campaign) => sum + campaign.revenue, 0)
    return {
      spend,
      leads: campaigns.reduce((sum, campaign) => sum + campaign.leads, 0),
      revenue,
      conversions: campaigns.reduce((sum, campaign) => sum + campaign.conversions, 0),
      roas: spend === 0 ? 0 : revenue / spend,
      active: campaigns.filter((campaign) => campaign.status === 'active').length,
    }
  }, [data])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Advertising"
        description="Paid campaigns across search and social, with spend, leads, and return on ad spend."
        actions={
          <Button variant="outline" disabled title="Creating campaigns arrives in Phase 10">
            <Plus aria-hidden="true" />
            New campaign
            <Badge tone="neutral">Phase 10</Badge>
          </Button>
        }
      />

      {isError ? (
        <ErrorState description="Campaign data could not be loaded." onRetry={() => refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard compact label="Ad spend" value={formatCurrency(stats.spend, { compact: true })} icon={Megaphone} hint={`${stats.active} active campaigns`} loading={isPending} />
            <MetricCard compact label="Leads from ads" value={formatNumber(stats.leads)} icon={Megaphone} hint={`${stats.conversions} conversions`} loading={isPending} />
            <MetricCard compact label="Attributed revenue" value={formatCurrency(stats.revenue, { compact: true })} icon={Megaphone} hint="Preview attribution" loading={isPending} />
            <MetricCard compact label="Return on ad spend" value={`${stats.roas.toFixed(1)}x`} icon={Megaphone} hint="Revenue ÷ spend" loading={isPending} />
          </div>

          <ChartCard title="Spend, leads, and conversions" description="Weekly trend for the last 8 weeks (preview series)">
            <ChartLegend
              items={[
                { label: 'Spend', color: 'var(--chart-1)' },
                { label: 'Leads', color: 'var(--chart-3)' },
                { label: 'Conversions', color: 'var(--chart-2)' },
              ]}
            />
            <ResponsiveContainer width="100%" height={260}>
              <ComposedChart data={data?.series ?? []} margin={{ top: 6, right: 0, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis dataKey="week" tickLine={false} axisLine={false} dy={8} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} />
                <YAxis yAxisId="left" width={46} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickFormatter={(value) => formatCurrency(Number(value), { compact: true })} />
                <YAxis yAxisId="right" orientation="right" width={34} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} />
                <Tooltip
                  content={<ChartTooltip formatter={(value, name) => (name === 'Spend' ? formatCurrency(value) : formatNumber(value))} />}
                  cursor={{ fill: 'color-mix(in srgb, var(--primary) 8%, transparent)' }}
                />
                <Bar animationDuration={650} yAxisId="left" dataKey="spend" name="Spend" fill="var(--chart-1)" radius={[6, 6, 0, 0]} barSize={22} />
                <Line animationDuration={650} yAxisId="right" type="monotone" dataKey="leads" name="Leads" stroke="var(--chart-3)" strokeWidth={2.4} dot={{ r: 3, fill: 'var(--chart-3)', strokeWidth: 0 }} />
                <Line animationDuration={650} yAxisId="right" type="monotone" dataKey="conversions" name="Conversions" stroke="var(--chart-2)" strokeWidth={2.4} dot={{ r: 3, fill: 'var(--chart-2)', strokeWidth: 0 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartCard>

          {isPending && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => <div key={index} className="h-64 animate-pulse rounded-2xl bg-muted/60" />)}
            </div>
          )}

          {!isPending && (data?.campaigns.length ?? 0) === 0 && (
            <div className="surface rounded-2xl">
              <EmptyState icon={Megaphone} title="No campaigns yet" description="Paid campaigns appear here once created." />
            </div>
          )}

          {!isPending && (data?.campaigns.length ?? 0) > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {data?.campaigns.map((campaign) => {
                const spendPercent = campaign.budget === 0 ? 0 : Math.min(100, (campaign.spend / campaign.budget) * 100)
                const roas = campaign.spend === 0 ? 0 : campaign.revenue / campaign.spend
                return (
                  <article key={campaign.id} className="surface flex min-w-0 flex-col rounded-2xl p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="text-[15px] font-semibold tracking-tight text-foreground">{campaign.name}</h2>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">{campaign.client} · {campaign.owner}</p>
                      </div>
                      <StatusBadge status={campaign.status} />
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <Badge tone="primary">{campaign.platform}</Badge>
                      <Badge tone="neutral">{campaign.channel}</Badge>
                    </div>

                    <div className="mt-4">
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Budget used</span>
                        <span className="font-medium tabular-nums">{formatCurrency(campaign.spend, { compact: true })} / {formatCurrency(campaign.budget, { compact: true })}</span>
                      </div>
                      <Progress value={spendPercent} className="h-1.5" />
                    </div>

                    <dl className="mt-4 grid flex-1 grid-cols-3 gap-2 border-t border-border/60 pt-3">
                      <div>
                        <dt className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Leads</dt>
                        <dd className="mt-0.5 text-sm font-semibold tabular-nums">{campaign.leads}</dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Conv.</dt>
                        <dd className="mt-0.5 text-sm font-semibold tabular-nums">{campaign.conversions}</dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">ROAS</dt>
                        <dd className="mt-0.5 text-sm font-semibold tabular-nums">{roas.toFixed(1)}x</dd>
                      </div>
                    </dl>

                    <p className="mt-3 text-[11px] text-muted-foreground">
                      {formatDate(campaign.startDate)} – {formatDate(campaign.endDate)} · Revenue {formatCurrency(campaign.revenue, { compact: true })}
                    </p>
                  </article>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}
