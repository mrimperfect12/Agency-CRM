import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AtSign, Heart, MessageCircle, Plus, Share2, Users } from 'lucide-react'
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatDateTime } from '@/lib/dates'
import { formatNumber, formatPercent } from '@/lib/format'
import { marketingApi } from '@/services'
import type { SocialPost } from '@/types/models'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ChartCard } from '@/components/shared/chart-card'
import { ChartLegend } from '@/components/shared/chart-legend'
import { ChartTooltip } from '@/components/shared/chart-tooltip'
import { DataTable, type Column } from '@/components/shared/data-table'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { MetricCard } from '@/components/shared/metric-card'
import { PageHeader } from '@/components/shared/page-header'
import { StatusBadge } from '@/components/shared/status-badge'

const columns: Column<SocialPost>[] = [
  {
    id: 'post',
    header: 'Post',
    sortValue: (post) => post.title.toLowerCase(),
    cell: (post) => (
      <div className="min-w-0">
        <p className="font-medium text-foreground">{post.title}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{post.client}</p>
      </div>
    ),
  },
  {
    id: 'platform',
    header: 'Platform',
    sortValue: (post) => post.platform,
    cell: (post) => <Badge tone="neutral">{post.platform}</Badge>,
  },
  {
    id: 'status',
    header: 'Status',
    sortValue: (post) => post.status,
    cell: (post) => <StatusBadge status={post.status} />,
  },
  {
    id: 'date',
    header: 'Date',
    sortValue: (post) => new Date(post.publishedAt).getTime(),
    cell: (post) => <span className="whitespace-nowrap text-sm text-muted-foreground">{formatDateTime(post.publishedAt)}</span>,
  },
  {
    id: 'impressions',
    header: 'Impressions',
    align: 'right',
    sortValue: (post) => post.impressions,
    cell: (post) => <span className="whitespace-nowrap text-sm font-medium tabular-nums">{formatNumber(post.impressions, true)}</span>,
  },
  {
    id: 'engagement',
    header: 'Likes · Comments · Shares',
    align: 'right',
    sortValue: (post) => post.likes + post.comments + post.shares,
    cell: (post) => (
      <span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
        {post.likes} · {post.comments} · {post.shares}
      </span>
    ),
  },
]

export function SocialPage() {
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['social'], queryFn: marketingApi.social })

  const stats = useMemo(() => {
    const accounts = data?.accounts ?? []
    const series = data?.series ?? []
    return {
      followers: accounts.reduce((sum, account) => sum + account.followers, 0),
      engagement: accounts.length === 0 ? 0 : accounts.reduce((sum, account) => sum + account.engagementRate, 0) / accounts.length,
      posts: data?.posts.length ?? 0,
      reach: series.length === 0 ? 0 : series[series.length - 1].reach,
    }
  }, [data])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Social Media"
        description="Connected accounts, reach and engagement trends, and recent post performance."
        actions={
          <Button variant="outline" disabled title="Connecting social accounts arrives in Phase 10">
            <Plus aria-hidden="true" />
            Connect account
            <Badge tone="neutral">Phase 10</Badge>
          </Button>
        }
      />

      {isError ? (
        <ErrorState description="Social data could not be loaded." onRetry={() => refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard compact label="Total followers" value={formatNumber(stats.followers, true)} icon={Users} hint={`${data?.accounts.length ?? 0} connected accounts`} loading={isPending} />
            <MetricCard compact label="Average engagement rate" value={formatPercent(stats.engagement)} icon={Heart} hint="Across connected accounts" loading={isPending} />
            <MetricCard compact label="Weekly reach" value={formatNumber(stats.reach, true)} icon={Share2} hint="Latest week" loading={isPending} />
            <MetricCard compact label="Posts tracked" value={String(stats.posts)} icon={MessageCircle} hint="Published, scheduled, draft" loading={isPending} />
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            <ChartCard className="lg:col-span-7" title="Reach and engagement" description="Weekly reach and engagement for the last 12 weeks (preview series)">
              <ChartLegend
                items={[
                  { label: 'Reach', color: 'var(--chart-1)' },
                  { label: 'Engagement', color: 'var(--chart-3)' },
                ]}
              />
              <ResponsiveContainer width="100%" height={260}>
                <ComposedChart data={data?.series ?? []} margin={{ top: 6, right: 0, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="social-reach-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="week" tickLine={false} axisLine={false} dy={8} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} />
                  <YAxis yAxisId="left" width={46} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickFormatter={(value) => formatNumber(Number(value), true)} />
                  <YAxis yAxisId="right" orientation="right" width={46} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickFormatter={(value) => formatNumber(Number(value), true)} />
                  <Tooltip
                    content={<ChartTooltip formatter={(value) => formatNumber(value)} />}
                    cursor={{ stroke: 'var(--border)', strokeWidth: 1 }}
                  />
                  <Area animationDuration={650} yAxisId="left" type="monotone" dataKey="reach" name="Reach" stroke="var(--chart-1)" strokeWidth={2.4} fill="url(#social-reach-fill)" />
                  <Line animationDuration={650} yAxisId="right" type="monotone" dataKey="engagement" name="Engagement" stroke="var(--chart-3)" strokeWidth={2.4} dot={{ r: 3, fill: 'var(--chart-3)', strokeWidth: 0 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard className="lg:col-span-5" title="Connected accounts" description="Client social profiles">
              {isPending && <div className="space-y-3">{Array.from({ length: 3 }).map((_, index) => <div key={index} className="h-20 animate-pulse rounded-xl bg-muted/60" />)}</div>}
              {!isPending && (data?.accounts.length ?? 0) === 0 && <EmptyState icon={AtSign} title="No accounts connected" description="Connected accounts appear here." className="py-8" />}
              <ul className="space-y-2.5">
                {data?.accounts.map((account) => (
                  <li key={account.id} className="glass-subtle flex items-center gap-3 rounded-xl p-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-sm font-semibold text-primary" aria-hidden="true">
                      {account.platform.slice(0, 2)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{account.handle}</p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">{account.client} · {account.platform}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold tabular-nums">{formatNumber(account.followers, true)}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{account.engagementRate}% eng.</p>
                    </div>
                  </li>
                ))}
              </ul>
            </ChartCard>
          </div>

          <DataTable
            data={data?.posts ?? []}
            columns={columns}
            rowKey={(post) => post.id}
            loading={isPending}
            pageSize={6}
            countLabel="posts"
            ariaLabel="Social posts table"
            emptyState={<EmptyState icon={AtSign} title="No posts yet" description="Posts appear here once published or scheduled." />}
          />
        </>
      )}
    </div>
  )
}
