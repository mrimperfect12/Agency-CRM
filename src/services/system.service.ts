import { allNavItems } from '@/config/nav'
import type { NotificationItem, SearchResult } from '@/types/models'
import { respond } from './http'
import { isSupabaseConfigured, requireSupabase } from '@/lib/supabase'
import { getCurrentOrgId } from '@/lib/org'

export const notificationsApi = {
  async list(): Promise<NotificationItem[]> {
    if (isSupabaseConfigured) {
      const orgId = getCurrentOrgId()
      if (orgId) {
        const supabase = requireSupabase()
        const { data, error } = await supabase
          .from('notifications')
          .select('*')
          .eq('organization_id', orgId)
          .order('created_at', { ascending: false })
        if (error) throw error
        return (data ?? []).map((r: Record<string, unknown>) => ({
          id: String(r.id),
          title: String(r.title),
          body: (r.body as string) ?? '',
          type: 'system',
          createdAt: String(r.created_at),
          read: Boolean(r.is_read),
          link: (r.link as string) ?? undefined,
        }))
      }
    }
    return respond([])
  },

  async markRead(id: string): Promise<void> {
    if (isSupabaseConfigured) {
      const supabase = requireSupabase()
      await supabase.from('notifications').update({ is_read: true } as never).eq('id', id)
      return
    }
    await respond(null)
  },

  async markAllRead(): Promise<void> {
    if (isSupabaseConfigured) {
      const orgId = getCurrentOrgId()
      if (orgId) {
        const supabase = requireSupabase()
        await supabase.from('notifications').update({ is_read: true } as never).eq('organization_id', orgId)
      }
      return
    }
    await respond(null)
  },
}

/** Searches pages and preview records. */
export const searchApi = {
  search(query: string): Promise<SearchResult[]> {
    const q = query.trim().toLowerCase()
    if (!q) return respond([])
    const results: SearchResult[] = []

    for (const item of allNavItems) {
      if (
        item.label.toLowerCase().includes(q) ||
        (item.keywords ?? '').toLowerCase().includes(q)
      ) {
        results.push({
          id: `page-${item.to}`,
          title: item.label,
          subtitle: 'Page',
          group: 'Pages',
          href: item.to,
        })
      }
    }


    return respond(results.slice(0, 14))
  },
}
