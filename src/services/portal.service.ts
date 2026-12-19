import type { Invoice, Project, Proposal } from '@/types/models'
import { respond } from './http'
import { isSupabaseConfigured, requireSupabase } from '@/lib/supabase'

export interface PortalData {
  projects: Project[]
  invoices: Invoice[]
  proposals: Proposal[]
}

export const portalApi = {
  async get(orgId: string | null, clientId: string | null): Promise<PortalData> {
    if (isSupabaseConfigured && orgId && clientId) {
      const supabase = requireSupabase()
      const { data: projects } = await supabase
        .from('projects')
        .select('*, clients(name)')
        .eq('organization_id', orgId)
        .eq('client_id', clientId)
        .order('created_at', { ascending: false })
      const { data: invoices } = await supabase
        .from('invoices')
        .select('*, clients(name)')
        .eq('organization_id', orgId)
        .eq('client_id', clientId)
        .order('created_at', { ascending: false })
      const { data: proposals } = await supabase
        .from('proposals')
        .select('*, clients(name)')
        .eq('organization_id', orgId)
        .eq('client_id', clientId)
        .order('created_at', { ascending: false })
      return {
        projects: (projects ?? []).map((r: Record<string, unknown>) => ({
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
        })),
        invoices: (invoices ?? []).map((r: Record<string, unknown>) => ({
          id: String(r.id),
          number: (r.invoice_number as string) ?? '',
          client: (r.clients as { name?: string } | null)?.name ?? '',
          project: '—',
          status: String(r.status) as Invoice['status'],
          issuedAt: String(r.issue_date),
          dueDate: String(r.due_date),
          items: [],
          subtotal: Number(r.subtotal ?? 0),
          taxRate: Number(r.tax_rate ?? 0),
          taxAmount: Number(r.tax_amount ?? 0),
          total: Number(r.total ?? 0),
          amountPaid: Number(r.amount_paid ?? 0),
          notes: (r.notes as string) ?? '',
        })),
        proposals: (proposals ?? []).map((r: Record<string, unknown>) => ({
          id: String(r.id),
          number: (r.proposal_number as string) ?? '',
          title: String(r.title),
          client: (r.clients as { name?: string } | null)?.name ?? '',
          value: Number(r.total ?? 0),
          status: String(r.status) as Proposal['status'],
          issuedAt: String(r.issue_date),
          validUntil: r.valid_until ? String(r.valid_until) : '',
          owner: '—',
          notes: (r.notes as string) ?? '',
          items: [],
        })),
      }
    }
    return respond({ projects: [], invoices: [], proposals: [] })
  },
}