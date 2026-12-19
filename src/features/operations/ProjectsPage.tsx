import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, Circle, FolderKanban, Plus } from 'lucide-react'
import { formatDate, isPastDay } from '@/lib/dates'
import { formatCurrency } from '@/lib/format'
import { cn } from '@/lib/utils'
import { projectsApi } from '@/services'
import type { Project } from '@/types/models'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { DetailDrawer } from '@/components/shared/detail-drawer'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { MetricCard } from '@/components/shared/metric-card'
import { PageHeader } from '@/components/shared/page-header'
import { SearchInput } from '@/components/shared/search-input'
import { StatusBadge } from '@/components/shared/status-badge'
import { UserAvatar } from '@/components/shared/user-avatar'

const STATUSES: Project['status'][] = ['planning', 'active', 'on_hold', 'review', 'completed']
const STATUS_LABEL: Record<Project['status'], string> = {
  planning: 'Planning',
  active: 'Active',
  on_hold: 'On hold',
  review: 'In review',
  completed: 'Completed',
}

export function ProjectsPage() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<'all' | Project['status']>('all')
  const [priority, setPriority] = useState<'all' | Project['priority']>('all')
  const [selected, setSelected] = useState<Project | null>(null)

  const { data: projects = [], isPending, isError, refetch } = useQuery({ queryKey: ['projects'], queryFn: projectsApi.list })

  const stats = useMemo(() => {
    const active = projects.filter((project) => project.status === 'active')
    const open = projects.filter((project) => project.status !== 'completed')
    return {
      active: active.length,
      overdue: open.filter((project) => isPastDay(project.dueDate)).length,
      budget: open.reduce((sum, project) => sum + project.budget, 0),
      avgProgress: projects.length === 0 ? 0 : Math.round(projects.reduce((sum, project) => sum + project.progress, 0) / projects.length),
    }
  }, [projects])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return projects
      .filter((project) => {
        if (status !== 'all' && project.status !== status) return false
        if (priority !== 'all' && project.priority !== priority) return false
        if (q && !`${project.name} ${project.client} ${project.manager}`.toLowerCase().includes(q)) return false
        return true
      })
      .sort((a, b) => +new Date(a.dueDate) - +new Date(b.dueDate))
  }, [priority, projects, search, status])

  const hasFilters = Boolean(search) || status !== 'all' || priority !== 'all'
  const clearFilters = () => { setSearch(''); setStatus('all'); setPriority('all') }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        description="Track delivery for every client project: progress, budget, team, and milestones."
        actions={
          <Button variant="outline" disabled title="Creating projects arrives in Phase 8">
            <Plus aria-hidden="true" />
            New project
            <Badge tone="neutral">Phase 8</Badge>
          </Button>
        }
      />

      {isError ? (
        <ErrorState description="Projects could not be loaded." onRetry={() => refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard compact label="Active projects" value={String(stats.active)} icon={FolderKanban} hint="In progress right now" loading={isPending} />
            <MetricCard compact label="Overdue" value={String(stats.overdue)} icon={FolderKanban} hint="Past due and not completed" loading={isPending} />
            <MetricCard compact label="Open budget" value={formatCurrency(stats.budget, { compact: true })} icon={FolderKanban} hint="Across open projects" loading={isPending} />
            <MetricCard compact label="Average progress" value={`${stats.avgProgress}%`} icon={FolderKanban} hint="All projects" loading={isPending} />
          </div>

          <div className="surface flex flex-col gap-2 rounded-2xl p-2.5 sm:flex-row sm:items-center">
            <SearchInput value={search} onChange={setSearch} placeholder="Search projects, clients, managers…" className="w-full sm:max-w-xs" />
            <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:justify-end">
              <Select value={status} onValueChange={(value) => setStatus(value as typeof status)}>
                <SelectTrigger aria-label="Filter by status" className="w-full sm:w-40"><SelectValue placeholder="Status" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  {STATUSES.map((item) => <SelectItem key={item} value={item}>{STATUS_LABEL[item]}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={priority} onValueChange={(value) => setPriority(value as typeof priority)}>
                <SelectTrigger aria-label="Filter by priority" className="w-full sm:w-36"><SelectValue placeholder="Priority" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All priorities</SelectItem>
                  {(['urgent', 'high', 'medium', 'low'] as const).map((item) => (
                    <SelectItem key={item} value={item}>{item[0].toUpperCase() + item.slice(1)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {isPending && (
            <div className="grid gap-4 sm:grid-cols-2">
              {Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-56 rounded-2xl" />)}
            </div>
          )}

          {!isPending && filtered.length === 0 && (
            <div className="surface rounded-2xl">
              <EmptyState
                icon={FolderKanban}
                title={hasFilters ? 'No projects match your filters' : 'No projects yet'}
                description={hasFilters ? 'Try a different search or filter.' : 'Projects appear here when work starts.'}
                action={hasFilters ? <Button variant="outline" size="sm" onClick={clearFilters}>Clear filters</Button> : undefined}
              />
            </div>
          )}

          {!isPending && filtered.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              {filtered.map((project) => {
                const overdue = project.status !== 'completed' && isPastDay(project.dueDate)
                const doneMilestones = project.milestones.filter((milestone) => milestone.done).length
                return (
                  <article key={project.id} className="surface flex min-w-0 flex-col rounded-2xl p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <button type="button" onClick={() => setSelected(project)} className="block max-w-full truncate rounded text-left text-[15px] font-semibold tracking-tight text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                          {project.name}
                        </button>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">{project.client}</p>
                      </div>
                      <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                        <StatusBadge status={project.priority} />
                        <StatusBadge status={project.status} label={STATUS_LABEL[project.status]} />
                      </div>
                    </div>

                    <div className="mt-4">
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Progress</span>
                        <span className="font-medium tabular-nums">{project.progress}%</span>
                      </div>
                      <Progress value={project.progress} className="h-2" />
                    </div>

                    <dl className="mt-4 grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <dt className="text-muted-foreground">Budget</dt>
                        <dd className="mt-0.5 text-sm font-semibold tabular-nums">{formatCurrency(project.budget, { compact: true })}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Due date</dt>
                        <dd className={cn('mt-0.5 text-sm font-semibold', overdue ? 'text-destructive' : 'text-foreground')}>
                          {formatDate(project.dueDate)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Milestones</dt>
                        <dd className="mt-0.5 text-sm font-semibold tabular-nums">{doneMilestones}/{project.milestones.length}</dd>
                      </div>
                    </dl>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/60 pt-3">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="flex -space-x-1.5">{project.team.slice(0, 3).map((name) => <UserAvatar key={name} name={name} size="xs" className="ring-2 ring-card" />)}</span>
                        <span className="truncate text-xs text-muted-foreground">{project.manager}</span>
                      </span>
                      <Button variant="outline" size="sm" onClick={() => setSelected(project)} aria-label={`View ${project.name}`}>View</Button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </>
      )}

      <DetailDrawer
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelected(null)}
        title={selected?.name ?? 'Project'}
        description={selected?.client}
        width={520}
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={selected.status} label={STATUS_LABEL[selected.status]} />
              <StatusBadge status={selected.priority} />
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">{selected.description}</p>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <span className="font-medium">Progress</span>
                <span className="tabular-nums text-muted-foreground">{selected.progress}%</span>
              </div>
              <Progress value={selected.progress} className="h-2" />
            </div>

            <dl className="glass-subtle grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl p-4 text-sm">
              <div><dt className="text-xs text-muted-foreground">Manager</dt><dd className="mt-1 flex items-center gap-2 font-medium"><UserAvatar name={selected.manager} size="xs" />{selected.manager}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Budget</dt><dd className="mt-0.5 font-semibold tabular-nums">{formatCurrency(selected.budget)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Start date</dt><dd className="mt-0.5 font-medium">{formatDate(selected.startDate)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Due date</dt><dd className="mt-0.5 font-medium">{formatDate(selected.dueDate)}</dd></div>
            </dl>

            <section>
              <h3 className="text-sm font-semibold">Team</h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                {selected.team.map((name) => (
                  <li key={name} className="glass-subtle inline-flex items-center gap-2 rounded-full py-1 pl-1 pr-2.5 text-xs font-medium"><UserAvatar name={name} size="xs" />{name}</li>
                ))}
              </ul>
            </section>

            <section>
              <h3 className="text-sm font-semibold">Milestones</h3>
              <ul className="mt-2 space-y-2">
                {selected.milestones.map((milestone) => (
                  <li key={milestone.name} className="flex items-start gap-2.5 rounded-xl border border-border/60 px-3 py-2.5">
                    {milestone.done
                      ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[var(--success)]" aria-hidden="true" />
                      : <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground/50" aria-hidden="true" />}
                    <div className="min-w-0 flex-1">
                      <p className={cn('text-sm font-medium', milestone.done && 'text-muted-foreground line-through')}>{milestone.name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{milestone.done ? 'Done' : `Due ${formatDate(milestone.dueDate)}`}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <p className="rounded-xl border border-dashed border-border px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
              Creating projects, editing milestones, and uploading deliverables arrive in Phase 8.
            </p>
          </div>
        )}
      </DetailDrawer>
    </div>
  )
}
