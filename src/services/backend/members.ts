import { requireSupabase } from './client'
import type { Database } from '@/types/database'

type Member = Database['public']['Tables']['organization_members']['Row']

export async function listMembers(orgId: string) {
  const supabase = requireSupabase()
  const { data, error } = await supabase
    .from('organization_members')
    .select('*')
    .eq('organization_id', orgId)
    .order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []) as Member[]
}

export async function updateMemberRole(memberId: string, role: string) {
  const supabase = requireSupabase()
  const { error } = await supabase.from('organization_members').update({ role }).eq('id', memberId)
  if (error) throw error
}

export async function updateMemberStatus(memberId: string, status: 'active' | 'inactive' | 'invited') {
  const supabase = requireSupabase()
  const { error } = await supabase.from('organization_members').update({ status }).eq('id', memberId)
  if (error) throw error
}

export async function inviteMember(orgId: string, email: string, role: string, fullName?: string) {
  const supabase = requireSupabase()
  const { data, error } = await supabase.functions.invoke('invite-user', {
    body: { organization_id: orgId, email, role, full_name: fullName },
  })
  if (error) throw error
  return data
}
