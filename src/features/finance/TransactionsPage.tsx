import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowDownLeft, ArrowUpRight, Download, Wallet } from 'lucide-react'
import { formatDate } from '@/lib/dates'
import { downloadCsv } from '@/lib/csv'
import { formatCurrency } from '@/lib/format'
import { cn } from '@/lib/utils'
import { financeApi } from '@/services'
import type { Transaction } from '@/types/models'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DataTable, type Column } from '@/components/shared/data-table'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { MetricCard } from '@/components/shared/metric-card'
import { PageHeader } from '@/components/shared/page-header'
import { SearchInput } from '@/components/shared/search-input'

type TypeFilter = 'all' | Transaction['type']

export function TransactionsPage() {
  const [search, setSearch] = useState('')
  const [type, setType] = useState<TypeFilter>('all')
  const [category, setCategory] = useState('all')

  const { data: transactions = [], isPending, isError, refetch } = useQuery({
    queryKey: ['transactions'],
    queryFn: financeApi.transactions,
  })

  const categories = useMemo(
    () => Array.from(new Set(transactions.map((txn) => txn.category))).sort(),
    [transactions],
  )

  const stats = useMemo(() => {
    const income = transactions.filter((txn) => txn.type === 'income').reduce((sum, txn) => sum + txn.amount, 0)
    const expense = transactions.filter((txn) => txn.type === 'expense').reduce((sum, txn) => sum + txn.amount, 0)
    return { income, expense, net: income - expense, count: transactions.length }
  }, [transactions])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return transactions.filter((txn) => {
      if (type !== 'all' && txn.type !== type) return false
      if (category !== 'all' && txn.category !== category) return false
      if (q && !`${txn.description} ${txn.client} ${txn.category} ${txn.method}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [category, search, transactions, type])

  const hasFilters = Boolean(search) || type !== 'all' || category !== 'all'
  const clearFilters = () => { setSearch(''); setType('all'); setCategory('all') }

  const handleExport = () => {
    downloadCsv(
      'northstar-transactions.csv',
      [
        ['Date', 'Type', 'Category', 'Description', 'Client', 'Method', 'Amount'],
        ...filtered.map((txn) => [
          formatDate(txn.date),
          txn.type,
          txn.category,
          txn.description,
          txn.client,
          txn.method,
          txn.type === 'income' ? txn.amount : -txn.amount,
        ]),
      ],
    )
  }

  const columns: Column<Transaction>[] = [
    {
      id: 'description',
      header: 'Transaction',
      sortValue: (txn) => txn.description.toLowerCase(),
      cell: (txn) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <span className={cn('grid size-8 shrink-0 place-items-center rounded-lg', txn.type === 'income' ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive')}>
            {txn.type === 'income' ? <ArrowDownLeft className="size-4" aria-hidden="true" /> : <ArrowUpRight className="size-4" aria-hidden="true" />}
          </span>
          <div className="min-w-0">
            <p className="truncate font-medium text-foreground">{txn.description}</p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{txn.client} · {txn.method}</p>
          </div>
        </div>
      ),
    },
    {
      id: 'category',
      header: 'Category',
      sortValue: (txn) => txn.category,
      cell: (txn) => <span className="whitespace-nowrap text-sm text-muted-foreground">{txn.category}</span>,
    },
    {
      id: 'date',
      header: 'Date',
      sortValue: (txn) => new Date(txn.date).getTime(),
      cell: (txn) => <span className="whitespace-nowrap text-sm text-muted-foreground">{formatDate(txn.date)}</span>,
    },
    {
      id: 'type',
      header: 'Type',
      sortValue: (txn) => txn.type,
      cell: (txn) => <span className="whitespace-nowrap text-sm capitalize text-muted-foreground">{txn.type}</span>,
    },
    {
      id: 'amount',
      header: 'Amount',
      align: 'right',
      sortValue: (txn) => (txn.type === 'income' ? txn.amount : -txn.amount),
      cell: (txn) => (
        <span className={cn('whitespace-nowrap font-semibold tabular-nums', txn.type === 'income' ? 'text-success' : 'text-destructive')}>
          {txn.type === 'income' ? '+' : '−'}{formatCurrency(txn.amount)}
        </span>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transactions"
        description="Every income and expense entry in one ledger. Export the current view as a CSV file."
        actions={
          <Button variant="outline" onClick={handleExport} disabled={isPending || filtered.length === 0}>
            <Download aria-hidden="true" />
            Export CSV
          </Button>
        }
      />

      {isError ? (
        <ErrorState description="Transactions could not be loaded." onRetry={() => refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard compact label="Money in" value={formatCurrency(stats.income)} icon={ArrowDownLeft} hint="All income entries" loading={isPending} />
            <MetricCard compact label="Money out" value={formatCurrency(stats.expense)} icon={ArrowUpRight} hint="All expense entries" loading={isPending} />
            <MetricCard compact label="Net movement" value={formatCurrency(stats.net)} icon={Wallet} hint="Income minus expenses" loading={isPending} />
            <MetricCard compact label="Transactions" value={String(stats.count)} icon={Wallet} hint="In the ledger" loading={isPending} />
          </div>

          <div className="surface grid gap-2 rounded-2xl p-2.5 sm:grid-cols-2 xl:grid-cols-4">
            <SearchInput value={search} onChange={setSearch} placeholder="Search transactions…" className="w-full" />
            <Select value={type} onValueChange={(value) => setType(value as TypeFilter)}>
              <SelectTrigger aria-label="Filter by type" className="w-full"><SelectValue placeholder="Type" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                <SelectItem value="income">Income</SelectItem>
                <SelectItem value="expense">Expense</SelectItem>
              </SelectContent>
            </Select>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger aria-label="Filter by category" className="w-full"><SelectValue placeholder="Category" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {categories.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
              </SelectContent>
            </Select>
            {hasFilters ? (
              <Button variant="ghost" size="sm" className="w-full" onClick={clearFilters}>Clear filters</Button>
            ) : <span className="hidden xl:block" aria-hidden="true" />}
          </div>

          <DataTable
            data={filtered}
            columns={columns}
            rowKey={(txn) => txn.id}
            loading={isPending}
            pageSize={10}
            countLabel="transactions"
            ariaLabel="Transactions table"
            emptyState={
              <EmptyState
                icon={Wallet}
                title="No transactions match your filters"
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
