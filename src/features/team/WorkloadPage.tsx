import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Gauge, Users } from 'lucide-react'
import { teamApi } from '@/services'
import type { Employee } from '@/types/models'
import { Progress } from '@/components/ui/progress'
import { ChartCard } from '@/components/shared/chart-card'
import { ChartTooltip } from '@/components/shared/chart-tooltip'
import { DataTable, type Column } from '@/components/shared/data-table'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { MetricCard } from '@/components/shared/metric-card'
import { PageHeader } from '@/components/shared/page-header'
import { StatusBadge } from '@/components/shared/status-badge'
import { UserAvatar } from '@/components/shared/user-avatar'

type WorkloadKey = 'overloaded' | 'high' | 'balanced' | 'available'

const WORKLOAD: Record<WorkloadKey, { label: string; tone: 'danger' | 'warning' | 'success' | 'info'; fill: string }> = {
  overloaded: { label: 'Overloaded', tone: 'danger', fill: 'var(--destructive)' },
  high: { label: 'High load', tone: 'warning', fill: 'var(--warning)' },
  balanced: { label: 'Balanced', tone: 'success', fill: 'var(--success)' },
  available: { label: 'Available', tone: 'info', fill: 'var(--info)' },
}

function workloadKey(utilization: number): WorkloadKey {
  if (utilization > 100) return 'overloaded'
  if (utilization >= 85) return 'high'
  if (utilization >= 60) return 'balanced'
  return 'available'
}

export function WorkloadPage() {
  const { data: employees = [], isPending, isError, refetch } = useQuery({ queryKey: ['employees'], queryFn: teamApi.employees })

  const stats = useMemo(() => {
    const avg = employees.length === 0 ? 0 : Math.round(employees.reduce((sum, employee) => sum + employee.utilization, 0) / employees.length)
    const counts: Record<WorkloadKey, number> = { overloaded: 0, high: 0, balanced: 0, available: 0 }
    for (const employee of employees) counts[workloadKey(employee.utilization)] += 1
    return { avg, counts }
  }, [employees])

  const chartData = useMemo(
    () =>
      [...employees]
        .sort((a, b) => b.utilization - a.utilization)
        .map((employee) => ({ name: employee.name, utilization: employee.utilization, key: workloadKey(employee.utilization) })),
    [employees],
  )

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
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{employee.jobTitle}</p>
          </div>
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
      id: 'tasks',
      header: 'Open tasks',
      align: 'right',
      sortValue: (employee) => employee.openTasks,
      cell: (employee) => <span className="text-sm tabular-nums">{employee.openTasks}</span>,
    },
    {
      id: 'hours',
      header: 'Billable / capacity',
      align: 'right',
      sortValue: (employee) => employee.utilization,
      cell: (employee) => <span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">{employee.billableHours} / {employee.capacityHours} h</span>,
    },
    {
      id: 'utilization',
      header: 'Utilization',
      sortValue: (employee) => employee.utilization,
      cell: (employee) => (
        <div className="flex min-w-[130px] items-center gap-2">
          <Progress value={Math.min(100, employee.utilization)} className="h-1.5" />
          <span className="w-10 shrink-0 text-right text-xs font-medium tabular-nums">{employee.utilization}%</span>
        </div>
      ),
    },
    {
      id: 'workload',
      header: 'Workload',
      sortValue: (employee) => employee.utilization,
      cell: (employee) => {
        const key = workloadKey(employee.utilization)
        return <StatusBadge status={key} label={WORKLOAD[key].label} tone={WORKLOAD[key].tone} />
      },
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workload"
        description="See who is overloaded and who has capacity. Utilization is billable hours divided by capacity."
      />

      {isError ? (
        <ErrorState description="Workload data could not be loaded." onRetry={() => refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard compact label="Average utilization" value={`${stats.avg}%`} icon={Gauge} hint="Across the team" loading={isPending} />
            <MetricCard compact label="Overloaded or high load" value={String(stats.counts.overloaded + stats.counts.high)} icon={Users} hint="85% utilization or more" loading={isPending} />
            <MetricCard compact label="Balanced" value={String(stats.counts.balanced)} icon={Users} hint="60% to 85% utilization" loading={isPending} />
            <MetricCard compact label="Available" value={String(stats.counts.available)} icon={Users} hint="Under 60% utilization" loading={isPending} />
          </div>

          <ChartCard title="Utilization by team member" description="Sorted from highest to lowest. Dashed line marks 100% capacity.">
            {isPending && <div className="h-[320px] animate-pulse rounded-xl bg-muted/60" />}
            {!isPending && chartData.length === 0 && <EmptyState icon={Gauge} title="No team members" description="Workload data appears here." className="py-10" />}
            {!isPending && chartData.length > 0 && (
              <ResponsiveContainer width="100%" height={Math.max(260, chartData.length * 36)}>
                <BarChart data={chartData} layout="vertical" margin={{ top: 0, right: 24, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                  <XAxis type="number" domain={[0, 120]} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickFormatter={(value) => `${value}%`} />
                  <YAxis type="category" dataKey="name" width={132} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} />
                  <Tooltip
                    content={<ChartTooltip formatter={(value) => `${value}%`} />}
                    cursor={{ fill: 'color-mix(in srgb, var(--primary) 8%, transparent)' }}
                  />
                  <Bar animationDuration={650} dataKey="utilization" name="Utilization" radius={[0, 6, 6, 0]} barSize={16} isAnimationActive={false}>
                    {chartData.map((entry) => (
                      <Cell key={entry.name} fill={WORKLOAD[entry.key].fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>

          <DataTable
            data={employees}
            columns={columns}
            rowKey={(employee) => employee.id}
            loading={isPending}
            pageSize={8}
            countLabel="team members"
            ariaLabel="Workload table"
            emptyState={<EmptyState icon={Gauge} title="No team members" description="Workload data appears here." />}
          />

          <p className="rounded-xl border border-dashed border-border px-4 py-3 text-xs leading-relaxed text-muted-foreground">
            Reassigning tasks to balance workload is done on the Tasks page. Capacity planning tools arrive in Phase 8.
          </p>
        </>
      )}
    </div>
  )
}
