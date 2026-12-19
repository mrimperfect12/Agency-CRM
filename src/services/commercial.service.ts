import type {
  AdSeriesPoint,
  Campaign,
  ContentItem,
  Keyword,
  PackagePlan,
  SeoProject,
  SeoSeriesPoint,
  Service,
  SocialAccount,
  SocialPost,
  SocialSeriesPoint,
  Subscription,
} from '@/types/models'
import { respond } from './http'
import { isSupabaseConfigured, requireSupabase } from '@/lib/supabase'
import { getCurrentOrgId } from '@/lib/org'

export interface ServiceInput {
  name: string
  category: string
  billingType: Service['billingType']
  price: number
  description: string
}

export interface SeoData {
  projects: SeoProject[]
  keywords: Keyword[]
  series: SeoSeriesPoint[]
}

export interface SocialData {
  accounts: SocialAccount[]
  posts: SocialPost[]
  series: SocialSeriesPoint[]
}

export const servicesApi = {
  async list(): Promise<Service[]> {
    if (isSupabaseConfigured) {
      const orgId = getCurrentOrgId()
      if (orgId) {
        const supabase = requireSupabase()
        const { data, error } = await supabase
          .from('services')
          .select('*')
          .eq('organization_id', orgId)
          .order('created_at', { ascending: false })
        if (error) throw error
        return (data ?? []).map((r: Record<string, unknown>) => ({
          id: String(r.id),
          name: String(r.name),
          category: (r.category as string) ?? '',
          description: (r.description as string) ?? '',
          billingType: String(r.billing_type) as Service['billingType'],
          price: Number(r.unit_price ?? 0),
          active: Boolean(r.is_active),
        }))
      }
    }
    return respond([])
  },

  async create(input: ServiceInput): Promise<Service> {
    if (isSupabaseConfigured) {
      const orgId = getCurrentOrgId()
      if (orgId) {
        const supabase = requireSupabase()
        const { data, error } = await supabase
          .from('services')
          .insert({
            organization_id: orgId,
            name: input.name,
            category: input.category,
            description: input.description,
            billing_type: input.billingType,
            unit_price: input.price,
            is_active: true,
          } as never)
          .select('*')
          .single()
        if (error) throw error
        const r = data as Record<string, unknown>
        return {
          id: String(r.id),
          name: String(r.name),
          category: (r.category as string) ?? '',
          description: (r.description as string) ?? '',
          billingType: String(r.billing_type) as Service['billingType'],
          price: Number(r.unit_price ?? 0),
          active: Boolean(r.is_active),
        }
      }
    }
    throw new Error('Supabase is not configured.')
  },

  async toggleActive(id: string): Promise<Service | undefined> {
    if (isSupabaseConfigured) {
      const supabase = requireSupabase()
      const { data: existing } = await supabase.from('services').select('is_active').eq('id', id).single()
      const next = !Boolean((existing as Record<string, unknown> | null)?.is_active)
      const { data, error } = await supabase
        .from('services')
        .update({ is_active: next } as never)
        .eq('id', id)
        .select('*')
        .single()
      if (error) throw error
      const r = data as Record<string, unknown>
      return {
        id: String(r.id),
        name: String(r.name),
        category: (r.category as string) ?? '',
        description: (r.description as string) ?? '',
        billingType: String(r.billing_type) as Service['billingType'],
        price: Number(r.unit_price ?? 0),
        active: Boolean(r.is_active),
      }
    }
    throw new Error('Supabase is not configured.')
  },
}

export const packagesApi = {
  async list(): Promise<PackagePlan[]> {
    if (isSupabaseConfigured) {
      const orgId = getCurrentOrgId()
      if (orgId) {
        const supabase = requireSupabase()
        const { data: pkgs, error } = await supabase
          .from('service_packages')
          .select('*')
          .eq('organization_id', orgId)
          .order('created_at', { ascending: false })
        if (error) throw error
        const result: PackagePlan[] = []
        for (const p of pkgs ?? []) {
          const row = p as Record<string, unknown>
          const { data: items } = await supabase
            .from('service_package_items')
            .select('service_id, services(name)')
            .eq('package_id', String(row.id))
          const serviceNames = (items ?? []).map((it: Record<string, unknown>) =>
            String((it.services as { name?: string } | null)?.name ?? it.service_id),
          )
          result.push({
            id: String(row.id),
            name: String(row.name),
            description: (row.description as string) ?? '',
            price: Number(row.price ?? 0),
            billingType: String(row.billing_type) as PackagePlan['billingType'],
            services: serviceNames,
            popular: false,
            active: Boolean(row.is_active),
          })
        }
        return result
      }
    }
    return respond([])
  },
}

