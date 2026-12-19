import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Plus, UserPlus } from 'lucide-react'
import { useNewParam } from '@/hooks/use-new-param'
import { formatDate } from '@/lib/dates'
import { formatCurrency, formatPercent } from '@/lib/format'
import { LEAD_SOURCES } from '@/lib/validation'
import { leadsApi } from '@/services'
import type { Lead } from '@/types/models'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DataTable, type Column } from '@/components/shared/data-table'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { MetricCard } from '@/components/shared/metric-card'
import { PageHeader } from '@/components/shared/page-header'
import { SearchInput } from '@/components/shared/search-input'
import { SegmentedControl } from '@/components/shared/segmented-control'
import { StatusBadge } from '@/components/shared/status-badge'
import { UserAvatar } from '@/components/shared/user-avatar'
import { LeadDialog } from './LeadDialog'
import { LeadDrawer } from './LeadDrawer'

type StatusFilter = 'all' | 'open' | 'won' | 'lost'

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'won', label: 'Won' },
  { value: 'lost', label: 'Lost' },
]

const columns: Column<Lead>[] = [
  {
    id: 'lead',
    header: 'Lead',
    sortValue: (lead) => lead.name.toLowerCase(),
    cell: (lead) => (
      <div className="flex min-w-0 items-center gap-3">
        <UserAvatar name={lead.name} size="sm" />
        <div className="min-w-0">
          <p className="truncate font-medium text-foreground">{lead.name}</p>
          <p className="truncate text-xs text-muted-foreground">{lead.company}</p>
        </div>
      </div>
    ),
  },
  {
    id: 'status',
    header: 'Status',
    sortValue: (lead) => lead.status,
    cell: (lead) => <StatusBadge status={lead.status} />,
  },
  {
    id: 'rating',
    header: 'Rating',
    sortValue: (lead) => lead.rating,
    cell: (lead) => (
      <StatusBadge
        status={lead.rating}
        label={lead.rating[0].toUpperCase() + lead.rating.slice(1)}
      />
    ),
  },
  {
    id: 'source',
    header: 'Source',
    sortValue: (lead) => lead.source,
    cell: (lead) => <span className="whitespace-nowrap text-sm text-muted-foreground">{lead.source}</span>,
  },
  {
    id: 'value',
    header: 'Value',
    align: 'right',
    sortValue: (lead) => lead.estimatedValue,
    cell: (lead) => (
      <span className="whitespace-nowrap font-medium tabular-nums">{formatCurrency(lead.estimatedValue)}</span>
    ),
  },
  {
    id: 'owner',
    header: 'Owner',
    sortValue: (lead) => lead.owner,
    cell: (lead) => (
      <span className="flex items-center gap-2 whitespace-nowrap text-sm">
        <UserAvatar name={lead.owner} size="xs" />
        {lead.owner}
      </span>
    ),
  },
  {
    id: 'created',
    header: 'Created',
    sortValue: (lead) => new Date(lead.createdAt).getTime(),
    cell: (lead) => (
      <span className="whitespace-nowrap text-sm text-muted-foreground">{formatDate(lead.createdAt)}</span>
    ),
  },
]

