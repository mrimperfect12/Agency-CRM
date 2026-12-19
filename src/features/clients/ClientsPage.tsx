import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Plus, Users } from 'lucide-react'
import { useNewParam } from '@/hooks/use-new-param'
import { formatCurrency } from '@/lib/format'
import { clientsApi } from '@/services'
import type { Client } from '@/types/models'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { MetricCard } from '@/components/shared/metric-card'
import { PageHeader } from '@/components/shared/page-header'
import { SearchInput } from '@/components/shared/search-input'
import { SegmentedControl } from '@/components/shared/segmented-control'
import { StatusBadge } from '@/components/shared/status-badge'
import { UserAvatar } from '@/components/shared/user-avatar'
import { ClientDialog } from './ClientDialog'
import { ClientDrawer } from './ClientDrawer'

export type ClientMode = 'all' | 'active' | 'inactive'

const COPY: Record<ClientMode, { title: string; description: string }> = {
  all: { title: 'All Clients', description: 'Every client record in the agency, active and inactive.' },
  active: { title: 'Active Clients', description: 'Clients with current projects or subscriptions.' },
  inactive: { title: 'Inactive Clients', description: 'Clients with no active work. Keep the history for follow-ups.' },
}

type SortKey = 'name' | 'mrr' | 'balance'

