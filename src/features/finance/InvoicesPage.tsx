import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Plus, ReceiptText } from 'lucide-react'
import { formatDate, isPastDay } from '@/lib/dates'
import { formatCurrency } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useNewParam } from '@/hooks/use-new-param'
import { clientsApi, financeApi, invoiceBalance, isReceivable, projectsApi } from '@/services'
import type { Invoice } from '@/types/models'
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
import { InvoiceDialog } from './InvoiceDialog'
import { RecordPaymentDialog } from './RecordPaymentDialog'

type StatusFilter = 'all' | 'draft' | 'sent' | 'partial' | 'paid' | 'overdue'

const STATUS_LABEL: Record<Invoice['status'], string> = {
  draft: 'Draft',
  sent: 'Sent',
  partial: 'Partially paid',
  paid: 'Paid',
  overdue: 'Overdue',
}

export function InvoicesPage() {
  const [dialogOpen, setDialogOpen] = useNewParam()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [selected, setSelected] = useState<Invoice | null>(null)
  const [payInvoice, setPayInvoice] = useState<Invoice | null>(null)

  const { data: invoices = [], isPending, isError, refetch } = useQuery({ queryKey: ['invoices'], queryFn: financeApi.invoices })
  const { data: clients = [] } = useQuery({ queryKey: ['clients'], queryFn: clientsApi.list })
  const { data: projects = [] } = useQuery({ queryKey: ['projects'], queryFn: projectsApi.list })

  const clientNames = useMemo(() => clients.map((client) => client.name).sort(), [clients])
  const projectOptions = useMemo(() => projects.map((project) => ({ name: project.name, client: project.client })), [projects])

  const stats = useMemo(() => {
    const receivables = invoices.filter(isReceivable)
    const overdue = invoices.filter((invoice) => invoice.status === 'overdue')
    const paid = invoices.filter((invoice) => invoice.status === 'paid')
    return {
      outstanding: receivables.reduce((sum, invoice) => sum + invoiceBalance(invoice), 0),
      pendingCount: receivables.length,
      overdueCount: overdue.length,
      overdueAmount: overdue.reduce((sum, invoice) => sum + invoiceBalance(invoice), 0),
      paidCount: paid.length,
      paidAmount: paid.reduce((sum, invoice) => sum + invoice.total, 0),
    }
  }, [invoices])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return invoices.filter((invoice) => {
      if (status !== 'all' && invoice.status !== status) return false
      if (q && !`${invoice.number} ${invoice.client} ${invoice.project}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [invoices, search, status])

  const hasFilters = Boolean(search) || status !== 'all'
  const clearFilters = () => { setSearch(''); setStatus('all') }

  const openPayment = (invoice: Invoice) => {
    setSelected(null)
    setPayInvoice(invoice)
  }

  const columns: Column<Invoice>[] = [
    {
      id: 'invoice',
      header: 'Invoice',
      sortValue: (invoice) => invoice.number,
      cell: (invoice) => (
        <div className="min-w-0">
          <p className="font-medium text-foreground">{invoice.number}</p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{invoice.client}</p>
        </div>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      sortValue: (invoice) => invoice.status,
      cell: (invoice) => <StatusBadge status={invoice.status} label={STATUS_LABEL[invoice.status]} />,
    },
    {
      id: 'issued',
      header: 'Issued',
      sortValue: (invoice) => new Date(invoice.issuedAt).getTime(),
      cell: (invoice) => <span className="whitespace-nowrap text-sm text-muted-foreground">{formatDate(invoice.issuedAt)}</span>,
    },
    {
      id: 'due',
      header: 'Due',
      sortValue: (invoice) => new Date(invoice.dueDate).getTime(),
      cell: (invoice) => {
        const late = isReceivable(invoice) && isPastDay(invoice.dueDate)
        return <span className={cn('whitespace-nowrap text-sm', late ? 'font-medium text-destructive' : 'text-muted-foreground')}>{formatDate(invoice.dueDate)}</span>
      },
    },
    {
      id: 'total',
      header: 'Total',
      align: 'right',
      sortValue: (invoice) => invoice.total,
      cell: (invoice) => <span className="whitespace-nowrap font-medium tabular-nums">{formatCurrency(invoice.total)}</span>,
    },
    {
      id: 'balance',
      header: 'Balance',
      align: 'right',
      sortValue: (invoice) => invoiceBalance(invoice),
      cell: (invoice) => {
        const balance = invoiceBalance(invoice)
        return <span className={cn('whitespace-nowrap tabular-nums', balance > 0 ? 'font-medium text-foreground' : 'text-muted-foreground')}>{formatCurrency(balance)}</span>
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (invoice) =>
        isReceivable(invoice) && invoiceBalance(invoice) > 0 ? (
          <Button
            variant="outline"
            size="sm"
            onClick={(event) => { event.stopPropagation(); openPayment(invoice) }}
            aria-label={`Record payment for ${invoice.number}`}
          >
            Record payment
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Invoices"
        description="Create invoices, track balances, and record payments. Paid amounts update the finance dashboard."
        actions={
          <Button onClick={() => setDialogOpen(true)}>
            <Plus aria-hidden="true" />
            New invoice
          </Button>
        }
      />

      {isError ? (
        <ErrorState description="Invoices could not be loaded." onRetry={() => refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard compact label="Outstanding balance" value={formatCurrency(stats.outstanding)} icon={ReceiptText} hint="Unpaid receivables" loading={isPending} />
            <MetricCard compact label="Pending invoices" value={String(stats.pendingCount)} icon={ReceiptText} hint="Sent, partial, or overdue" loading={isPending} />
            <MetricCard compact label="Overdue invoices" value={String(stats.overdueCount)} icon={ReceiptText} hint={`${formatCurrency(stats.overdueAmount)} past due`} loading={isPending} />
            <MetricCard compact label="Paid invoices" value={String(stats.paidCount)} icon={ReceiptText} hint={`${formatCurrency(stats.paidAmount)} collected`} loading={isPending} />
          </div>

          <div className="surface flex flex-col gap-2 rounded-2xl p-2.5 sm:flex-row sm:items-center">
            <SearchInput value={search} onChange={setSearch} placeholder="Search invoice number, client…" className="w-full sm:max-w-xs" />
            <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:justify-end">
              {hasFilters && <Button variant="ghost" size="sm" onClick={clearFilters}>Clear filters</Button>}
              <Select value={status} onValueChange={(value) => setStatus(value as StatusFilter)}>
                <SelectTrigger aria-label="Filter by status" className="w-full sm:w-44"><SelectValue placeholder="Status" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="sent">Sent</SelectItem>
                  <SelectItem value="partial">Partially paid</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                  <SelectItem value="overdue">Overdue</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DataTable
            data={filtered}
            columns={columns}
            rowKey={(invoice) => invoice.id}
            loading={isPending}
            pageSize={8}
            countLabel="invoices"
            ariaLabel="Invoices table"
            onRowClick={setSelected}
            emptyState={
              <EmptyState
                icon={ReceiptText}
                title={hasFilters ? 'No invoices match your filters' : 'No invoices yet'}
                description={hasFilters ? 'Try a different search or status.' : 'Create an invoice to start billing.'}
                action={hasFilters ? <Button variant="outline" size="sm" onClick={clearFilters}>Clear filters</Button> : <Button size="sm" onClick={() => setDialogOpen(true)}><Plus aria-hidden="true" />New invoice</Button>}
              />
            }
          />
        </>
      )}

      <InvoiceDialog open={dialogOpen} onOpenChange={setDialogOpen} clients={clientNames} projects={projectOptions} />
      <RecordPaymentDialog invoice={payInvoice} onOpenChange={(open) => !open && setPayInvoice(null)} />

      <DetailDrawer
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelected(null)}
        title={selected ? `Invoice ${selected.number}` : 'Invoice'}
        description={selected?.client}
        width={520}
        footer={
          selected && isReceivable(selected) && invoiceBalance(selected) > 0 ? (
            <Button onClick={() => openPayment(selected)}>Record payment</Button>
          ) : null
        }
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={selected.status} label={STATUS_LABEL[selected.status]} />
              <span className="text-xs text-muted-foreground">{selected.project}</span>
            </div>

            <div className="glass-subtle overflow-hidden rounded-xl">
              <table className="w-full text-sm" aria-label="Invoice items">
                <thead>
                  <tr className="border-b border-border/60 text-xs text-muted-foreground">
                    <th scope="col" className="px-3 py-2 text-left font-medium">Item</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Qty</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.items.map((item, index) => (
                    <tr key={index}>
                      <td className="px-3 py-2.5">{item.description}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">{item.qty}</td>
                      <td className="px-3 py-2.5 text-right font-medium tabular-nums">{formatCurrency(item.qty * item.unitPrice)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd className="tabular-nums">{formatCurrency(selected.subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted-foreground">Tax ({selected.taxRate}%)</dt><dd className="tabular-nums">{formatCurrency(selected.taxAmount)}</dd></div>
              <div className="flex justify-between border-t border-border/60 pt-1.5 text-base font-semibold"><dt>Total</dt><dd className="tabular-nums">{formatCurrency(selected.total)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted-foreground">Amount paid</dt><dd className="tabular-nums text-success">−{formatCurrency(selected.amountPaid)}</dd></div>
              <div className="flex justify-between border-t border-border/60 pt-1.5 font-semibold"><dt>Balance due</dt><dd className="tabular-nums">{formatCurrency(invoiceBalance(selected))}</dd></div>
            </dl>

            <dl className="glass-subtle grid grid-cols-2 gap-3 rounded-xl p-4 text-sm">
              <div><dt className="text-xs text-muted-foreground">Issued</dt><dd className="mt-0.5 font-medium">{formatDate(selected.issuedAt)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Due</dt><dd className="mt-0.5 font-medium">{formatDate(selected.dueDate)}</dd></div>
            </dl>

            {selected.notes && (
              <section>
                <h3 className="text-sm font-semibold">Notes</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{selected.notes}</p>
              </section>
            )}
          </div>
        )}
      </DetailDrawer>
    </div>
  )
}
