import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useRef,
  type ReactNode,
} from 'react'

import { isSupabaseConfigured, requireSupabase } from '@/lib/supabase'
import { setCurrentOrgId, setCurrentMemberId } from '@/lib/org'
import { CURRENT_USER } from '@/config/site'

export const isPreviewEnabled =
  import.meta.env.DEV === true && import.meta.env.VITE_ENABLE_PREVIEW === 'true'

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
  authError: string | null
  setActiveOrganization: (orgId: string) => void
  retryProfile: () => void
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

function previewUser(): AuthUser {
  return {
    id: 'preview',
    email: CURRENT_USER.email,
    fullName: CURRENT_USER.name,
    role: 'admin',
    organizationId: null,
    memberId: null,
    clientId: null,
    permissions: PREVIEW_PERMISSIONS,
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const previewMode = !isSupabaseConfigured && isPreviewEnabled
  const [loading, setLoading] = useState(isSupabaseConfigured ? true : false)
  const [session, setSession] = useState<unknown>(previewMode ? { preview: true } : null)
  const [user, setUser] = useState<AuthUser | null>(previewMode ? previewUser() : null)
  const [authError, setAuthError] = useState<string | null>(null)
  const userIdRef = useRef<string | null>(null)
  const emailRef = useRef<string>('')

  const loadProfile = useCallback(async (userId: string, email: string) => {
    userIdRef.current = userId
    emailRef.current = email
    if (!isSupabaseConfigured) {
      if (isPreviewEnabled) {
        setUser(previewUser())
        setCurrentOrgId(null)
        setCurrentMemberId(null)
      }
      return
    }
    setLoading(true)
    setAuthError(null)
    const client = requireSupabase()
    try {
      const { data: profile, error: profileError } = await client.from('profiles').select('*').eq('id', userId).maybeSingle()
      if (profileError) throw profileError

      const { data: members, error: membersError } = await client
        .from('organization_members')
        .select('id, organization_id, role, status, created_at')
        .eq('user_id', userId)
        .eq('status', 'active')
        .order('created_at', { ascending: true })
      if (membersError) throw membersError

      let role: AppRole = 'client'
      let organizationId: string | null = null
      let memberId: string | null = null
      let clientId: string | null = null
      let permissions = new Set<string>()

      const memberList = members ?? []
      let member = memberList[0] ?? null
      if (memberList.length > 1) {
        const remembered = window.localStorage.getItem('aos-active-org')
        const found = remembered ? memberList.find((m: { organization_id: string }) => m.organization_id === remembered) : null
        if (found) member = found
      }

      if (member) {
        role = member.role as AppRole
        organizationId = member.organization_id
        memberId = member.id
        const { data: rolePerms, error: rpError } = await client
          .from('role_permissions')
          .select('permission_key')
          .eq('role', role)
        if (rpError) throw rpError
        permissions = new Set((rolePerms ?? []).map((r: { permission_key: string }) => r.permission_key))
        const { data: overrides, error: ovError } = await client
          .from('member_permissions')
          .select('permission_key, effect')
          .eq('member_id', memberId)
        if (ovError) throw ovError
        for (const o of overrides ?? []) {
          if (o.effect === 'grant') permissions.add(o.permission_key)
          if (o.effect === 'deny') permissions.delete(o.permission_key)
        }
      } else {
        const { data: clientUser, error: clientError } = await client
          .from('client_users')
          .select('id, organization_id, client_id, status')
          .eq('user_id', userId)
          .eq('status', 'active')
          .limit(1)
          .maybeSingle()
        if (clientError) throw clientError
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
      if (organizationId) window.localStorage.setItem('aos-active-org', organizationId)
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : 'Failed to load profile.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured) {
      if (isPreviewEnabled) {
        setUser(previewUser())
        setCurrentOrgId(null)
        setCurrentMemberId(null)
        setSession({ preview: true })
      }
      setLoading(false)
      return
    }
    const client = requireSupabase()
    let active = true
    let lastUserId: string | null = null
    client.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      const uid = data.session?.user?.id ?? null
      lastUserId = uid
      userIdRef.current = uid
      if (uid) {
        loadProfile(uid, data.session?.user?.email ?? '')
      } else {
        setLoading(false)
      }
    })
    const { data: sub } = client.auth.onAuthStateChange((_event, newSession) => {
      if (!active) return
      const newUserId = newSession?.user?.id ?? null
      setSession(newSession)
      if (newUserId === lastUserId) {
        return
      }
      lastUserId = newUserId
      userIdRef.current = newUserId
      if (newUserId) {
        setTimeout(() => {
          if (active) loadProfile(newUserId, newSession?.user?.email ?? '')
        }, 0)
      } else {
        setUser(null)
        setAuthError(null)
        setLoading(false)
      }
    })
    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [loadProfile])

  const setActiveOrganization = useCallback((orgId: string) => {
    if (!isSupabaseConfigured) return
    window.localStorage.setItem('aos-active-org', orgId)
    const uid = userIdRef.current
    if (uid) loadProfile(uid, emailRef.current)
  }, [loadProfile])

  const retryProfile = useCallback(() => {
    const uid = userIdRef.current
    if (uid) loadProfile(uid, emailRef.current)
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
      authError,
      setActiveOrganization,
      retryProfile,
      hasPermission,
      signIn,
      signOut,
      requestPasswordReset,
      updatePassword,
    }),
    [loading, user, session, authError, setActiveOrganization, retryProfile, hasPermission, signIn, signOut, requestPasswordReset, updatePassword],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