export function ClientsPage({ mode }: { mode: ClientMode }) {
  const navigate = useNavigate()
  const [dialogOpen, setDialogOpen] = useNewParam()
  const [search, setSearch] = useState('')
  const [industry, setIndustry] = useState('all')
  const [sort, setSort] = useState<SortKey>('name')
  const [selected, setSelected] = useState<Client | null>(null)

  const { data: clients = [], isPending, isError, refetch } = useQuery({
    queryKey: ['clients'],
    queryFn: clientsApi.list,
  })

  const industries = useMemo(
    () => Array.from(new Set(clients.map((client) => client.industry))).sort(),
    [clients],
  )

  const stats = useMemo(
    () => ({
      total: clients.length,
      active: clients.filter((client) => client.status === 'active').length,
      inactive: clients.filter((client) => client.status === 'inactive').length,
      mrr: clients.reduce((sum, client) => sum + client.mrr, 0),
      balance: clients.reduce((sum, client) => sum + client.openBalance, 0),
    }),
    [clients],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = clients.filter((client) => {
      if (mode !== 'all' && client.status !== mode) return false
      if (industry !== 'all' && client.industry !== industry) return false
      if (q) {
        const haystack = `${client.name} ${client.industry} ${client.contactName} ${client.location}`.toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
    return list.sort((a, b) => {
      if (sort === 'mrr') return b.mrr - a.mrr
      if (sort === 'balance') return b.openBalance - a.openBalance
      return a.name.localeCompare(b.name)
    })
  }, [clients, industry, mode, search, sort])

  const hasFilters = Boolean(search) || industry !== 'all'
  const clearFilters = () => {
    setSearch('')
    setIndustry('all')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={COPY[mode].title}
        description={COPY[mode].description}
        actions={
          <Button onClick={() => setDialogOpen(true)}>
            <Plus aria-hidden="true" />
            Add client
          </Button>
        }
      />

      {isError ? (
        <ErrorState description="The client list could not be loaded." onRetry={() => refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard compact label="Total clients" value={String(stats.total)} icon={Users} hint="All client records" loading={isPending} />
            <MetricCard compact label="Active clients" value={String(stats.active)} icon={Users} hint={`${stats.inactive} inactive`} loading={isPending} />
            <MetricCard compact label="Monthly recurring revenue" value={formatCurrency(stats.mrr)} icon={Users} hint="From active subscriptions" loading={isPending} />
            <MetricCard compact label="Outstanding balance" value={formatCurrency(stats.balance)} icon={Users} hint="Unpaid invoices" loading={isPending} />
          </div>

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <SegmentedControl
              ariaLabel="Client status"
              value={mode}
              onChange={(value) => navigate(`/app/clients/${value}`)}
              options={[
                { value: 'all', label: 'All clients', count: stats.total },
                { value: 'active', label: 'Active', count: stats.active },
                { value: 'inactive', label: 'Inactive', count: stats.inactive },
              ]}
            />
            <div className="surface flex flex-col gap-2 rounded-2xl p-2.5 sm:flex-row sm:items-center">
              <SearchInput value={search} onChange={setSearch} placeholder="Search clients, contacts…" className="w-full sm:w-56" />
              <Select value={industry} onValueChange={setIndustry}>
                <SelectTrigger aria-label="Filter by industry" className="w-full sm:w-40"><SelectValue placeholder="Industry" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All industries</SelectItem>
                  {industries.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={sort} onValueChange={(value) => setSort(value as SortKey)}>
                <SelectTrigger aria-label="Sort clients" className="w-full sm:w-40"><SelectValue placeholder="Sort" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="name">Name (A–Z)</SelectItem>
                  <SelectItem value="mrr">Highest MRR</SelectItem>
                  <SelectItem value="balance">Highest balance</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {isPending && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => <Skeleton key={index} className="h-60 rounded-2xl" />)}
            </div>
          )}

          {!isPending && filtered.length === 0 && (
            <div className="surface rounded-2xl">
              <EmptyState
                icon={Users}
                title={hasFilters ? 'No clients match your filters' : `No ${mode === 'all' ? '' : `${mode} `}clients yet`}
                description={hasFilters ? 'Try a different search or clear the filters.' : mode === 'inactive' ? 'Clients with no active work appear here.' : 'Add a client to see it here.'}
                action={hasFilters ? <Button variant="outline" size="sm" onClick={clearFilters}>Clear filters</Button> : <Button size="sm" onClick={() => setDialogOpen(true)}><Plus aria-hidden="true" />Add client</Button>}
              />
            </div>
          )}

          {!isPending && filtered.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((client) => (
                <article key={client.id} className="surface flex min-w-0 flex-col rounded-2xl p-4 sm:p-5">
                  <div className="flex items-start gap-3">
                    <UserAvatar name={client.name} size="lg" />
                    <div className="min-w-0 flex-1">
                      <button type="button" onClick={() => setSelected(client)} className="block max-w-full truncate rounded text-left text-[15px] font-semibold tracking-tight text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        {client.name}
                      </button>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">{client.industry} · {client.location}</p>
                    </div>
                    <StatusBadge status={client.status} />
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {client.tags.map((tag) => <Badge key={tag} tone="primary">{tag}</Badge>)}
                  </div>

                  <dl className="mt-4 grid grid-cols-3 gap-2">
                    <div className="glass-subtle rounded-xl px-2.5 py-2">
                      <dt className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">MRR</dt>
                      <dd className="mt-0.5 text-sm font-semibold tabular-nums">{formatCurrency(client.mrr, { compact: true })}</dd>
                    </div>
                    <div className="glass-subtle rounded-xl px-2.5 py-2">
                      <dt className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Projects</dt>
                      <dd className="mt-0.5 text-sm font-semibold tabular-nums">{client.projectsCount}</dd>
                    </div>
                    <div className="glass-subtle rounded-xl px-2.5 py-2">
                      <dt className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Balance</dt>
                      <dd className="mt-0.5 text-sm font-semibold tabular-nums">{formatCurrency(client.openBalance, { compact: true })}</dd>
                    </div>
                  </dl>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/60 pt-3">
                    <span className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                      <UserAvatar name={client.accountManager} size="xs" />
                      <span className="truncate">{client.accountManager}</span>
                    </span>
                    <Button variant="outline" size="sm" onClick={() => setSelected(client)} aria-label={`View ${client.name}`}>
                      View
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      <ClientDialog open={dialogOpen} onOpenChange={setDialogOpen} />
      <ClientDrawer client={selected} open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)} />
    </div>
  )
}
