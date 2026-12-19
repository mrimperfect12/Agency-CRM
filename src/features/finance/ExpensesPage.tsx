import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Plus, Wallet, X } from 'lucide-react'
import { toast } from 'sonner'
import { formatDate } from '@/lib/dates'
import { formatCurrency } from '@/lib/format'
import { useNewParam } from '@/hooks/use-new-param'
import { clientsApi, financeApi } from '@/services'
import type { Expense } from '@/types/models'
import { Button } from '@/components/ui/button'
import { DataTable, type Column } from '@/components/shared/data-table'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { MetricCard } from '@/components/shared/metric-card'
import { PageHeader } from '@/components/shared/page-header'
import { SegmentedControl } from '@/components/shared/segmented-control'
import { StatusBadge } from '@/components/shared/status-badge'
import { ExpenseDialog } from './ExpenseDialog'

type ExpenseFilter = 'all' | Expense['status']

export function ExpensesPage() {
  const queryClient = useQueryClient()
  const [dialogOpen, setDialogOpen] = useNewParam()
  const [filter, setFilter] = useState<ExpenseFilter>('all')

  const { data: expenses = [], isPending, isError, refetch } = useQuery({ queryKey: ['expenses'], queryFn: financeApi.expenses })
  const { data: clients = [] } = useQuery({ queryKey: ['clients'], queryFn: clientsApi.list })

  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'approved' | 'rejected' }) => financeApi.setExpenseStatus(id, status),
    onSuccess: (expense) => {
      queryClient.invalidateQueries({ queryKey: ['expenses'] })
      queryClient.invalidateQueries({ queryKey: ['finance-dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['transactions'] })
      if (expense) {
        toast.success(
          expense.status === 'approved'
            ? `“${expense.merchant}” approved and added to transactions.`
            : `“${expense.merchant}” rejected.`,
        )
      }
    },
    onError: () => toast.error('Could not update the expense.'),
  })

  const stats = useMemo(() => {
    const pending = expenses.filter((expense) => expense.status === 'pending')
    const approved = expenses.filter((expense) => expense.status === 'approved')
    return {
      pendingCount: pending.length,
      pendingAmount: pending.reduce((sum, expense) => sum + expense.amount, 0),
      approvedAmount: approved.reduce((sum, expense) => sum + expense.amount, 0),
      total: expenses.reduce((sum, expense) => sum + expense.amount, 0),
      counts: {
        all: expenses.length,
        pending: pending.length,
        approved: approved.length,
        rejected: expenses.filter((expense) => expense.status === 'rejected').length,
      },
    }
  }, [expenses])

  const filtered = useMemo(
    () => (filter === 'all' ? expenses : expenses.filter((expense) => expense.status === filter)),
    [expenses, filter],
  )

  const columns: Column<Expense>[] = [
    {
      id: 'merchant',
      header: 'Expense',
      sortValue: (expense) => expense.merchant.toLowerCase(),
      cell: (expense) => (
        <div className="min-w-0">
          <p className="font-medium text-foreground">{expense.merchant}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{expense.client || 'Internal'} · by {expense.submittedBy}</p>
        </div>
      ),
    },
    {
      id: 'category',
      header: 'Category',
      sortValue: (expense) => expense.category,
      cell: (expense) => <span className="whitespace-nowrap text-sm text-muted-foreground">{expense.category}</span>,
    },
    {
      id: 'date',
      header: 'Date',
      sortValue: (expense) => new Date(expense.date).getTime(),
      cell: (expense) => <span className="whitespace-nowrap text-sm text-muted-foreground">{formatDate(expense.date)}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      sortValue: (expense) => expense.status,
      cell: (expense) => <StatusBadge status={expense.status} />,
    },
    {
      id: 'amount',
      header: 'Amount',
      align: 'right',
      sortValue: (expense) => expense.amount,
      cell: (expense) => <span className="whitespace-nowrap font-medium tabular-nums">{formatCurrency(expense.amount)}</span>,
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (expense) =>
        expense.status === 'pending' ? (
          <div className="flex justify-end gap-1.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setStatus.mutate({ id: expense.id, status: 'approved' })}
              disabled={setStatus.isPending}
              aria-label={`Approve expense from ${expense.merchant}`}
            >
              <Check aria-hidden="true" />Approve
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setStatus.mutate({ id: expense.id, status: 'rejected' })}
              disabled={setStatus.isPending}
              aria-label={`Reject expense from ${expense.merchant}`}
            >
              <X aria-hidden="true" />Reject
            </Button>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expenses"
        description="Review and approve expense claims. Approved expenses are added to the transaction ledger."
        actions={
          <Button onClick={() => setDialogOpen(true)}>
            <Plus aria-hidden="true" />
            New expense
          </Button>
        }
      />

      {isError ? (
        <ErrorState description="Expenses could not be loaded." onRetry={() => refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard compact label="Pending approval" value={String(stats.pendingCount)} icon={Wallet} hint={`${formatCurrency(stats.pendingAmount)} waiting`} loading={isPending} />
            <MetricCard compact label="Approved" value={formatCurrency(stats.approvedAmount)} icon={Wallet} hint="Added to transactions" loading={isPending} />
            <MetricCard compact label="Rejected" value={String(stats.counts.rejected)} icon={Wallet} hint="Not paid" loading={isPending} />
            <MetricCard compact label="Total submitted" value={formatCurrency(stats.total)} icon={Wallet} hint="All expenses" loading={isPending} />
          </div>

          <SegmentedControl
            ariaLabel="Filter expenses by status"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All', count: stats.counts.all },
              { value: 'pending', label: 'Pending', count: stats.counts.pending },
              { value: 'approved', label: 'Approved', count: stats.counts.approved },
              { value: 'rejected', label: 'Rejected', count: stats.counts.rejected },
            ]}
          />

          <DataTable
            data={filtered}
            columns={columns}
            rowKey={(expense) => expense.id}
            loading={isPending}
            pageSize={8}
            countLabel="expenses"
            ariaLabel="Expenses table"
            emptyState={
              <EmptyState
                icon={Wallet}
                title={filter === 'all' ? 'No expenses yet' : `No ${filter} expenses`}
                description={filter === 'pending' ? 'New expense claims appear here for approval.' : 'Try a different filter or add an expense.'}
                action={filter === 'all' ? <Button size="sm" onClick={() => setDialogOpen(true)}><Plus aria-hidden="true" />New expense</Button> : <Button variant="outline" size="sm" onClick={() => setFilter('all')}>Show all expenses</Button>}
              />
            }
          />
        </>
      )}

      <ExpenseDialog open={dialogOpen} onOpenChange={setDialogOpen} clients={clients.map((client) => client.name).sort()} />
    </div>
  )
}
