import type { Client, Feedback } from '@/types/models'
import { respond } from './http'
import { isSupabaseConfigured } from '@/lib/supabase'
import { getCurrentOrgId, getCurrentMemberId } from '@/lib/org'
import * as backendClients from '@/services/backend/clients'

function mapClient(row: Record<string, unknown>): Client {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    industry: (row.industry as string) ?? '',
    contactName: '—',
    email: (row.email as string) ?? '',
    phone: (row.phone as string) ?? '—',
    website: (row.website as string) ?? '—',
    status: String(row.status ?? 'active') as Client['status'],
    accountManager: '—',
    mrr: 0,
    projectsCount: 0,
    openBalance: 0,
    since: String(row.created_at ?? new Date().toISOString()),
    location: '—',
    tags: (row.tags as string[]) ?? [],
    notes: (row.internal_notes as string) ?? '',
    convertedFromLead: row.source_lead_id ? String(row.source_lead_id) : undefined,
    convertedAt: row.converted_at ? String(row.converted_at) : undefined,
  }
}

export interface ClientInput {
  name: string
  industry: string
  contactName: string
  email: string
  phone: string
  website: string
  status: 'active' | 'inactive'
  accountManager: string
  notes: string
}

export const clientsApi = {
  async list(): Promise<Client[]> {
    if (isSupabaseConfigured) {
      const orgId = getCurrentOrgId()
      if (orgId) {
        const rows = await backendClients.listClients(orgId)
        return rows.map((r) => mapClient(r as unknown as Record<string, unknown>))
      }
    }
    return respond([])
  },

  async create(input: ClientInput): Promise<Client> {
    if (isSupabaseConfigured) {
      const orgId = getCurrentOrgId()
      const memberId = getCurrentMemberId()
      if (orgId) {
        const row = await backendClients.createClient({
          organization_id: orgId,
          name: input.name,
          industry: input.industry,
          email: input.email,
          phone: input.phone,
          website: input.website,
          status: input.status,
          internal_notes: input.notes,
          created_by: memberId ?? undefined,
        } as never)
        return mapClient(row as unknown as Record<string, unknown>)
      }
    }
    throw new Error('Supabase is not configured.')
  },
}

export const feedbackApi = {
  list: (): Promise<Feedback[]> => respond([]),
}