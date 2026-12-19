import { requireSupabase } from './client';
import type { Database } from '@/types/database';

type Invoice = Database['public']['Tables']['invoices']['Row'];

export async function listInvoices(orgId: string, clientId?: string) {
  const supabase = requireSupabase();
  let query = supabase.from('invoices').select('*').eq('organization_id', orgId).order('created_at', { ascending: false });
  if (clientId) query = query.eq('client_id', clientId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Invoice[];
}

export async function getInvoice(id: string) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.from('invoices').select('*').eq('id', id).single();
  if (error) throw error;
  return data as Invoice;
}

export async function generateInvoice(clientId: string, items: unknown[], options: Record<string, unknown> = {}) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('generate_invoice', {
    p_client_id: clientId,
    p_items: items as never,
    p_options: options as never,
  });
  if (error) throw error;
  return data as string;
}

export async function recordPayment(
  invoiceId: string,
  amount: number,
  method = 'bank_transfer',
  reference?: string,
  paidAt?: string,
  notes?: string,
) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('record_payment', {
    p_invoice_id: invoiceId,
    p_amount: amount,
    p_method: method,
    p_reference: reference ?? null,
    p_paid_at: paidAt ?? new Date().toISOString(),
    p_notes: notes ?? null,
  });
  if (error) throw error;
  return data as string;
}

export async function listPayments(invoiceId: string) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.from('payments').select('*').eq('invoice_id', invoiceId).order('paid_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}
