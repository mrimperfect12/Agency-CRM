import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ListChecks, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { formatDate, isPastDay } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { useNewParam } from '@/hooks/use-new-param'
import { projectsApi, tasksApi, teamApi } from '@/services'
import type { Task } from '@/types/models'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DataTable, type Column } from '@/components/shared/data-table'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { MetricCard } from '@/components/shared/metric-card'
import { PageHeader } from '@/components/shared/page-header'
import { SearchInput } from '@/components/shared/search-input'
import { StatusBadge } from '@/components/shared/status-badge'
import { UserAvatar } from '@/components/shared/user-avatar'
import { TaskDialog } from './TaskDialog'

const STATUS_LABEL: Record<Task['status'], string> = {
  todo: 'To do',
  in_progress: 'In progress',
  in_review: 'In review',
  done: 'Done',
}

const PRIORITY_LABEL: Record<Task['priority'], string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
}

export function TasksPage() {
  const queryClient = useQueryClient()
  const [dialogOpen, setDialogOpen] = useNewParam()
  const [search, setSearch] = useState('')
  const [projectFilter, setProjectFilter] = useState('all')
  const [assigneeFilter, setAssigneeFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | Task['status']>('all')

  const { data: tasks = [], isPending, isError, refetch } = useQuery({ queryKey: ['tasks'], queryFn: tasksApi.list })
  const { data: projects = [] } = useQuery({ queryKey: ['projects'], queryFn: projectsApi.list })
  const { data: employees = [] } = useQuery({ queryKey: ['employees'], queryFn: teamApi.employees })

  const projectNames = useMemo(() => projects.map((project) => project.name), [projects])
  const assignees = useMemo(() => employees.map((employee) => employee.name), [employees])

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: Task['status'] }) => tasksApi.updateStatus(id, status),
    onSuccess: (task) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['calendar'] })
      queryClient.invalidateQueries({ queryKey: ['employees'] })
      if (task) toast.success(`“${task.title}” moved to ${STATUS_LABEL[task.status]}.`)
    },
    onError: () => toast.error('Could not update the task.'),
  })

  const stats = useMemo(() => {
    const open = tasks.filter((task) => task.status !== 'done')
    return {
      open: open.length,
      inProgress: tasks.filter((task) => task.status === 'in_progress').length,
      overdue: open.filter((task) => isPastDay(task.dueDate)).length,
      done: tasks.filter((task) => task.status === 'done').length,
    }
  }, [tasks])

  const projectOptions = useMemo(() => Array.from(new Set(tasks.map((task) => task.project))).sort(), [tasks])
  const assigneeOptions = useMemo(() => Array.from(new Set(tasks.map((task) => task.assignee))).sort(), [tasks])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return tasks.filter((task) => {
      if (projectFilter !== 'all' && task.project !== projectFilter) return false
      if (assigneeFilter !== 'all' && task.assignee !== assigneeFilter) return false
      if (statusFilter !== 'all' && task.status !== statusFilter) return false
      if (q && !`${task.title} ${task.project} ${task.client} ${task.assignee}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [assigneeFilter, projectFilter, search, statusFilter, tasks])

  const hasFilters = Boolean(search) || projectFilter !== 'all' || assigneeFilter !== 'all' || statusFilter !== 'all'
  const clearFilters = () => {
    setSearch('')
    setProjectFilter('all')
    setAssigneeFilter('all')
    setStatusFilter('all')
  }

  const columns: Column<Task>[] = [
    {
      id: 'task',
      header: 'Task',
      sortValue: (task) => task.title.toLowerCase(),
      cell: (task) => (
        <div className="min-w-0">
          <p className="font-medium text-foreground">{task.title}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{task.project} · {task.client}</p>
        </div>
      ),
    },
    {
      id: 'assignee',
      header: 'Assignee',
      sortValue: (task) => task.assignee,
      cell: (task) => (
        <span className="flex items-center gap-2 whitespace-nowrap text-sm">
          <UserAvatar name={task.assignee} size="xs" />
          {task.assignee}
        </span>
      ),
    },
    {
      id: 'priority',
      header: 'Priority',
      sortValue: (task) => ['low', 'medium', 'high', 'urgent'].indexOf(task.priority),
      cell: (task) => <StatusBadge status={task.priority} label={PRIORITY_LABEL[task.priority]} />,
    },
    {
      id: 'status',
      header: 'Status',
      sortValue: (task) => ['todo', 'in_progress', 'in_review', 'done'].indexOf(task.status),
      cell: (task) => (
        <Select value={task.status} onValueChange={(value) => updateStatus.mutate({ id: task.id, status: value as Task['status'] })}>
          <SelectTrigger aria-label={`Status for ${task.title}`} className="h-8 w-[132px] text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(STATUS_LABEL) as Task['status'][]).map((status) => (
              <SelectItem key={status} value={status}>{STATUS_LABEL[status]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      ),
    },
    {
      id: 'due',
      header: 'Due date',
      sortValue: (task) => new Date(task.dueDate).getTime(),
      cell: (task) => {
        const overdue = task.status !== 'done' && isPastDay(task.dueDate)
        return <span className={cn('whitespace-nowrap text-sm', overdue ? 'font-medium text-destructive' : 'text-muted-foreground')}>{formatDate(task.dueDate)}</span>
      },
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks"
        description="Every task across projects, with owner, priority, status, and due date."
        actions={
          <Button onClick={() => setDialogOpen(true)}>
            <Plus aria-hidden="true" />
            New task
          </Button>
        }
      />

      {isError ? (
        <ErrorState description="Tasks could not be loaded." onRetry={() => refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard compact label="Open tasks" value={String(stats.open)} icon={ListChecks} hint="Not done yet" loading={isPending} />
            <MetricCard compact label="In progress" value={String(stats.inProgress)} icon={ListChecks} hint="Being worked on now" loading={isPending} />
            <MetricCard compact label="Overdue" value={String(stats.overdue)} icon={ListChecks} hint="Past due and open" loading={isPending} />
            <MetricCard compact label="Completed" value={String(stats.done)} icon={ListChecks} hint="Marked as done" loading={isPending} />
          </div>

          <div className="surface grid gap-2 rounded-2xl p-2.5 sm:grid-cols-2 xl:grid-cols-4">
            <SearchInput value={search} onChange={setSearch} placeholder="Search tasks, projects…" className="w-full" />
            <Select value={projectFilter} onValueChange={setProjectFilter}>
              <SelectTrigger aria-label="Filter by project" className="w-full"><SelectValue placeholder="Project" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All projects</SelectItem>
                {projectOptions.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={assigneeFilter} onValueChange={setAssigneeFilter}>
              <SelectTrigger aria-label="Filter by assignee" className="w-full"><SelectValue placeholder="Assignee" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All assignees</SelectItem>
                {assigneeOptions.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as typeof statusFilter)}>
              <SelectTrigger aria-label="Filter by status" className="w-full"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {(Object.keys(STATUS_LABEL) as Task['status'][]).map((status) => (
                  <SelectItem key={status} value={status}>{STATUS_LABEL[status]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <DataTable
            data={filtered}
            columns={columns}
            rowKey={(task) => task.id}
            loading={isPending}
            pageSize={8}
            countLabel="tasks"
            ariaLabel="Tasks table"
            emptyState={
              <EmptyState
                icon={ListChecks}
                title={hasFilters ? 'No tasks match your filters' : 'No tasks yet'}
                description={hasFilters ? 'Try a different search or filter.' : 'Create a task to get started.'}
                action={hasFilters ? <Button variant="outline" size="sm" onClick={clearFilters}>Clear filters</Button> : <Button size="sm" onClick={() => setDialogOpen(true)}><Plus aria-hidden="true" />New task</Button>}
              />
            }
          />
        </>
      )}

      <TaskDialog open={dialogOpen} onOpenChange={setDialogOpen} projects={projectNames} assignees={assignees} />
    </div>
  )
}
