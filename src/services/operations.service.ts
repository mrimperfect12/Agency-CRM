import type { CalendarEvent, DocumentItem, Employee, Project, Task } from '@/types/models'
import { respond } from './http'
import { isSupabaseConfigured, requireSupabase } from '@/lib/supabase'
import { getCurrentOrgId } from '@/lib/org'

export interface TaskInput {
  title: string
  project: string
  assignee: string
  priority: Task['priority']
  status: Task['status']
  dueDate: string
  description: string
}

export const projectsApi = {
  async list(): Promise<Project[]> {
    if (isSupabaseConfigured) {
      const orgId = getCurrentOrgId()
      if (orgId) {
        const supabase = requireSupabase()
        const { data, error } = await supabase
          .from('projects')
          .select('*, clients(name)')
          .eq('organization_id', orgId)
          .order('created_at', { ascending: false })
        if (error) throw error
        return (data ?? []).map((r: Record<string, unknown>) => ({
          id: String(r.id),
          name: String(r.name),
          client: (r.clients as { name?: string } | null)?.name ?? '',
          status: String(r.status) as Project['status'],
          priority: String(r.priority) as Project['priority'],
          progress: Number(r.progress ?? 0),
          startDate: r.start_date ? String(r.start_date) : '',
          dueDate: r.due_date ? String(r.due_date) : '',
          budget: Number(r.budget ?? 0),
          manager: '—',
          team: [],
          description: (r.description as string) ?? '',
          milestones: [],
        }))
      }
    }
    return respond([])
  },
}

export const tasksApi = {
  async list(): Promise<Task[]> {
    if (isSupabaseConfigured) {
      const orgId = getCurrentOrgId()
      if (orgId) {
        const supabase = requireSupabase()
        const { data, error } = await supabase
          .from('tasks')
          .select('*, projects(name), clients(name)')
          .eq('organization_id', orgId)
          .order('created_at', { ascending: false })
        if (error) throw error
        return (data ?? []).map((r: Record<string, unknown>) => ({
          id: String(r.id),
          title: String(r.title),
          project: (r.projects as { name?: string } | null)?.name ?? 'Internal',
          client: (r.clients as { name?: string } | null)?.name ?? 'Internal',
          assignee: '—',
          priority: String(r.priority) as Task['priority'],
          status: String(r.status) as Task['status'],
          dueDate: r.due_date ? String(r.due_date) : new Date().toISOString(),
          description: (r.description as string) ?? '',
          tags: [],
        }))
      }
    }
    return respond([])
  },

  async create(input: TaskInput): Promise<Task> {
    if (isSupabaseConfigured) {
      const orgId = getCurrentOrgId()
      if (orgId) {
        const supabase = requireSupabase()
        const { data, error } = await supabase
          .from('tasks')
          .insert({
            organization_id: orgId,
            title: input.title,
            priority: input.priority,
            status: input.status,
            due_date: new Date(`${input.dueDate}T17:00:00`).toISOString(),
            description: input.description,
          } as never)
          .select('*, projects(name), clients(name)')
          .single()
        if (error) throw error
        const r = data as Record<string, unknown>
        return {
          id: String(r.id),
          title: String(r.title),
          project: (r.projects as { name?: string } | null)?.name ?? 'Internal',
          client: (r.clients as { name?: string } | null)?.name ?? 'Internal',
          assignee: '—',
          priority: String(r.priority) as Task['priority'],
          status: String(r.status) as Task['status'],
          dueDate: r.due_date ? String(r.due_date) : new Date().toISOString(),
          description: (r.description as string) ?? '',
          tags: ['New'],
        }
      }
    }
    throw new Error('Supabase is not configured.')
  },

  async updateStatus(id: string, status: Task['status']): Promise<Task | undefined> {
    if (isSupabaseConfigured) {
      const supabase = requireSupabase()
      const { data, error } = await supabase
        .from('tasks')
        .update({ status } as never)
        .eq('id', id)
        .select('*, projects(name), clients(name)')
        .single()
      if (error) throw error
      const r = data as Record<string, unknown>
      return {
        id: String(r.id),
        title: String(r.title),
        project: (r.projects as { name?: string } | null)?.name ?? 'Internal',
        client: (r.clients as { name?: string } | null)?.name ?? 'Internal',
        assignee: '—',
        priority: String(r.priority) as Task['priority'],
        status: String(r.status) as Task['status'],
        dueDate: r.due_date ? String(r.due_date) : new Date().toISOString(),
        description: (r.description as string) ?? '',
        tags: [],
      }
    }
    throw new Error('Supabase is not configured.')
  },
}

export const documentsApi = {
  list: (): Promise<DocumentItem[]> => respond([]),
}

export const teamApi = {
  employees: (): Promise<Employee[]> => respond([]),
}

export const calendarApi = {
  events: (): Promise<CalendarEvent[]> => respond([]),
}
