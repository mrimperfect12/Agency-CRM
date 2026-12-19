import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/lib/auth'
import { isSupabaseConfigured } from '@/lib/supabase'
import { Users } from 'lucide-react'
import { listMembers, updateMemberRole, updateMemberStatus } from '@/services/backend'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DataTable, type Column } from '@/components/shared/data-table'
import { EmptyState } from '@/components/shared/empty-state'
import { PageHeader } from '@/components/shared/page-header'

const ROLES = ['admin', 'manager', 'sales', 'developer', 'designer', 'marketing', 'accountant'] as const

export function AccountsPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const orgId = user?.organizationId ?? null
  const [error, setError] = useState<string | null>(null)

  const { data: members = [], isPending } = useQuery({
    queryKey: ['org-members', orgId],
    queryFn: () => listMembers(orgId!),
    enabled: Boolean(isSupabaseConfigured && orgId),
  })

  const handleRole = async (id: string, role: string) => {
    setError(null)
    try {
      await updateMemberRole(id, role)
      await queryClient.invalidateQueries({ queryKey: ['org-members', orgId] })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update role')
    }
  }

  const handleStatus = async (id: string, status: 'active' | 'inactive') => {
    setError(null)
    try {
      await updateMemberStatus(id, status)
      await queryClient.invalidateQueries({ queryKey: ['org-members', orgId] })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update status')
    }
  }

  const columns: Column<(typeof members)[number]>[] = [
    { id: 'user', header: 'User ID', cell: (m) => <span className="font-mono text-xs">{m.user_id}</span> },
    {
      id: 'role',
      header: 'Role',
      cell: (m) => (
        <Select value={m.role} onValueChange={(v) => handleRole(m.id, v)}>
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ROLES.map((r) => (
              <SelectItem key={r} value={r}>
                {r}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      cell: (m) => (
        <Select value={m.status} onValueChange={(v) => handleStatus(m.id, v as 'active' | 'inactive')}>
          <SelectTrigger className="w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="active">active</SelectItem>
            <SelectItem value="invited">invited</SelectItem>
            <SelectItem value="inactive">inactive</SelectItem>
          </SelectContent>
        </Select>
      ),
    },
  ]

  if (!isSupabaseConfigured) {
    return (
      <div className="space-y-6">
        <PageHeader title="Accounts" description="Employee account management and role assignment." />
        <EmptyState
          icon={Users}
          title="Connect Supabase to manage accounts"
          description="Account management requires a configured Supabase project."
        />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Accounts" description="Employee account management, activation, and role assignment." />
      {error && <p className="text-sm text-destructive">{error}</p>}
      <DataTable
        data={members}
        columns={columns}
        rowKey={(m) => m.id}
        loading={isPending}
        pageSize={20}
        countLabel="accounts"
        ariaLabel="Accounts table"
        emptyState={<EmptyState title="No accounts" description="No organization members found." />}
      />
    </div>
  )
}
