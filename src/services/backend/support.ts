import { requireSupabase } from './client';

export async function listSupportRequests(orgId: string, clientId?: string) {
  const supabase = requireSupabase();
  let query = supabase.from('support_requests').select('*').eq('organization_id', orgId).order('created_at', { ascending: false });
  if (clientId) query = query.eq('client_id', clientId);
  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function createSupportRequest(input: {
  organization_id: string;
  client_id: string;
  subject: string;
  description: string;
  category?: string;
  priority?: string;
  created_by_client_user?: string;
  created_by_member?: string;
}) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.from('support_requests').insert(input).select('*').single();
  if (error) throw error;
  return data;
}
