import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { MessagesSquare, Star } from 'lucide-react'
import { formatRelative } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { feedbackApi } from '@/services'
import type { Feedback } from '@/types/models'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ChartCard } from '@/components/shared/chart-card'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { MetricCard } from '@/components/shared/metric-card'
import { PageHeader } from '@/components/shared/page-header'
import { SearchInput } from '@/components/shared/search-input'

const CATEGORIES: Feedback['category'][] = ['General', 'Project', 'Service', 'Support', 'Billing']

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((value) => (
        <Star
          key={value}
          className={cn('size-4', value <= rating ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/30')}
          aria-hidden="true"
        />
      ))}
    </span>
  )
}

export function ClientFeedbackPage() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<'all' | Feedback['category']>('all')
  const [ratingFilter, setRatingFilter] = useState<'all' | '5' | '4' | '3' | '2' | '1'>('all')

  const { data: feedback = [], isPending, isError, refetch } = useQuery({
    queryKey: ['feedback'],
    queryFn: feedbackApi.list,
  })

  const stats = useMemo(() => {
    const total = feedback.length
    const average = total === 0 ? 0 : feedback.reduce((sum, item) => sum + item.rating, 0) / total
    const distribution = [5, 4, 3, 2, 1].map((rating) => ({
      rating,
      count: feedback.filter((item) => item.rating === rating).length,
    }))
    return {
      total,
      average,
      positive: feedback.filter((item) => item.rating >= 4).length,
      attention: feedback.filter((item) => item.rating <= 3).length,
      distribution,
    }
  }, [feedback])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return feedback
      .filter((item) => {
        if (category !== 'all' && item.category !== category) return false
        if (ratingFilter !== 'all' && item.rating !== Number(ratingFilter)) return false
        if (q && !`${item.client} ${item.project} ${item.content} ${item.submittedBy}`.toLowerCase().includes(q)) return false
        return true
      })
      .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
  }, [category, feedback, ratingFilter, search])

  const hasFilters = Boolean(search) || category !== 'all' || ratingFilter !== 'all'

  return (
    <div className="space-y-6">
      <PageHeader
        title="Client Feedback"
        description="What clients say about projects, service, and support. Use it to spot happy clients and fix issues early."
      />

      {isError ? (
        <ErrorState description="Feedback could not be loaded." onRetry={() => refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard compact label="Average rating" value={isPending ? '—' : `${stats.average.toFixed(1)} / 5`} icon={Star} hint={`${stats.total} responses`} loading={isPending} />
            <MetricCard compact label="Positive (4–5 stars)" value={String(stats.positive)} icon={Star} hint="Promoters and happy clients" loading={isPending} />
            <MetricCard compact label="Needs attention (1–3 stars)" value={String(stats.attention)} icon={MessagesSquare} hint="Follow up with these clients" loading={isPending} />
            <MetricCard compact label="Response rate" value="60%" icon={MessagesSquare} hint="10 of 17 active clients replied (preview)" loading={isPending} />
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            <ChartCard className="lg:col-span-4" title="Rating distribution" description="Responses by star rating">
              <div className="space-y-2.5">
                {stats.distribution.map((row) => {
                  const percent = stats.total === 0 ? 0 : (row.count / stats.total) * 100
                  return (
                    <div key={row.rating} className="flex items-center gap-3 text-sm">
                      <span className="flex w-10 shrink-0 items-center gap-1 text-muted-foreground">
                        {row.rating}
                        <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                      </span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-amber-400 transition-[width] duration-500" style={{ width: `${percent}%` }} />
                      </div>
                      <span className="w-6 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{row.count}</span>
                    </div>
                  )
                })}
              </div>
            </ChartCard>

            <div className="lg:col-span-8">
              <div className="surface mb-4 flex flex-col gap-2 rounded-2xl p-2.5 sm:flex-row sm:items-center">
                <SearchInput value={search} onChange={setSearch} placeholder="Search feedback, clients…" className="w-full sm:max-w-xs" />
                <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:justify-end">
                  <Select value={category} onValueChange={(value) => setCategory(value as 'all' | Feedback['category'])}>
                    <SelectTrigger aria-label="Filter by category" className="w-full sm:w-36"><SelectValue placeholder="Category" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All categories</SelectItem>
                      {CATEGORIES.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Select value={ratingFilter} onValueChange={(value) => setRatingFilter(value as typeof ratingFilter)}>
                    <SelectTrigger aria-label="Filter by rating" className="w-full sm:w-32"><SelectValue placeholder="Rating" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All ratings</SelectItem>
                      {[5, 4, 3, 2, 1].map((value) => <SelectItem key={value} value={String(value)}>{value} stars</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {isPending && (
                <div className="space-y-3">
                  {Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-28 rounded-2xl" />)}
                </div>
              )}

              {!isPending && filtered.length === 0 && (
                <div className="surface rounded-2xl">
                  <EmptyState
                    icon={MessagesSquare}
                    title={hasFilters ? 'No feedback matches your filters' : 'No feedback yet'}
                    description={hasFilters ? 'Try a different search or filter.' : 'Feedback from clients appears here.'}
                    action={hasFilters ? <button type="button" className="text-sm font-medium text-primary hover:underline" onClick={() => { setSearch(''); setCategory('all'); setRatingFilter('all') }}>Clear filters</button> : undefined}
                  />
                </div>
              )}

              {!isPending && filtered.length > 0 && (
                <ul className="space-y-3">
                  {filtered.map((item) => (
                    <li key={item.id} className="surface rounded-2xl p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground">{item.client}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">{item.project}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <Stars rating={item.rating} />
                          <Badge tone="neutral">{item.category}</Badge>
                        </div>
                      </div>
                      <p className="mt-3 text-sm leading-relaxed text-foreground/90">“{item.content}”</p>
                      <p className="mt-2.5 text-[11px] text-muted-foreground">{item.submittedBy} · {formatRelative(item.createdAt)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
