import { isSupabaseConfigured, requireSupabase } from '@/lib/supabase'
import { getCurrentOrgId, getCurrentMemberId } from '@/lib/org'
import * as backendLeads from '@/services/backend/leads'
import type {
  Deal,
  FollowUp,
  Lead,
  LeadActivity,
  LeadSource,
  Meeting,
  PipelineStage,
  Proposal,
  SalesDashboardData,
} from '@/types/models'
import { respond } from './http'

export interface LeadInput {
  firstName: string
  lastName: string
  company: string
  email: string
  phone: string
  source: LeadSource
  rating: 'hot' | 'warm' | 'cold'
  estimatedValue: number
  notes: string
}

export interface FollowUpInput {
  title: string
  relatedType: 'lead' | 'client'
  relatedName: string
  channel: FollowUp['channel']
  dueDate: string
  notes: string
}

const SOURCE_MAP: Record<string, LeadSource> = {
  referral: 'Referral', website: 'Website', social: 'Social', ads: 'Ads',
  cold_outreach: 'Cold outreach', event: 'Event', other: 'Other',
}
const SOURCE_REV: Record<LeadSource, string> = {
  Referral: 'referral', Website: 'website', Social: 'social', Ads: 'ads',
  'Cold outreach': 'cold_outreach', Event: 'event', Other: 'other',
}

function mapLead(row: Record<string, unknown>): Lead {
  return {
    id: String(row.id),
    name: `${row.first_name ?? ''} ${row.last_name ?? ''}`.trim(),
    company: (row.company_name as string) ?? '',
    email: (row.email as string) ?? '',
    phone: (row.phone as string) ?? '—',
    source: SOURCE_MAP[String(row.source ?? 'other')] ?? 'Other',
    status: String(row.status ?? 'new') as Lead['status'],
    rating: String(row.rating ?? 'warm') as Lead['rating'],
    estimatedValue: Number(row.estimated_value ?? 0),
    owner: '—',
    createdAt: String(row.created_at),
    lastActivityAt: String(row.updated_at ?? row.created_at),
    convertedAt: row.converted_at ? String(row.converted_at) : undefined,
    notes: (row.notes as string) ?? '',
  }
}

export const leadsApi = {
  async list(): Promise<Lead[]> {
    if (isSupabaseConfigured) {
      const orgId = getCurrentOrgId()
      if (orgId) {
        const rows = await backendLeads.listLeads(orgId)
        return rows.map((r) => mapLead(r as unknown as Record<string, unknown>))
      }
    }
    return respond([])
  },

  async create(input: LeadInput): Promise<Lead> {
    if (isSupabaseConfigured) {
      const orgId = getCurrentOrgId()
      const memberId = getCurrentMemberId()
      if (orgId) {
        const row = await backendLeads.createLead({
          organization_id: orgId,
          first_name: input.firstName,
          last_name: input.lastName,
          company_name: input.company,
          email: input.email,
          phone: input.phone,
          source: SOURCE_REV[input.source],
          rating: input.rating,
          estimated_value: input.estimatedValue,
          notes: input.notes,
          created_by: memberId ?? undefined,
        } as never)
        return mapLead(row as unknown as Record<string, unknown>)
      }
    }
    throw new Error('Supabase is not configured.')
  },

  async updateStatus(id: string, status: Lead['status']): Promise<Lead | undefined> {
    if (isSupabaseConfigured) {
      const row = await backendLeads.updateLead(id, { status } as never)
      return mapLead(row as unknown as Record<string, unknown>)
    }
    throw new Error('Supabase is not configured.')
  },

  async activities(leadId: string): Promise<LeadActivity[]> {
    if (isSupabaseConfigured) {
      const rows = await backendLeads.listLeadActivities(leadId)
      return rows.map((r: Record<string, unknown>) => ({
        id: String(r.id),
        type: 'note',
        title: String(r.summary ?? ''),
        detail: r.details ? String(r.details) : undefined,
        at: String(r.occurred_at ?? r.created_at),
        by: '—',
      }))
    }
    return respond([])
  },
}

export const followUpsApi = {
  list: (): Promise<FollowUp[]> => respond([]),

  async setDone(_id: string, _done: boolean): Promise<FollowUp | undefined> {
    throw new Error('Supabase is not configured.')
  },

  async create(_input: FollowUpInput): Promise<FollowUp> {
    throw new Error('Supabase is not configured.')
  },
}

export const meetingsApi = {
  list: (): Promise<Meeting[]> => respond([]),

  async updateStatus(_id: string, _status: Meeting['status']): Promise<Meeting | undefined> {
    throw new Error('Supabase is not configured.')
  },
}

