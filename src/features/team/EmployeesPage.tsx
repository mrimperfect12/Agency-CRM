import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Plus, Users } from 'lucide-react'
import { formatDate } from '@/lib/dates'
import { teamApi } from '@/services'
import type { Employee } from '@/types/models'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DataTable, type Column } from '@/components/shared/data-table'
import { DetailDrawer } from '@/components/shared/detail-drawer'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { MetricCard } from '@/components/shared/metric-card'
import { PageHeader } from '@/components/shared/page-header'
import { SearchInput } from '@/components/shared/search-input'
import { StatusBadge } from '@/components/shared/status-badge'
import { UserAvatar } from '@/components/shared/user-avatar'

const STATUS_LABEL: Record<Employee['status'], string> = {
  active: 'Active',
  invited: 'Invited',
  away: 'Away',
}

export function EmployeesPage() {
  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState('all')
  const [status, setStatus] = useState<'all' | Employee['status']>('all')
  const [selected, setSelected] = useState<Employee | null>(null)

  const { data: employees = [], isPending, isError, refetch } = useQuery({ queryKey: ['employees'], queryFn: teamApi.employees })

  const departments = useMemo(() => Array.from(new Set(employees.map((employee) => employee.department))).sort(), [employees])

  const stats = useMemo(() => {
    const active = employees.filter((employee) => employee.status === 'active')
    return {
      total: employees.length,
      active: active.length,
      avgUtilization: employees.length === 0 ? 0 : Math.round(employees.reduce((sum, employee) => sum + employee.utilization, 0) / employees.length),
      openTasks: employees.reduce((sum, employee) => sum + employee.openTasks, 0),
    }
  }, [employees])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return employees.filter((employee) => {
      if (department !== 'all' && employee.department !== department) return false
      if (status !== 'all' && employee.status !== status) return false
      if (q && !`${employee.name} ${employee.email} ${employee.jobTitle} ${employee.role} ${employee.department}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [department, employees, search, status])

  const hasFilters = Boolean(search) || department !== 'all' || status !== 'all'
  const clearFilters = () => { setSearch(''); setDepartment('all'); setStatus('all') }

  const columns: Column<Employee>[] = [
    {
      id: 'employee',
      header: 'Employee',
      sortValue: (employee) => employee.name.toLowerCase(),
      cell: (employee) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <UserAvatar name={employee.name} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-medium text-foreground">{employee.name}</p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{employee.email}</p>
          </div>
        </div>
      ),
    },
    {
      id: 'title',
      header: 'Job title',
      sortValue: (employee) => employee.jobTitle,
      cell: (employee) => (
        <div className="min-w-0">
          <p className="truncate text-sm text-foreground">{employee.jobTitle}</p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{employee.role}</p>
        </div>
      ),
    },
    {
      id: 'department',
      header: 'Department',
      sortValue: (employee) => employee.department,
      cell: (employee) => <span className="whitespace-nowrap text-sm text-muted-foreground">{employee.department}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      sortValue: (employee) => employee.status,
      cell: (employee) => <StatusBadge status={employee.status} label={STATUS_LABEL[employee.status]} />,
    },
    {
      id: 'utilization',
      header: 'Utilization',
      sortValue: (employee) => employee.utilization,
      cell: (employee) => (
        <div className="flex min-w-[120px] items-center gap-2">
          <Progress value={Math.min(100, employee.utilization)} className="h-1.5" />
          <span className="w-9 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{employee.utilization}%</span>
        </div>
      ),
    },
    {
      id: 'tasks',
      header: 'Open tasks',
      align: 'right',
      sortValue: (employee) => employee.openTasks,
      cell: (employee) => <span className="text-sm tabular-nums">{employee.openTasks}</span>,
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employees"
        description="The people in the agency, their roles, departments, and current utilization."
        actions={
          <Button variant="outline" disabled title="Inviting team members arrives in Phase 3">
            <Plus aria-hidden="true" />
            Invite employee
            <Badge tone="neutral">Phase 3</Badge>
          </Button>
        }
      />

      {isError ? (
        <ErrorState description="Employees could not be loaded." onRetry={() => refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard compact label="Team members" value={String(stats.total)} icon={Users} hint={`${departments.length} departments`} loading={isPending} />
            <MetricCard compact label="Active" value={String(stats.active)} icon={Users} hint="Available for work" loading={isPending} />
            <MetricCard compact label="Average utilization" value={`${stats.avgUtilization}%`} icon={Users} hint="Billable ÷ capacity" loading={isPending} />
            <MetricCard compact label="Open tasks" value={String(stats.openTasks)} icon={Users} hint="Assigned and not done" loading={isPending} />
          </div>

          <div className="surface grid gap-2 rounded-2xl p-2.5 sm:grid-cols-2 xl:grid-cols-4">
            <SearchInput value={search} onChange={setSearch} placeholder="Search people, roles…" className="w-full" />
            <Select value={department} onValueChange={setDepartment}>
              <SelectTrigger aria-label="Filter by department" className="w-full"><SelectValue placeholder="Department" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All departments</SelectItem>
                {departments.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={status} onValueChange={(value) => setStatus(value as typeof status)}>
              <SelectTrigger aria-label="Filter by status" className="w-full"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {(Object.keys(STATUS_LABEL) as Employee['status'][]).map((item) => (
                  <SelectItem key={item} value={item}>{STATUS_LABEL[item]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {hasFilters ? (
              <Button variant="ghost" size="sm" className="w-full" onClick={clearFilters}>Clear filters</Button>
            ) : <span className="hidden xl:block" aria-hidden="true" />}
          </div>

          <DataTable
            data={filtered}
            columns={columns}
            rowKey={(employee) => employee.id}
            loading={isPending}
            pageSize={8}
            countLabel="employees"
            ariaLabel="Employees table"
            onRowClick={setSelected}
            emptyState={
              <EmptyState
                icon={Users}
                title="No employees match your filters"
                description="Try a different search or filter."
                action={<Button variant="outline" size="sm" onClick={clearFilters}>Clear filters</Button>}
              />
            }
          />
        </>
      )}

      <DetailDrawer
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelected(null)}
        title={selected?.name ?? 'Employee'}
        description={selected ? `${selected.jobTitle} · ${selected.department}` : undefined}
        footer={
          <p className="text-xs leading-relaxed text-muted-foreground">
            Editing profiles and permissions arrives in Phase 3 with authentication and role-based access.
          </p>
        }
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <UserAvatar name={selected.name} size="lg" />
              <div className="min-w-0">
                <p className="truncate font-semibold text-foreground">{selected.name}</p>
                <p className="truncate text-xs text-muted-foreground">{selected.email}</p>
              </div>
              <div className="ml-auto flex shrink-0 flex-wrap justify-end gap-1.5">
                <StatusBadge status={selected.status} label={STATUS_LABEL[selected.status]} />
                <Badge tone="neutral">{selected.role}</Badge>
              </div>
            </div>

            <dl className="glass-subtle grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl p-4 text-sm">
              <div><dt className="text-xs text-muted-foreground">Department</dt><dd className="mt-0.5 font-medium">{selected.department}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Joined</dt><dd className="mt-0.5 font-medium">{formatDate(selected.joinedAt)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Billable hours</dt><dd className="mt-0.5 font-medium tabular-nums">{selected.billableHours} / {selected.capacityHours} h</dd></div>
              <div><dt className="text-xs text-muted-foreground">Open tasks</dt><dd className="mt-0.5 font-medium tabular-nums">{selected.openTasks}</dd></div>
            </dl>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <span className="font-medium">Utilization</span>
                <span className="tabular-nums text-muted-foreground">{selected.utilization}%</span>
              </div>
              <Progress value={Math.min(100, selected.utilization)} className="h-2" />
            </div>

            <section>
              <h3 className="text-sm font-semibold">Skills</h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {selected.skills.map((skill) => <Badge key={skill} tone="primary">{skill}</Badge>)}
              </div>
            </section>
          </div>
        )}
      </DetailDrawer>
    </div>
  )
}
