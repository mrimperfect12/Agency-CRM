import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowDownRight, ArrowUpRight, Minus, Search, Plus } from 'lucide-react'
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'
import { marketingApi } from '@/services'
import type { Keyword } from '@/types/models'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DataTable, type Column } from '@/components/shared/data-table'
import { ChartCard } from '@/components/shared/chart-card'
import { ChartLegend } from '@/components/shared/chart-legend'
import { ChartTooltip } from '@/components/shared/chart-tooltip'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { MetricCard } from '@/components/shared/metric-card'
import { PageHeader } from '@/components/shared/page-header'
import { StatusBadge } from '@/components/shared/status-badge'

function movement(keyword: Keyword) {
  const delta = keyword.previousPosition - keyword.position
  if (delta > 0) return { icon: ArrowUpRight, text: `+${delta}`, className: 'text-emerald-600 dark:text-emerald-400', label: `Up ${delta} places` }
  if (delta < 0) return { icon: ArrowDownRight, text: `${delta}`, className: 'text-destructive', label: `Down ${Math.abs(delta)} places` }
  return { icon: Minus, text: '0', className: 'text-muted-foreground', label: 'No change' }
}

export function SeoPage() {
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['seo'], queryFn: marketingApi.seo })

  const stats = useMemo(() => {
    const projects = data?.projects ?? []
    const keywords = data?.keywords ?? []
    return {
      keywords: keywords.length,
      avgPosition: projects.length === 0 ? 0 : projects.reduce((sum, project) => sum + project.avgPosition, 0) / projects.length,
      traffic: projects.reduce((sum, project) => sum + project.traffic, 0),
      top3: projects.reduce((sum, project) => sum + project.top3, 0),
    }
  }, [data])

  const columns: Column<Keyword>[] = [
    {
      id: 'keyword',
      header: 'Keyword',
      sortValue: (keyword) => keyword.keyword.toLowerCase(),
      cell: (keyword) => (
        <div className="min-w-0">
          <p className="font-medium text-foreground">{keyword.keyword}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{keyword.client} · {keyword.url}</p>
        </div>
      ),
    },
    {
      id: 'position',
      header: 'Position',
      sortValue: (keyword) => keyword.position,
      cell: (keyword) => {
        const move = movement(keyword)
        const Icon = move.icon
        return (
          <span className="inline-flex items-center gap-2 whitespace-nowrap">
            <span className="font-semibold tabular-nums">#{keyword.position}</span>
            <span className={cn('inline-flex items-center gap-0.5 text-xs font-medium', move.className)} title={move.label}>
              <Icon className="size-3.5" aria-hidden="true" />
              {move.text}
              <span className="sr-only">{move.label}</span>
            </span>
          </span>
        )
      },
    },
    {
      id: 'volume',
      header: 'Volume',
      align: 'right',
      sortValue: (keyword) => keyword.volume,
      cell: (keyword) => <span className="whitespace-nowrap text-sm tabular-nums">{formatNumber(keyword.volume)}/mo</span>,
    },
    {
      id: 'difficulty',
      header: 'Difficulty',
      sortValue: (keyword) => keyword.difficulty,
      cell: (keyword) => (
        <div className="flex min-w-[120px] items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary" style={{ width: `${keyword.difficulty}%` }} />
          </div>
          <span className="w-7 text-right text-xs tabular-nums text-muted-foreground">{keyword.difficulty}</span>
        </div>
      ),
    },
    {
      id: 'project',
      header: 'Project',
      sortValue: (keyword) => keyword.project,
      cell: (keyword) => <span className="whitespace-nowrap text-sm text-muted-foreground">{keyword.project}</span>,
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="SEO"
        description="Keyword rankings, organic traffic, and project health across client websites."
        actions={
          <Button variant="outline" disabled title="Connecting search data arrives in Phase 10">
            <Plus aria-hidden="true" />
            Add project
            <Badge tone="neutral">Phase 10</Badge>
          </Button>
        }
      />

      {isError && <ErrorState description="SEO data could not be loaded." onRetry={() => refetch()} />}

      {!isError && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard compact label="Tracked keywords" value={String(stats.keywords)} icon={Search} hint="Across all projects" loading={isPending} />
            <MetricCard compact label="Average position" value={`#${stats.avgPosition.toFixed(1)}`} icon={Search} hint="Lower is better" loading={isPending} />
            <MetricCard compact label="Monthly organic traffic" value={formatNumber(stats.traffic, true)} icon={Search} hint="Visits from search" loading={isPending} />
            <MetricCard compact label="Top 3 rankings" value={String(stats.top3)} icon={Search} hint="Keywords in positions 1–3" loading={isPending} />
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            <ChartCard className="lg:col-span-7" title="Organic traffic and position" description="Weekly trend for the last 12 weeks (preview series)">
              <ChartLegend
                items={[
                  { label: 'Traffic (visits)', color: 'var(--chart-1)' },
                  { label: 'Average position', color: 'var(--chart-3)' },
                ]}
              />
              <ResponsiveContainer width="100%" height={260}>
                <ComposedChart data={data?.series ?? []} margin={{ top: 6, right: 0, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="week" tickLine={false} axisLine={false} dy={8} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} />
                  <YAxis yAxisId="left" width={48} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickFormatter={(value) => formatNumber(Number(value), true)} />
                  <YAxis yAxisId="right" orientation="right" reversed domain={[1, 12]} width={34} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickFormatter={(value) => `#${value}`} />
                  <Tooltip
                    content={
                      <ChartTooltip
                        formatter={(value, name) => (name === 'Average position' ? `#${Number(value).toFixed(1)}` : formatNumber(value))}
                      />
                    }
                    cursor={{ fill: 'color-mix(in srgb, var(--primary) 8%, transparent)' }}
                  />
                  <Bar animationDuration={650} yAxisId="left" dataKey="traffic" name="Traffic (visits)" fill="var(--chart-1)" radius={[6, 6, 0, 0]} barSize={20} />
                  <Line animationDuration={650} yAxisId="right" type="monotone" dataKey="position" name="Average position" stroke="var(--chart-3)" strokeWidth={2.4} dot={{ r: 3, fill: 'var(--chart-3)', strokeWidth: 0 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard className="lg:col-span-5" title="SEO projects" description="Client websites under management">
              {isPending && <div className="space-y-3">{Array.from({ length: 3 }).map((_, index) => <div key={index} className="h-28 animate-pulse rounded-xl bg-muted/60" />)}</div>}
              {!isPending && (data?.projects.length ?? 0) === 0 && <EmptyState icon={Search} title="No SEO projects" description="Projects appear here once added." className="py-8" />}
              <div className="space-y-2.5">
                {data?.projects.map((project) => (
                  <div key={project.id} className="glass-subtle rounded-xl p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">{project.client}</p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">{project.domain} · {project.owner}</p>
                      </div>
                      <StatusBadge status={project.status} label={project.status === 'active' ? 'Active' : 'Paused'} />
                    </div>
                    <dl className="mt-3 grid grid-cols-4 gap-2 text-center">
                      <div><dt className="text-[10px] uppercase tracking-wide text-muted-foreground">Avg pos</dt><dd className="mt-0.5 text-sm font-semibold tabular-nums">#{project.avgPosition}</dd></div>
                      <div><dt className="text-[10px] uppercase tracking-wide text-muted-foreground">Top 3</dt><dd className="mt-0.5 text-sm font-semibold tabular-nums">{project.top3}</dd></div>
                      <div><dt className="text-[10px] uppercase tracking-wide text-muted-foreground">Keywords</dt><dd className="mt-0.5 text-sm font-semibold tabular-nums">{project.keywords}</dd></div>
                      <div><dt className="text-[10px] uppercase tracking-wide text-muted-foreground">Traffic</dt><dd className="mt-0.5 text-sm font-semibold tabular-nums">{formatNumber(project.traffic, true)}</dd></div>
                    </dl>
                  </div>
                ))}
              </div>
            </ChartCard>
          </div>

          <DataTable
            data={data?.keywords ?? []}
            columns={columns}
            rowKey={(keyword) => keyword.id}
            loading={isPending}
            pageSize={8}
            countLabel="keywords"
            ariaLabel="Tracked keywords table"
            emptyState={<EmptyState icon={Search} title="No keywords tracked" description="Tracked keywords appear here." />}
          />
        </>
      )}
    </div>
  )
}
