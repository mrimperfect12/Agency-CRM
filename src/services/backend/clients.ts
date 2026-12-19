import { requireSupabase } from './client';
import type { Database } from '@/types/database';

type Client = Database['public']['Tables']['clients']['Row'];
type ClientInsert = Database['public']['Tables']['clients']['Insert'];
type ClientUpdate = Database['public']['Tables']['clients']['Update'];

export async function listClients(orgId: string, status?: 'active' | 'inactive') {
  const supabase = requireSupabase();
  let query = supabase.from('clients').select('*').eq('organization_id', orgId).order('created_at', { ascending: false });
  if (status) query = query.eq('status', status);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Client[];
}

export async function getClient(id: string) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.from('clients').select('*').eq('id', id).single();
  if (error) throw error;
  return data as Client;
}

export async function createClient(input: ClientInsert) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.from('clients').insert(input).select('*').single();
  if (error) throw error;
  return data as Client;
}

export async function updateClient(id: string, input: ClientUpdate) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.from('clients').update(input).eq('id', id).select('*').single();
  if (error) throw error;
  return data as Client;
}

export async function archiveClient(id: string) {
  return updateClient(id, { archived_at: new Date().toISOString() } as ClientUpdate);
}

export async function onboardClient(clientId: string, packageId?: string, startDate?: string) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('onboard_client', {
    p_client_id: clientId,
    p_package_id: packageId ?? null,
    p_start_date: startDate ?? null,
  });
  if (error) throw error;
  return data as { client_id: string; subscription_id: string | null };
}
