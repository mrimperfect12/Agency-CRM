import { requireSupabase } from './client';
import type { Database } from '@/types/database';

type Project = Database['public']['Tables']['projects']['Row'];
type ProjectInsert = Database['public']['Tables']['projects']['Insert'];

export async function listProjects(orgId: string, clientId?: string) {
  const supabase = requireSupabase();
  let query = supabase.from('projects').select('*').eq('organization_id', orgId).order('created_at', { ascending: false });
  if (clientId) query = query.eq('client_id', clientId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Project[];
}

export async function getProject(id: string) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.from('projects').select('*').eq('id', id).single();
  if (error) throw error;
  return data as Project;
}

export async function createProject(input: ProjectInsert) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.from('projects').insert(input).select('*').single();
  if (error) throw error;
  return data as Project;
}

export async function updateProjectStatus(projectId: string, status: string, progress?: number) {
  const supabase = requireSupabase();
  const { error } = await supabase.rpc('update_project_status', {
    p_project_id: projectId,
    p_status: status,
    p_progress: progress ?? null,
  });
  if (error) throw error;
}

export async function listTasks(projectId?: string, assigneeMemberId?: string) {
  const supabase = requireSupabase();
  let query = supabase.from('tasks').select('*').order('created_at', { ascending: false });
  if (projectId) query = query.eq('project_id', projectId);
  if (assigneeMemberId) query = query.eq('assignee_member_id', assigneeMemberId);
  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}
