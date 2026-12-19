import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CalendarRange, Plus } from 'lucide-react'
import { formatDate } from '@/lib/dates'
import { marketingApi } from '@/services'
import type { ContentItem } from '@/types/models'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DataTable, type Column } from '@/components/shared/data-table'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { MetricCard } from '@/components/shared/metric-card'
import { PageHeader } from '@/components/shared/page-header'
import { SearchInput } from '@/components/shared/search-input'
import { StatusBadge } from '@/components/shared/status-badge'

const STATUS_LABEL: Record<ContentItem['status'], string> = {
  idea: 'Idea',
  draft: 'Draft',
  in_review: 'In review',
  approved: 'Approved',
  scheduled: 'Scheduled',
  published: 'Published',
}

const TYPES: ContentItem['type'][] = ['Blog', 'Social', 'Email', 'Video', 'Ad']

export function ContentCalendarPage() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<'all' | ContentItem['status']>('all')
  const [type, setType] = useState<'all' | ContentItem['type']>('all')

  const { data: items = [], isPending, isError, refetch } = useQuery({ queryKey: ['content'], queryFn: marketingApi.content })

  const stats = useMemo(
    () => ({
      total: items.length,
      inReview: items.filter((item) => item.status === 'in_review').length,
      scheduled: items.filter((item) => item.status === 'scheduled' || item.status === 'approved').length,
      published: items.filter((item) => item.status === 'published').length,
    }),
    [items],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items
      .filter((item) => {
        if (status !== 'all' && item.status !== status) return false
        if (type !== 'all' && item.type !== type) return false
        if (q && !`${item.title} ${item.client} ${item.channel} ${item.campaign} ${item.owner}`.toLowerCase().includes(q)) return false
        return true
      })
      .sort((a, b) => a.plannedDate.localeCompare(b.plannedDate))
  }, [items, search, status, type])

  const hasFilters = Boolean(search) || status !== 'all' || type !== 'all'
  const clearFilters = () => { setSearch(''); setStatus('all'); setType('all') }

  const columns: Column<ContentItem>[] = [
    {
      id: 'title',
      header: 'Content',
      sortValue: (item) => item.title.toLowerCase(),
      cell: (item) => (
        <div className="min-w-0">
          <p className="font-medium text-foreground">{item.title}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{item.client} · {item.campaign}</p>
        </div>
      ),
    },
    {
      id: 'type',
      header: 'Type',
      sortValue: (item) => item.type,
      cell: (item) => <Badge tone="neutral">{item.type}</Badge>,
    },
    {
      id: 'channel',
      header: 'Channel',
      sortValue: (item) => item.channel,
      cell: (item) => <span className="whitespace-nowrap text-sm text-muted-foreground">{item.channel}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      sortValue: (item) => item.status,
      cell: (item) => <StatusBadge status={item.status} label={STATUS_LABEL[item.status]} />,
    },
    {
      id: 'planned',
      header: 'Planned date',
      sortValue: (item) => item.plannedDate,
      cell: (item) => <span className="whitespace-nowrap text-sm text-muted-foreground">{formatDate(item.plannedDate)}</span>,
    },
    {
      id: 'owner',
      header: 'Owner',
      sortValue: (item) => item.owner,
      cell: (item) => <span className="whitespace-nowrap text-sm text-muted-foreground">{item.owner}</span>,
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Content Calendar"
        description="Editorial pipeline for blogs, social posts, emails, video, and ads, sorted by planned date."
        actions={
          <Button variant="outline" disabled title="Creating content arrives in Phase 10">
            <Plus aria-hidden="true" />
            New content
            <Badge tone="neutral">Phase 10</Badge>
          </Button>
        }
      />

      {isError ? (
        <ErrorState description="Content items could not be loaded." onRetry={() => refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard compact label="Content items" value={String(stats.total)} icon={CalendarRange} hint="Across all clients" loading={isPending} />
            <MetricCard compact label="In review" value={String(stats.inReview)} icon={CalendarRange} hint="Waiting for approval" loading={isPending} />
            <MetricCard compact label="Approved or scheduled" value={String(stats.scheduled)} icon={CalendarRange} hint="Ready to publish" loading={isPending} />
            <MetricCard compact label="Published" value={String(stats.published)} icon={CalendarRange} hint="Live content" loading={isPending} />
          </div>

          <div className="surface grid gap-2 rounded-2xl p-2.5 sm:grid-cols-2 xl:grid-cols-4">
            <SearchInput value={search} onChange={setSearch} placeholder="Search content, clients…" className="w-full" />
            <Select value={status} onValueChange={(value) => setStatus(value as typeof status)}>
              <SelectTrigger aria-label="Filter by status" className="w-full"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {(Object.keys(STATUS_LABEL) as ContentItem['status'][]).map((item) => (
                  <SelectItem key={item} value={item}>{STATUS_LABEL[item]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={type} onValueChange={(value) => setType(value as typeof type)}>
              <SelectTrigger aria-label="Filter by content type" className="w-full"><SelectValue placeholder="Type" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                {TYPES.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
              </SelectContent>
            </Select>
            {hasFilters ? (
              <Button variant="ghost" size="sm" className="w-full" onClick={clearFilters}>Clear filters</Button>
            ) : <span className="hidden xl:block" aria-hidden="true" />}
          </div>

          <DataTable
            data={filtered}
            columns={columns}
            rowKey={(item) => item.id}
            loading={isPending}
            pageSize={8}
            countLabel="content items"
            ariaLabel="Content calendar table"
            emptyState={
              <EmptyState
                icon={CalendarRange}
                title="No content matches your filters"
                description="Try a different search or filter."
                action={<Button variant="outline" size="sm" onClick={clearFilters}>Clear filters</Button>}
              />
            }
          />
        </>
      )}
    </div>
  )
}