export const subscriptionsApi = {
  async list(): Promise<Subscription[]> {
    if (isSupabaseConfigured) {
      const orgId = getCurrentOrgId()
      if (orgId) {
        const supabase = requireSupabase()
        const { data, error } = await supabase
          .from('subscriptions')
          .select('*, clients(name)')
          .eq('organization_id', orgId)
          .order('created_at', { ascending: false })
        if (error) throw error
        return (data ?? []).map((r: Record<string, unknown>) => ({
          id: String(r.id),
          client: (r.clients as { name?: string } | null)?.name ?? '',
          plan: String(r.name),
          status: String(r.status) as Subscription['status'],
          billingCycle: String(r.billing_cycle) as Subscription['billingCycle'],
          amount: Number(r.price ?? 0),
          nextBillingDate: r.next_billing_date ? String(r.next_billing_date) : '',
          startedAt: String(r.starts_on),
        }))
      }
    }
    return respond([])
  },
}

export const marketingApi = {
  async campaigns(): Promise<Campaign[]> {
    if (isSupabaseConfigured) {
      const orgId = getCurrentOrgId()
      if (orgId) {
        const supabase = requireSupabase()
        const { data, error } = await supabase
          .from('campaigns')
          .select('*, clients(name)')
          .eq('organization_id', orgId)
          .order('created_at', { ascending: false })
        if (error) throw error
        return (data ?? []).map((r: Record<string, unknown>) => ({
          id: String(r.id),
          name: String(r.name),
          client: (r.clients as { name?: string } | null)?.name ?? '',
          platform: 'Google Ads',
          channel: String(r.channel ?? 'ads') as Campaign['channel'],
          status: String(r.status ?? 'planned') as Campaign['status'],
          budget: Number(r.budget ?? 0),
          spend: Number(r.spend ?? 0),
          leads: 0,
          conversions: 0,
          revenue: 0,
          startDate: r.starts_on ? String(r.starts_on) : '',
          endDate: r.ends_on ? String(r.ends_on) : '',
          owner: '—',
        }))
      }
    }
    return respond([])
  },
  adSeries: (): Promise<AdSeriesPoint[]> => respond([]),

  async seo(): Promise<SeoData> {
    if (isSupabaseConfigured) {
      const orgId = getCurrentOrgId()
      if (orgId) {
        const supabase = requireSupabase()
        const { data, error } = await supabase
          .from('seo_reports')
          .select('*, clients(name)')
          .eq('organization_id', orgId)
          .order('created_at', { ascending: false })
        if (error) throw error
        const projects: SeoProject[] = (data ?? []).map((r: Record<string, unknown>) => ({
          id: String(r.id),
          client: (r.clients as { name?: string } | null)?.name ?? '',
          domain: (r.domain as string) ?? '',
          keywords: Number(r.keywords_tracked ?? 0),
          avgPosition: Number(r.avg_position ?? 0),
          top3: 0,
          traffic: Number(r.organic_traffic ?? 0),
          status: 'active',
          owner: '—',
        }))
        return respond({ projects, keywords: [], series: [] })
      }
    }
    return respond({
      projects: [],
      keywords: [],
      series: [],
    })
  },

  async social(): Promise<SocialData> {
    if (isSupabaseConfigured) {
      const orgId = getCurrentOrgId()
      if (orgId) {
        const supabase = requireSupabase()
        const { data: accounts, error: aErr } = await supabase
          .from('social_accounts')
          .select('*, clients(name)')
          .eq('organization_id', orgId)
          .order('created_at', { ascending: false })
        if (aErr) throw aErr
        const { data: posts, error: pErr } = await supabase
          .from('social_posts')
          .select('*')
          .eq('organization_id', orgId)
          .order('created_at', { ascending: false })
        if (pErr) throw pErr
        const mappedAccounts: SocialAccount[] = (accounts ?? []).map((r: Record<string, unknown>) => ({
          id: String(r.id),
          client: (r.clients as { name?: string } | null)?.name ?? '',
          platform: String(r.platform) as SocialAccount['platform'],
          handle: String(r.handle),
          followers: 0,
          engagementRate: 0,
          postsCount: 0,
        }))
        const mappedPosts: SocialPost[] = (posts ?? []).map((r: Record<string, unknown>) => ({
          id: String(r.id),
          client: '',
          platform: 'Instagram',
          title: String(r.content ?? '').slice(0, 60),
          status: String(r.status) as SocialPost['status'],
          publishedAt: r.published_at ? String(r.published_at) : (r.scheduled_at ? String(r.scheduled_at) : ''),
          impressions: 0,
          likes: 0,
          comments: 0,
          shares: 0,
        }))
        return respond({ accounts: mappedAccounts, posts: mappedPosts, series: [] })
      }
    }
    return respond({
      accounts: [],
      posts: [],
      series: [],
    })
  },

  content: (): Promise<ContentItem[]> => respond([]),
}
