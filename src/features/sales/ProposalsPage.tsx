import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FileText, Plus } from 'lucide-react'
import { formatDate } from '@/lib/dates'
import { formatCurrency, formatPercent } from '@/lib/format'
import { proposalsApi } from '@/services'
import type { Proposal } from '@/types/models'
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
import { UserAvatar } from '@/components/shared/user-avatar'

type StatusFilter = 'all' | Proposal['status']

const columns: Column<Proposal>[] = [
  {
    id: 'proposal',
    header: 'Proposal',
    sortValue: (proposal) => proposal.title.toLowerCase(),
    cell: (proposal) => (
      <div className="min-w-0">
        <p className="truncate font-medium text-foreground">{proposal.title}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{proposal.number} · {proposal.client}</p>
      </div>
    ),
  },
  {
    id: 'status',
    header: 'Status',
    sortValue: (proposal) => proposal.status,
    cell: (proposal) => <StatusBadge status={proposal.status} />,
  },
  {
    id: 'value',
    header: 'Value',
    align: 'right',
    sortValue: (proposal) => proposal.value,
    cell: (proposal) => <span className="whitespace-nowrap font-medium tabular-nums">{formatCurrency(proposal.value)}</span>,
  },
  {
    id: 'issued',
    header: 'Issued',
    sortValue: (proposal) => new Date(proposal.issuedAt).getTime(),
    cell: (proposal) => <span className="whitespace-nowrap text-sm text-muted-foreground">{formatDate(proposal.issuedAt)}</span>,
  },
  {
    id: 'valid',
    header: 'Valid until',
    sortValue: (proposal) => new Date(proposal.validUntil).getTime(),
    cell: (proposal) => <span className="whitespace-nowrap text-sm text-muted-foreground">{formatDate(proposal.validUntil)}</span>,
  },
  {
    id: 'owner',
    header: 'Owner',
    sortValue: (proposal) => proposal.owner,
    cell: (proposal) => (
      <span className="flex items-center gap-2 whitespace-nowrap text-sm"><UserAvatar name={proposal.owner} size="xs" />{proposal.owner}</span>
    ),
  },
]

export function ProposalsPage() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [selected, setSelected] = useState<Proposal | null>(null)

  const { data: proposals = [], isPending, isError, refetch } = useQuery({ queryKey: ['proposals'], queryFn: proposalsApi.list })

  const stats = useMemo(() => {
    const accepted = proposals.filter((proposal) => proposal.status === 'accepted')
    const pending = proposals.filter((proposal) => proposal.status === 'sent')
    const decided = proposals.filter((proposal) => ['accepted', 'rejected', 'expired', 'sent'].includes(proposal.status))
    return {
      count: proposals.length,
      acceptedValue: accepted.reduce((sum, proposal) => sum + proposal.value, 0),
      pendingValue: pending.reduce((sum, proposal) => sum + proposal.value, 0),
      rate: decided.length === 0 ? 0 : (accepted.length / decided.length) * 100,
    }
  }, [proposals])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return proposals.filter((proposal) => {
      if (status !== 'all' && proposal.status !== status) return false
      if (q && !`${proposal.title} ${proposal.client} ${proposal.number} ${proposal.owner}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [proposals, search, status])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Proposals"
        description="Quotes and offers sent to leads and clients. Accept links and editing arrive in Phase 6."
        actions={
          <Button variant="outline" disabled title="The proposal builder arrives in Phase 6">
            <Plus aria-hidden="true" />
            New proposal
            <Badge tone="neutral">Phase 6</Badge>
          </Button>
        }
      />

      {isError ? (
        <ErrorState description="Proposals could not be loaded." onRetry={() => refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard compact label="Total proposals" value={String(stats.count)} icon={FileText} hint="Drafts, sent, and closed" loading={isPending} />
            <MetricCard compact label="Accepted value" value={formatCurrency(stats.acceptedValue)} icon={FileText} hint="Signed proposals" loading={isPending} />
            <MetricCard compact label="Awaiting decision" value={formatCurrency(stats.pendingValue)} icon={FileText} hint="Sent to clients" loading={isPending} />
            <MetricCard compact label="Acceptance rate" value={formatPercent(stats.rate)} icon={FileText} hint="Accepted ÷ decided proposals" loading={isPending} />
          </div>

          <div className="surface flex flex-col gap-3 rounded-2xl p-3 sm:flex-row sm:items-center">
            <SearchInput value={search} onChange={setSearch} placeholder="Search proposals, clients, numbers…" className="w-full sm:max-w-xs" />
            <Select value={status} onValueChange={(value) => setStatus(value as StatusFilter)}>
              <SelectTrigger aria-label="Filter by status" className="w-full sm:ml-auto sm:w-44">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="sent">Sent</SelectItem>
                <SelectItem value="accepted">Accepted</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
                <SelectItem value="expired">Expired</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <DataTable
            data={filtered}
            columns={columns}
            rowKey={(proposal) => proposal.id}
            loading={isPending}
            pageSize={8}
            countLabel="proposals"
            ariaLabel="Proposals table"
            onRowClick={setSelected}
            emptyState={
              <EmptyState
                icon={FileText}
                title="No proposals match your filters"
                description="Try a different search or status."
                action={
                  <Button variant="outline" size="sm" onClick={() => { setSearch(''); setStatus('all') }}>Clear filters</Button>
                }
              />
            }
          />
        </>
      )}

      <DetailDrawer open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)} title={selected?.title ?? 'Proposal'} description={selected ? `${selected.number} · ${selected.client}` : undefined} width={520}>
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={selected.status} />
              <span className="text-xs text-muted-foreground">Prepared by {selected.owner}</span>
            </div>

            <div className="glass-subtle overflow-hidden rounded-xl">
              <table className="w-full text-sm" aria-label="Proposal items">
                <thead>
                  <tr className="border-b border-border/60 text-xs text-muted-foreground">
                    <th scope="col" className="px-3 py-2 text-left font-medium">Item</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Qty</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.items.map((item, index) => (
                    <tr key={index} className="border-b border-border/50 last:border-0">
                      <td className="px-3 py-2.5">{item.description}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">{item.qty}</td>
                      <td className="px-3 py-2.5 text-right font-medium tabular-nums">{formatCurrency(item.qty * item.unitPrice)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <dl className="space-y-1.5 text-sm">
              <div className="flex items-center justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd className="tabular-nums">{formatCurrency(selected.value)}</dd></div>
              <div className="flex items-center justify-between border-t border-border/60 pt-2 text-base font-semibold"><dt>Total</dt><dd className="tabular-nums">{formatCurrency(selected.value)}</dd></div>
            </dl>

            <dl className="glass-subtle grid grid-cols-2 gap-3 rounded-xl p-4 text-sm">
              <div><dt className="text-xs text-muted-foreground">Issued</dt><dd className="mt-0.5 font-medium">{formatDate(selected.issuedAt)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Valid until</dt><dd className="mt-0.5 font-medium">{formatDate(selected.validUntil)}</dd></div>
            </dl>

            {selected.notes && (
              <section>
                <h3 className="text-sm font-semibold">Notes</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{selected.notes}</p>
              </section>
            )}

            <p className="rounded-xl border border-dashed border-border px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
              Editing, sending, and the public accept link arrive in Phase 6.
            </p>
          </div>
        )}
      </DetailDrawer>
    </div>
  )
}
