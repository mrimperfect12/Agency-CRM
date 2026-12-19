import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Plus, Repeat } from 'lucide-react'
import { formatDate } from '@/lib/dates'
import { formatCurrency } from '@/lib/format'
import { subscriptionMonthlyAmount, subscriptionsApi } from '@/services'
import type { Subscription } from '@/types/models'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DataTable, type Column } from '@/components/shared/data-table'
import { DetailDrawer } from '@/components/shared/detail-drawer'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { MetricCard } from '@/components/shared/metric-card'
import { PageHeader } from '@/components/shared/page-header'
import { SearchInput } from '@/components/shared/search-input'
import { StatusBadge } from '@/components/shared/status-badge'

const CYCLE_LABEL: Record<Subscription['billingCycle'], string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
}

const STATUS_LABEL: Record<Subscription['status'], string> = {
  active: 'Active',
  paused: 'Paused',
  cancelled: 'Cancelled',
}

export function SubscriptionsPage() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<'all' | Subscription['status']>('all')
  const [cycle, setCycle] = useState<'all' | Subscription['billingCycle']>('all')
  const [selected, setSelected] = useState<Subscription | null>(null)

  const { data: subscriptions = [], isPending, isError, refetch } = useQuery({
    queryKey: ['subscriptions'],
    queryFn: subscriptionsApi.list,
  })

  const stats = useMemo(() => {
    const active = subscriptions.filter((item) => item.status === 'active')
    const mrr = active.reduce((sum, item) => sum + subscriptionMonthlyAmount(item.amount, item.billingCycle), 0)
    return {
      active: active.length,
      mrr,
      paused: subscriptions.filter((item) => item.status === 'paused').length,
      cancelled: subscriptions.filter((item) => item.status === 'cancelled').length,
    }
  }, [subscriptions])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return subscriptions.filter((item) => {
      if (status !== 'all' && item.status !== status) return false
      if (cycle !== 'all' && item.billingCycle !== cycle) return false
      if (q && !`${item.client} ${item.plan}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [cycle, search, status, subscriptions])

  const hasFilters = Boolean(search) || status !== 'all' || cycle !== 'all'
  const clearFilters = () => { setSearch(''); setStatus('all'); setCycle('all') }

  const columns: Column<Subscription>[] = [
    {
      id: 'client',
      header: 'Client / Plan',
      sortValue: (item) => item.client.toLowerCase(),
      cell: (item) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-foreground">{item.client}</p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{item.plan}</p>
        </div>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      sortValue: (item) => item.status,
      cell: (item) => <StatusBadge status={item.status} label={STATUS_LABEL[item.status]} />,
    },
    {
      id: 'cycle',
      header: 'Billing cycle',
      sortValue: (item) => item.billingCycle,
      cell: (item) => <span className="whitespace-nowrap text-sm text-muted-foreground">{CYCLE_LABEL[item.billingCycle]}</span>,
    },
    {
      id: 'amount',
      header: 'Amount',
      align: 'right',
      sortValue: (item) => item.amount,
      cell: (item) => <span className="whitespace-nowrap font-medium tabular-nums">{formatCurrency(item.amount)}</span>,
    },
    {
      id: 'next',
      header: 'Next billing',
      sortValue: (item) => new Date(item.nextBillingDate).getTime(),
      cell: (item) => <span className="whitespace-nowrap text-sm text-muted-foreground">{formatDate(item.nextBillingDate)}</span>,
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subscriptions"
        description="Recurring plans clients are on, with billing cycle and next billing date."
        actions={
          <Button variant="outline" disabled title="New subscriptions arrive in Phase 7">
            <Plus aria-hidden="true" />
            New subscription
            <Badge tone="neutral">Phase 7</Badge>
          </Button>
        }
      />

      {isError ? (
        <ErrorState description="Subscriptions could not be loaded." onRetry={() => refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard compact label="Active subscriptions" value={String(stats.active)} icon={Repeat} hint="Billing right now" loading={isPending} />
            <MetricCard compact label="Monthly recurring revenue" value={formatCurrency(stats.mrr)} icon={Repeat} hint="Normalized to monthly" loading={isPending} />
            <MetricCard compact label="Paused" value={String(stats.paused)} icon={Repeat} hint="Temporarily stopped" loading={isPending} />
            <MetricCard compact label="Cancelled" value={String(stats.cancelled)} icon={Repeat} hint="No longer billed" loading={isPending} />
          </div>

          <div className="surface grid gap-2 rounded-2xl p-2.5 sm:grid-cols-2 xl:grid-cols-4">
            <SearchInput value={search} onChange={setSearch} placeholder="Search clients, plans…" className="w-full" />
            <Select value={status} onValueChange={(value) => setStatus(value as typeof status)}>
              <SelectTrigger aria-label="Filter by status" className="w-full"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {(Object.keys(STATUS_LABEL) as Subscription['status'][]).map((item) => (
                  <SelectItem key={item} value={item}>{STATUS_LABEL[item]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={cycle} onValueChange={(value) => setCycle(value as typeof cycle)}>
              <SelectTrigger aria-label="Filter by billing cycle" className="w-full"><SelectValue placeholder="Billing cycle" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All cycles</SelectItem>
                {(Object.keys(CYCLE_LABEL) as Subscription['billingCycle'][]).map((item) => (
                  <SelectItem key={item} value={item}>{CYCLE_LABEL[item]}</SelectItem>
                ))}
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
            countLabel="subscriptions"
            ariaLabel="Subscriptions table"
            onRowClick={setSelected}
            emptyState={
              <EmptyState
                icon={Repeat}
                title="No subscriptions match your filters"
                description="Try a different search or filter."
                action={<Button variant="outline" size="sm" onClick={clearFilters}>Clear filters</Button>}
              />
            }
          />
        </>
      )}

      <DetailDrawer
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelected(null)}
        title={selected?.client ?? 'Subscription'}
        description={selected?.plan}
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={selected.status} label={STATUS_LABEL[selected.status]} />
              <StatusBadge status={selected.billingCycle} label={CYCLE_LABEL[selected.billingCycle]} dot={false} />
            </div>
            <dl className="glass-subtle grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl p-4 text-sm">
              <div><dt className="text-xs text-muted-foreground">Plan</dt><dd className="mt-0.5 font-medium">{selected.plan}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Amount</dt><dd className="mt-0.5 font-semibold tabular-nums">{formatCurrency(selected.amount)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Monthly value</dt><dd className="mt-0.5 font-medium tabular-nums">{formatCurrency(subscriptionMonthlyAmount(selected.amount, selected.billingCycle))}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Next billing</dt><dd className="mt-0.5 font-medium">{formatDate(selected.nextBillingDate)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Started</dt><dd className="mt-0.5 font-medium">{formatDate(selected.startedAt)}</dd></div>
            </dl>
            <p className="rounded-xl border border-dashed border-border px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
              Starting, pausing, or cancelling subscriptions arrives in Phase 7 with billing automation.
            </p>
          </div>
        )}
      </DetailDrawer>
    </div>
  )
}
