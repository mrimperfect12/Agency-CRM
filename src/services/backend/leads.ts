import { requireSupabase } from './client';
import { escapeLike } from '@/lib/utils';
import type { Database } from '@/types/database';

type Lead = Database['public']['Tables']['leads']['Row'];
type LeadInsert = Database['public']['Tables']['leads']['Insert'];
type LeadUpdate = Database['public']['Tables']['leads']['Update'];

export async function listLeads(orgId: string, filters: { status?: string; search?: string } = {}) {
  const supabase = requireSupabase();
  let query = supabase.from('leads').select('*').eq('organization_id', orgId).order('created_at', { ascending: false });
  if (filters.status) query = query.eq('status', filters.status);
  if (filters.search) query = query.ilike('company_name', `%${escapeLike(filters.search)}%`);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Lead[];
}

export async function getLead(id: string) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.from('leads').select('*').eq('id', id).single();
  if (error) throw error;
  return data as Lead;
}

export async function createLead(input: LeadInsert) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.from('leads').insert(input).select('*').single();
  if (error) throw error;
  return data as Lead;
}

export async function updateLead(id: string, input: LeadUpdate) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.from('leads').update(input).eq('id', id).select('*').single();
  if (error) throw error;
  return data as Lead;
}

export async function archiveLead(id: string) {
  return updateLead(id, { archived_at: new Date().toISOString() } as LeadUpdate);
}

export async function convertLeadToClient(
  leadId: string,
  clientData: Record<string, unknown> = {},
  contactData: Record<string, unknown> | null = null,
) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('convert_lead_to_client', {
    p_lead_id: leadId,
    p_client_data: clientData as never,
    p_contact_data: contactData as never,
  });
  if (error) throw error;
  return data as string;
}

export async function listLeadActivities(leadId: string) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('lead_activities')
    .select('*')
    .eq('lead_id', leadId)
    .order('occurred_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}