export function LeadsPage() {
  const [dialogOpen, setDialogOpen] = useNewParam()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [sourceFilter, setSourceFilter] = useState<'all' | Lead['source']>('all')
  const [ownerFilter, setOwnerFilter] = useState('all')
  const [selected, setSelected] = useState<Lead | null>(null)

  const { data: leads = [], isPending, isError, refetch } = useQuery({
    queryKey: ['leads'],
    queryFn: leadsApi.list,
  })

  const owners = useMemo(() => Array.from(new Set(leads.map((lead) => lead.owner))), [leads])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return leads.filter((lead) => {
      if (statusFilter === 'open' && ['won', 'lost', 'converted'].includes(lead.status)) return false
      if (statusFilter === 'won' && lead.status !== 'won' && lead.status !== 'converted') return false
      if (statusFilter === 'lost' && lead.status !== 'lost') return false
      if (sourceFilter !== 'all' && lead.source !== sourceFilter) return false
      if (ownerFilter !== 'all' && lead.owner !== ownerFilter) return false
      if (q) {
        const haystack = `${lead.name} ${lead.company} ${lead.email} ${lead.owner}`.toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [leads, ownerFilter, search, sourceFilter, statusFilter])

  const stats = useMemo(() => {
    const open = leads.filter((lead) => !['won', 'lost', 'converted'].includes(lead.status))
    const won = leads.filter((lead) => lead.status === 'won' || lead.status === 'converted')
    const pipeline = open.reduce((sum, lead) => sum + lead.estimatedValue, 0)
    return {
      total: leads.length,
      openValue: pipeline,
      openCount: open.length,
      wonCount: won.length,
      rate: leads.length === 0 ? 0 : (won.length / leads.length) * 100,
    }
  }, [leads])

  const clearFilters = () => {
    setSearch('')
    setStatusFilter('all')
    setSourceFilter('all')
    setOwnerFilter('all')
  }

  const hasFilters = Boolean(search) || statusFilter !== 'all' || sourceFilter !== 'all' || ownerFilter !== 'all'

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leads"
        description="Track prospects before they become clients. Leads stay separate from client records."
        actions={
          <Button onClick={() => setDialogOpen(true)}>
            <Plus aria-hidden="true" />
            Add lead
          </Button>
        }
      />

      {isError ? (
        <ErrorState description="The lead list could not be loaded." onRetry={() => refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard compact label="Total leads" value={String(stats.total)} icon={UserPlus} hint="All leads in the workspace" loading={isPending} />
            <MetricCard compact label="Open pipeline" value={formatCurrency(stats.openValue)} icon={UserPlus} hint={`${stats.openCount} open leads`} loading={isPending} />
            <MetricCard compact label="Won or converted" value={String(stats.wonCount)} icon={UserPlus} hint="Closed successfully" loading={isPending} />
            <MetricCard compact label="Lead conversion rate" value={formatPercent(stats.rate)} icon={UserPlus} hint="Won or converted ÷ all leads" loading={isPending} />
          </div>

          <div className="surface flex flex-col gap-3 rounded-2xl p-3 lg:flex-row lg:items-center">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search leads, companies, emails…"
              className="w-full lg:max-w-xs"
            />
            <SegmentedControl
              ariaLabel="Filter leads by status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={STATUS_FILTERS}
            />
            <div className="flex flex-1 flex-col gap-2 sm:flex-row lg:justify-end">
              <Select value={sourceFilter} onValueChange={(value) => setSourceFilter(value as 'all' | Lead['source'])}>
                <SelectTrigger aria-label="Filter by source" className="w-full sm:w-40">
                  <SelectValue placeholder="Source" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All sources</SelectItem>
                  {LEAD_SOURCES.map((source) => (
                    <SelectItem key={source} value={source}>
                      {source}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={ownerFilter} onValueChange={setOwnerFilter}>
                <SelectTrigger aria-label="Filter by owner" className="w-full sm:w-40">
                  <SelectValue placeholder="Owner" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All owners</SelectItem>
                  {owners.map((owner) => (
                    <SelectItem key={owner} value={owner}>
                      {owner}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DataTable
            data={filtered}
            columns={columns}
            rowKey={(lead) => lead.id}
            loading={isPending}
            pageSize={8}
            ariaLabel="Leads table"
            countLabel="leads"
            initialSort={{ id: 'created', dir: 'desc' }}
            onRowClick={(lead) => setSelected(lead)}
            emptyState={
              <EmptyState
                icon={UserPlus}
                title={hasFilters ? 'No leads match your filters' : 'No leads yet'}
                description={
                  hasFilters
                    ? 'Try a different search or clear the filters.'
                    : 'Add your first lead to start tracking prospects.'
                }
                action={
                  hasFilters ? (
                    <Button variant="outline" size="sm" onClick={clearFilters}>
                      Clear filters
                    </Button>
                  ) : (
                    <Button size="sm" onClick={() => setDialogOpen(true)}>
                      <Plus aria-hidden="true" />
                      Add lead
                    </Button>
                  )
                }
              />
            }
          />
        </>
      )}

      <LeadDialog open={dialogOpen} onOpenChange={setDialogOpen} />
      <LeadDrawer lead={selected} open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)} />
    </div>
  )
}
