import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Building2, Users } from 'lucide-react'
import { teamApi } from '@/services'
import type { Employee } from '@/types/models'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { MetricCard } from '@/components/shared/metric-card'
import { PageHeader } from '@/components/shared/page-header'
import { StatusBadge } from '@/components/shared/status-badge'
import { UserAvatar } from '@/components/shared/user-avatar'

interface DepartmentSummary {
  name: string
  headcount: number
  avgUtilization: number
  openTasks: number
  billableHours: number
  capacityHours: number
  members: Employee[]
}

function health(utilization: number): { label: string; status: string; tone: 'success' | 'warning' | 'danger' | 'info' } {
  if (utilization > 100) return { label: 'Over capacity', status: 'at risk', tone: 'danger' }
  if (utilization >= 90) return { label: 'At capacity', status: 'at risk', tone: 'warning' }
  if (utilization >= 65) return { label: 'Healthy', status: 'good', tone: 'success' }
  return { label: 'Has spare capacity', status: 'good', tone: 'info' }
}

export function DepartmentsPage() {
  const { data: employees = [], isPending, isError, refetch } = useQuery({ queryKey: ['employees'], queryFn: teamApi.employees })

  const departments = useMemo<DepartmentSummary[]>(() => {
    const map = new Map<string, Employee[]>()
    for (const employee of employees) {
      const list = map.get(employee.department) ?? []
      list.push(employee)
      map.set(employee.department, list)
    }
    return Array.from(map.entries())
      .map(([name, members]) => ({
        name,
        headcount: members.length,
        avgUtilization: Math.round(members.reduce((sum, member) => sum + member.utilization, 0) / members.length),
        openTasks: members.reduce((sum, member) => sum + member.openTasks, 0),
        billableHours: members.reduce((sum, member) => sum + member.billableHours, 0),
        capacityHours: members.reduce((sum, member) => sum + member.capacityHours, 0),
        members,
      }))
      .sort((a, b) => b.headcount - a.headcount || a.name.localeCompare(b.name))
  }, [employees])

  const stats = useMemo(() => {
    const totalBillable = departments.reduce((sum, dept) => sum + dept.billableHours, 0)
    const totalCapacity = departments.reduce((sum, dept) => sum + dept.capacityHours, 0)
    return {
      count: departments.length,
      largest: departments[0]?.name ?? '—',
      avgUtilization: totalCapacity === 0 ? 0 : Math.round((totalBillable / totalCapacity) * 100),
      people: employees.length,
    }
  }, [departments, employees.length])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Departments"
        description="Teams grouped by department, with headcount, capacity, and workload health."
      />

      {isError ? (
        <ErrorState description="Departments could not be loaded." onRetry={() => refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard compact label="Departments" value={String(stats.count)} icon={Building2} hint="Across the agency" loading={isPending} />
            <MetricCard compact label="Largest department" value={stats.largest} icon={Users} hint="By headcount" loading={isPending} />
            <MetricCard compact label="Agency utilization" value={`${stats.avgUtilization}%`} icon={Building2} hint="Billable ÷ capacity hours" loading={isPending} />
            <MetricCard compact label="Team members" value={String(stats.people)} icon={Users} hint="All departments" loading={isPending} />
          </div>

          {isPending && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-72 rounded-2xl" />)}
            </div>
          )}

          {!isPending && departments.length === 0 && (
            <div className="surface rounded-2xl">
              <EmptyState icon={Building2} title="No departments yet" description="Departments appear when team members are added." />
            </div>
          )}

          {!isPending && departments.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {departments.map((dept) => {
                const status = health(dept.avgUtilization)
                return (
                  <article key={dept.name} className="surface flex min-w-0 flex-col rounded-2xl p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="text-[15px] font-semibold tracking-tight text-foreground">{dept.name}</h2>
                        <p className="mt-0.5 text-xs text-muted-foreground">{dept.headcount} {dept.headcount === 1 ? 'person' : 'people'} · {dept.openTasks} open tasks</p>
                      </div>
                      <StatusBadge status={status.status} label={status.label} tone={status.tone} />
                    </div>

                    <div className="mt-4">
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Average utilization</span>
                        <span className="font-medium tabular-nums">{dept.avgUtilization}%</span>
                      </div>
                      <Progress value={Math.min(100, dept.avgUtilization)} className="h-2" />
                      <p className="mt-1.5 text-[11px] text-muted-foreground">{dept.billableHours} billable of {dept.capacityHours} capacity hours</p>
                    </div>

                    <div className="mt-4 flex flex-1 items-end justify-between gap-2 border-t border-border/60 pt-3">
                      <div className="flex -space-x-2">
                        {dept.members.slice(0, 5).map((member) => (
                          <UserAvatar key={member.id} name={member.name} size="sm" className="ring-2 ring-card" />
                        ))}
                        {dept.members.length > 5 && (
                          <span className="grid size-8 place-items-center rounded-full bg-muted text-[11px] font-medium text-muted-foreground ring-2 ring-card">
                            +{dept.members.length - 5}
                          </span>
                        )}
                      </div>
                      <ul className="flex flex-wrap justify-end gap-1">
                        {Array.from(new Set(dept.members.map((member) => member.jobTitle))).slice(0, 2).map((title) => (
                          <li key={title} className="rounded-full bg-muted/70 px-2 py-0.5 text-[10px] text-muted-foreground">{title}</li>
                        ))}
                      </ul>
                    </div>
                  </article>
                )
              })}
            </div>
          )}

          <p className="rounded-xl border border-dashed border-border px-4 py-3 text-xs leading-relaxed text-muted-foreground">
            Creating and renaming departments arrives in Phase 3 with team management.
          </p>
        </>
      )}
    </div>
  )
}
