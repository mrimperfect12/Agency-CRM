import type {
  Expense,
  FinanceDashboardData,
  Invoice,
  MonthlyFinancePoint,
  Payment,
  Transaction,
} from '@/types/models'
import { respond } from './http'
import { isSupabaseConfigured, requireSupabase } from '@/lib/supabase'
import { getCurrentOrgId } from '@/lib/org'

export interface InvoiceInput {
  client: string
  project: string
  description: string
  quantity: number
  unitPrice: number
  taxRate: number
  issueDate: string
  dueDate: string
  notes: string
}

export interface PaymentInput {
  amount: number
  method: Payment['method']
  date: string
}

export interface ExpenseInput {
  merchant: string
  category: string
  amount: number
  date: string
  client: string
  project: string
  notes: string
}


export interface ReportsData {
  series: MonthlyFinancePoint[]
  totals: { revenue: number; expenses: number; profit: number; margin: number }
  byClient: { client: string; amount: number }[]
  byCategory: { category: string; amount: number }[]
}


export const financeApi = {
  dashboard: (): Promise<FinanceDashboardData> =>
    respond({
      revenue: { value: 0, delta: 0, trend: [] },
      expenses: { value: 0, delta: 0, trend: [] },
      netProfit: { value: 0, delta: 0, trend: [] },
      receivables: { value: 0, delta: 0, trend: [] },
      cashflow: [],
      expenseBreakdown: [],
      revenueByClient: [],
      recentTransactions: [],
      invoiceSummary: { paid: 0, partial: 0, outstanding: 0, overdue: 0 },
    }),

  async invoices(): Promise<Invoice[]> {
    if (isSupabaseConfigured) {
      const orgId = getCurrentOrgId()
      if (orgId) {
        const supabase = requireSupabase()
        const { data: invs, error } = await supabase
          .from('invoices')
          .select('*, clients(name)')
          .eq('organization_id', orgId)
          .order('created_at', { ascending: false })
        if (error) throw error
        const result: Invoice[] = []
        for (const inv of invs ?? []) {
          const row = inv as Record<string, unknown>
          const { data: items } = await supabase
            .from('invoice_items')
            .select('*')
            .eq('invoice_id', String(row.id))
          result.push({
            id: String(row.id),
            number: (row.invoice_number as string) ?? '',
            client: (row.clients as { name?: string } | null)?.name ?? '',
            project: '—',
            status: String(row.status) as Invoice['status'],
            issuedAt: String(row.issue_date),
            dueDate: String(row.due_date),
            items: (items ?? []).map((it: Record<string, unknown>) => ({
              description: String(it.description),
              qty: Number(it.quantity ?? 1),
              unitPrice: Number(it.unit_price ?? 0),
            })),
            subtotal: Number(row.subtotal ?? 0),
            taxRate: Number(row.tax_rate ?? 0),
            taxAmount: Number(row.tax_amount ?? 0),
            total: Number(row.total ?? 0),
            amountPaid: Number(row.amount_paid ?? 0),
            notes: (row.notes as string) ?? '',
          })
        }
        return result
      }
    }
    return respond([])
  },

  async createInvoice(_input: InvoiceInput): Promise<Invoice> {
    throw new Error('Supabase is not configured.')
  },

  async recordPayment(_invoiceId: string, _input: PaymentInput): Promise<Invoice> {
    throw new Error('Supabase is not configured.')
  },

  async payments(): Promise<Payment[]> {
    if (isSupabaseConfigured) {
      const orgId = getCurrentOrgId()
      if (orgId) {
        const supabase = requireSupabase()
        const { data, error } = await supabase
          .from('payments')
          .select('*, clients(name), invoices(invoice_number)')
          .eq('organization_id', orgId)
          .order('created_at', { ascending: false })
        if (error) throw error
        return (data ?? []).map((r: Record<string, unknown>) => ({
          id: String(r.id),
          number: (r.payment_number as string) ?? '',
          client: (r.clients as { name?: string } | null)?.name ?? '',
          invoiceNumber: (r.invoices as { invoice_number?: string } | null)?.invoice_number ?? '',
          method: String(r.method) as Payment['method'],
          amount: Number(r.amount ?? 0),
          date: String(r.paid_at),
          status: 'completed',
        }))
      }
    }
    return respond([])
  },

  transactions: (): Promise<Transaction[]> => respond([]),

  expenses: (): Promise<Expense[]> => respond([]),

  async createExpense(_input: ExpenseInput): Promise<Expense> {
    throw new Error('Supabase is not configured.')
  },

  async setExpenseStatus(_id: string, _status: Extract<Expense['status'], 'approved' | 'rejected'>): Promise<Expense | undefined> {
    throw new Error('Supabase is not configured.')
  },

  report(_months: number): Promise<ReportsData> {
    return respond({
      series: [],
      totals: { revenue: 0, expenses: 0, profit: 0, margin: 0 },
      byClient: [],
      byCategory: [],
    })
  },
}

