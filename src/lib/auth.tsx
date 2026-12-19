import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import { isSupabaseConfigured, requireSupabase } from '@/lib/supabase'
import { setCurrentOrgId, setCurrentMemberId } from '@/lib/org'
import { CURRENT_USER } from '@/config/site'

export type AppRole =
  | 'admin'
  | 'manager'
  | 'sales'
  | 'developer'
  | 'designer'
  | 'marketing'
  | 'accountant'
  | 'client'

export interface AuthUser {
  id: string
  email: string
  fullName: string
  avatarUrl?: string
  role: AppRole
  organizationId: string | null
  memberId: string | null
  clientId: string | null
  permissions: Set<string>
}

interface AuthContextValue {
  loading: boolean
  user: AuthUser | null
  session: unknown
  isConfigured: boolean
  hasPermission: (permission: string) => boolean
  signIn: (email: string, password: string) => Promise<{ error?: string }>
  signOut: () => Promise<void>
  requestPasswordReset: (email: string) => Promise<{ error?: string }>
  updatePassword: (password: string) => Promise<{ error?: string }>
}

const AuthContext = createContext<AuthContextValue | null>(null)

// Preview mode grants everything so the shell stays usable without Supabase.
const PREVIEW_PERMISSIONS = new Set<string>([
  'dashboard.view', 'analytics.view',
  'leads.view', 'leads.create', 'leads.edit', 'leads.delete', 'leads.convert',
  'followups.view', 'followups.manage', 'meetings.view', 'meetings.manage',
  'pipeline.view', 'pipeline.manage', 'pipeline.stages.manage',
  'proposals.view', 'proposals.manage',
  'clients.view', 'clients.create', 'clients.edit', 'clients.delete',
  'feedback.view', 'feedback.manage', 'agreements.view', 'agreements.manage',
  'messages.view', 'messages.manage',
  'projects.view', 'projects.manage', 'projects.delete',
  'tasks.view', 'tasks.manage', 'calendar.view', 'calendar.manage',
  'documents.view', 'documents.manage', 'documents.delete',
  'deliverables.manage', 'approvals.manage',
  'services.view', 'services.manage', 'subscriptions.view', 'subscriptions.manage',
  'seo.view', 'seo.manage', 'social.view', 'social.manage', 'ads.view', 'ads.manage',
  'content.view', 'content.manage', 'performance.view',
  'finance.view', 'invoices.view', 'invoices.manage', 'payments.view', 'payments.manage',
  'expenses.view', 'expenses.create', 'expenses.approve', 'transactions.view',
  'finance.reports.view', 'finance.settings.manage',
  'team.view', 'team.workload.view', 'team.performance.view', 'team.manage', 'team.roles.manage',
  'system.activity.view', 'system.settings.manage', 'system.permissions.manage',
  'system.integrations.manage', 'targets.manage',
])

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(!isSupabaseConfigured ? false : true)
  const [session, setSession] = useState<unknown>(isSupabaseConfigured ? null : { preview: true })
  const [user, setUser] = useState<AuthUser | null>(
    isSupabaseConfigured
      ? null
      : {
          id: 'preview',
          email: CURRENT_USER.email,
          fullName: CURRENT_USER.name,
          role: 'admin',
          organizationId: null,
          memberId: null,
          clientId: null,
          permissions: PREVIEW_PERMISSIONS,
        },
  )

  const loadProfile = useCallback(async (userId: string, email: string) => {
    if (!isSupabaseConfigured) {
      setUser({
        id: 'preview',
        email: CURRENT_USER.email,
        fullName: CURRENT_USER.name,
        role: 'admin',
        organizationId: null,
        memberId: null,
        clientId: null,
        permissions: PREVIEW_PERMISSIONS,
      })
      setCurrentOrgId(null)
      setCurrentMemberId(null)
      return
    }
    const client = requireSupabase()
    // Profile
    const { data: profile } = await client.from('profiles').select('*').eq('id', userId).maybeSingle()
    // Org membership
    const { data: member } = await client
      .from('organization_members')
      .select('id, organization_id, role, status')
      .eq('user_id', userId)
      .eq('status', 'active')
      .maybeSingle()

    let role: AppRole = 'client'
    let organizationId: string | null = null
    let memberId: string | null = null
    let clientId: string | null = null
    let permissions = new Set<string>()

    if (member) {
      role = member.role as AppRole
      organizationId = member.organization_id
      memberId = member.id
      // Permissions for role
      const { data: rolePerms } = await client
        .from('role_permissions')
        .select('permission_key')
        .eq('role', role)
      permissions = new Set((rolePerms ?? []).map((r: { permission_key: string }) => r.permission_key))
      // Member overrides
      const { data: overrides } = await client
        .from('member_permissions')
        .select('permission_key, effect')
        .eq('member_id', memberId)
      for (const o of overrides ?? []) {
        if (o.effect === 'grant') permissions.add(o.permission_key)
        if (o.effect === 'deny') permissions.delete(o.permission_key)
      }
    } else {
      // Client portal user?
      const { data: clientUser } = await client
        .from('client_users')
        .select('id, organization_id, client_id, status')
        .eq('user_id', userId)
        .eq('status', 'active')
        .maybeSingle()
      if (clientUser) {
        role = 'client'
        organizationId = clientUser.organization_id
        clientId = clientUser.client_id
        permissions = new Set(['client.portal'])
      }
    }

    setUser({
      id: userId,
      email: email || profile?.email || '',
      fullName: profile?.full_name || email,
      avatarUrl: profile?.avatar_url ?? undefined,
      role,
      organizationId,
      memberId,
      clientId,
      permissions,
    })
    setCurrentOrgId(organizationId)
    setCurrentMemberId(memberId)
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured) {
      // Preview mode
      setUser({
        id: 'preview',
        email: CURRENT_USER.email,
        fullName: CURRENT_USER.name,
        role: 'admin',
        organizationId: null,
        memberId: null,
        clientId: null,
        permissions: PREVIEW_PERMISSIONS,
      })
      setCurrentOrgId(null)
      setCurrentMemberId(null)
      setSession({ preview: true })
      setLoading(false)
      return
    }
    const client = requireSupabase()
    let active = true
    client.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      if (data.session?.user) {
        loadProfile(data.session.user.id, data.session.user.email ?? '').finally(() => {
          if (active) setLoading(false)
        })
      } else {
        setLoading(false)
      }
    })
    const { data: sub } = client.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
      if (newSession?.user) {
        loadProfile(newSession.user.id, newSession.user.email ?? '')
      } else {
        setUser(null)
      }
    })
    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [loadProfile])

  const hasPermission = useCallback(
    (permission: string) => {
      if (!user) return false
      if (user.role === 'admin') return true
      return user.permissions.has(permission)
    },
    [user],
  )

  const signIn = useCallback(async (email: string, password: string) => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase is not configured. Preview mode does not require sign-in.' }
    }
    const client = requireSupabase()
    const { data, error } = await client.auth.signInWithPassword({ email, password })
    if (error) return { error: error.message }
    if (data.session?.user) {
      setSession(data.session)
      setLoading(true)
      await loadProfile(data.session.user.id, data.session.user.email ?? '')
      setLoading(false)
    }
    return {}
  }, [loadProfile])

  const signOut = useCallback(async () => {
    if (isSupabaseConfigured) {
      const client = requireSupabase()
      await client.auth.signOut()
    }
    setUser(null)
    setSession(null)
  }, [])

  const requestPasswordReset = useCallback(async (email: string) => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase is not configured.' }
    }
    const client = requireSupabase()
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    if (error) return { error: error.message }
    return {}
  }, [])

  const updatePassword = useCallback(async (password: string) => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase is not configured.' }
    }
    const client = requireSupabase()
    const { error } = await client.auth.updateUser({ password })
    if (error) return { error: error.message }
    return {}
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      loading,
      user,
      session,
      isConfigured: isSupabaseConfigured,
      hasPermission,
      signIn,
      signOut,
      requestPasswordReset,
      updatePassword,
    }),
    [loading, user, session, hasPermission, signIn, signOut, requestPasswordReset, updatePassword],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
