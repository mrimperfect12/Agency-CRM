import { sleep } from '@/lib/utils'
import type { Invoice } from '@/types/models'

/**
 * Mock transport for Phase 2 (frontend only).
 * Later phases replace the mock bodies with Supabase calls behind the same API objects.
 */
export const LATENCY_MS = import.meta.env.MODE === 'test' ? 0 : 160

export async function respond<T>(value: T): Promise<T> {
  await sleep(LATENCY_MS)
  return value
}

export const round2 = (value: number) => Math.round(value * 100) / 100

export function invoiceBalance(invoice: Invoice) {
  return Math.max(0, round2(invoice.total - invoice.amountPaid))
}

export function isReceivable(invoice: Invoice) {
  return invoice.status === 'sent' || invoice.status === 'partial' || invoice.status === 'overdue'
}

const CYCLE_MONTHS: Record<string, number> = { monthly: 1, quarterly: 3, yearly: 12 }

export function subscriptionMonthlyAmount(amount: number, cycle: string) {
  return amount / (CYCLE_MONTHS[cycle] ?? 1)
}