export const pipelineApi = {
  async stages(): Promise<PipelineStage[]> {
    if (isSupabaseConfigured) {
      const orgId = getCurrentOrgId()
      if (orgId) {
        const supabase = requireSupabase()
        const { data, error } = await supabase
          .from('pipeline_stages')
          .select('*')
          .eq('organization_id', orgId)
          .order('position', { ascending: true })
        if (error) throw error
        return (data ?? []).map((r: Record<string, unknown>) => ({
          id: String(r.id),
          name: String(r.name),
          tone: String(r.tone) as PipelineStage['tone'],
          probability: Number(r.probability ?? 0),
          isTerminal: Boolean(r.is_terminal),
        }))
      }
    }
    return respond([])
  },

  async deals(): Promise<Deal[]> {
    if (isSupabaseConfigured) {
      const orgId = getCurrentOrgId()
      if (orgId) {
        const supabase = requireSupabase()
        const { data, error } = await supabase
          .from('deals')
          .select('*, clients(name)')
          .eq('organization_id', orgId)
          .order('created_at', { ascending: false })
        if (error) throw error
        return (data ?? []).map((r: Record<string, unknown>) => ({
          id: String(r.id),
          title: String(r.title),
          client: (r.clients as { name?: string } | null)?.name ?? '',
          value: Number(r.value ?? 0),
          stageId: String(r.stage_id),
          owner: '—',
          expectedCloseAt: r.expected_close_at ? String(r.expected_close_at) : new Date().toISOString(),
          createdAt: String(r.created_at),
          nextStep: (r.next_step as string) ?? '',
        }))
      }
    }
    return respond([])
  },

  async moveDeal(dealId: string, stageId: string): Promise<Deal | undefined> {
    if (isSupabaseConfigured) {
      const supabase = requireSupabase()
      const { data, error } = await supabase
        .from('deals')
        .update({ stage_id: stageId } as never)
        .eq('id', dealId)
        .select('*, clients(name)')
        .single()
      if (error) throw error
      const r = data as Record<string, unknown>
      return {
        id: String(r.id),
        title: String(r.title),
        client: (r.clients as { name?: string } | null)?.name ?? '',
        value: Number(r.value ?? 0),
        stageId: String(r.stage_id),
        owner: '—',
        expectedCloseAt: r.expected_close_at ? String(r.expected_close_at) : new Date().toISOString(),
        createdAt: String(r.created_at),
        nextStep: (r.next_step as string) ?? '',
      }
    }
    throw new Error('Supabase is not configured.')
  },
}

export interface ProposalInput {
  title: string
  clientId?: string
  leadId?: string
  validUntil?: string
  notes?: string
  items: { description: string; qty: number; unitPrice: number }[]
}

export const proposalsApi = {
  async list(): Promise<Proposal[]> {
    if (isSupabaseConfigured) {
      const orgId = getCurrentOrgId()
      if (orgId) {
        const supabase = requireSupabase()
        const { data: proposals, error } = await supabase
          .from('proposals')
          .select('*, clients(name)')
          .eq('organization_id', orgId)
          .order('created_at', { ascending: false })
        if (error) throw error
        const result: Proposal[] = []
        for (const p of proposals ?? []) {
          const row = p as Record<string, unknown>
          const { data: items } = await supabase
            .from('proposal_items')
            .select('*')
            .eq('proposal_id', String(row.id))
          result.push({
            id: String(row.id),
            number: (row.proposal_number as string) ?? '',
            title: String(row.title),
            client: (row.clients as { name?: string } | null)?.name ?? '',
            value: Number(row.total ?? 0),
            status: String(row.status ?? 'draft') as Proposal['status'],
            issuedAt: String(row.issue_date),
            validUntil: row.valid_until ? String(row.valid_until) : '',
            owner: '—',
            notes: (row.notes as string) ?? '',
            items: (items ?? []).map((it: Record<string, unknown>) => ({
              description: String(it.description),
              qty: Number(it.quantity ?? 1),
              unitPrice: Number(it.unit_price ?? 0),
            })),
          })
        }
        return result
      }
    }
    return respond([])
  },

  async create(input: ProposalInput): Promise<Proposal> {
    if (isSupabaseConfigured) {
      const orgId = getCurrentOrgId()
      const memberId = getCurrentMemberId()
      if (orgId) {
        const supabase = requireSupabase()
        const { data: row, error } = await supabase
          .from('proposals')
          .insert({
            organization_id: orgId,
            title: input.title,
            client_id: input.clientId ?? null,
            lead_id: input.leadId ?? null,
            status: 'draft',
            issue_date: new Date().toISOString().slice(0, 10),
            valid_until: input.validUntil || null,
            notes: input.notes || null,
            created_by: memberId ?? null,
          } as never)
          .select('*, clients(name)')
          .single()
        if (error) throw error
        const proposalRow = row as Record<string, unknown>
        if (input.items.length > 0) {
          const { error: itemsError } = await supabase
            .from('proposal_items')
            .insert(
              input.items.map((item, index) => ({
                organization_id: orgId,
                proposal_id: String(proposalRow.id),
                description: item.description,
                quantity: item.qty,
                unit_price: item.unitPrice,
                position: index,
              })) as never,
            )
          if (itemsError) throw itemsError
        }
        return {
          id: String(proposalRow.id),
          number: (proposalRow.proposal_number as string) ?? '',
          title: String(proposalRow.title),
          client: (proposalRow.clients as { name?: string } | null)?.name ?? '',
          value: input.items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0),
          status: String(proposalRow.status ?? 'draft') as Proposal['status'],
          issuedAt: String(proposalRow.issue_date),
          validUntil: proposalRow.valid_until ? String(proposalRow.valid_until) : '',
          owner: '—',
          notes: (proposalRow.notes as string) ?? '',
          items: input.items.map((item) => ({
            description: item.description,
            qty: item.qty,
            unitPrice: item.unitPrice,
          })),
        }
      }
    }
    throw new Error('Supabase is not configured.')
  },
}


export const salesDashboardApi = {
  get: (): Promise<SalesDashboardData> =>
    respond({
      pipelineValue: { value: 0, delta: 0, trend: [] },
      wonThisMonth: { value: 0, delta: 0, trend: [] },
      winRate: { value: 0, delta: 0, trend: [] },
      avgDealSize: { value: 0, delta: 0, trend: [] },
      revenueVsTarget: [],
      goal: { achieved: 0, target: 0, percent: 0 },
      stageBreakdown: [],
      leaderboard: [],
      heatmap: [],
      closingSoon: [],
    }),
}
