import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CalendarDays, Kanban, MoreHorizontal, Scale, Target, TrendingUp } from 'lucide-react'
import { formatDate, formatShortDate } from '@/lib/dates'
import { formatCurrency, formatPercent } from '@/lib/format'
import { pipelineApi } from '@/services'
import type { Deal } from '@/types/models'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { DetailDrawer } from '@/components/shared/detail-drawer'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { KanbanBoard, type KanbanCardActions } from '@/components/shared/kanban-board'
import { MetricCard } from '@/components/shared/metric-card'
import { PageHeader } from '@/components/shared/page-header'
import { StatusBadge } from '@/components/shared/status-badge'
import { UserAvatar } from '@/components/shared/user-avatar'

export function PipelinePage() {
  const queryClient = useQueryClient()
  const [selected, setSelected] = useState<Deal | null>(null)

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['pipeline'],
    queryFn: async () => {
      const [stages, deals] = await Promise.all([pipelineApi.stages(), pipelineApi.deals()])
      return { stages, deals }
    },
  })

  const stages = useMemo(() => data?.stages ?? [], [data])
  const deals = useMemo(() => data?.deals ?? [], [data])
  const stageById = useMemo(() => new Map(stages.map((stage) => [stage.id, stage])), [stages])

  const move = useMutation({
    mutationFn: ({ dealId, stageId }: { dealId: string; stageId: string }) =>
      pipelineApi.moveDeal(dealId, stageId),
    onSuccess: (deal) => {
      queryClient.invalidateQueries({ queryKey: ['pipeline'] })
      queryClient.invalidateQueries({ queryKey: ['sales-dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      if (deal) {
        setSelected((current) => (current && current.id === deal.id ? deal : current))
        const stage = stageById.get(deal.stageId)
        toast.success(`Moved “${deal.title}” to ${stage?.name ?? 'the new stage'}.`)
      }
    },
    onError: () => toast.error('Could not move the deal. Try again.'),
  })

  const handleMove = (dealId: string, stageId: string) => {
    const deal = deals.find((entry) => entry.id === dealId)
    if (!deal || deal.stageId === stageId) return
    move.mutate({ dealId, stageId })
  }

  const stats = useMemo(() => {
    const open = deals.filter((deal) => !stageById.get(deal.stageId)?.isTerminal)
    const value = open.reduce((sum, deal) => sum + deal.value, 0)
    const weighted = open.reduce(
      (sum, deal) => sum + (deal.value * (stageById.get(deal.stageId)?.probability ?? 0)) / 100,
      0,
    )
    return {
      value,
      weighted,
      count: open.length,
      avg: open.length === 0 ? 0 : value / open.length,
    }
  }, [deals, stageById])

  const columns = useMemo(
    () =>
      stages.map((stage) => {
        const items = deals.filter((deal) => deal.stageId === stage.id)
        return {
          id: stage.id,
          title: stage.name,
          tone: stage.tone,
          items,
          meta: (
            <span className="font-medium tabular-nums">
              {formatCurrency(items.reduce((sum, deal) => sum + deal.value, 0), { compact: true })}
            </span>
          ),
        }
      }),
    [deals, stages],
  )

  const renderCard = (deal: Deal, actions: KanbanCardActions) => {
    const stage = stageById.get(deal.stageId)
    return (
      <article className="glass-subtle rounded-xl p-3">
        <div className="flex items-start justify-between gap-1.5">
          <button
            type="button"
            onClick={() => setSelected(deal)}
            className="min-w-0 text-left text-sm font-medium leading-snug text-foreground hover:underline focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {deal.title}
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className="-mr-1 -mt-1 size-7 shrink-0"
                aria-label={`Move ${deal.title} to another stage`}
              >
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Move to</DropdownMenuLabel>
              {actions.columns
                .filter((column) => column.id !== deal.stageId)
                .map((column) => (
                  <DropdownMenuItem key={column.id} onSelect={() => actions.moveTo(column.id)}>
                    {column.title}
                  </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{deal.client}</p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-sm font-semibold tabular-nums">{formatCurrency(deal.value)}</span>
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <UserAvatar name={deal.owner} size="xs" />
            {deal.owner.split(' ')[0]}
          </span>
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="size-3" aria-hidden="true" />
            {formatShortDate(deal.expectedCloseAt)}
          </span>
          <span>{stage?.probability ?? 0}%</span>
        </div>
      </article>
    )
  }

  const selectedStage = selected ? stageById.get(selected.stageId) : undefined

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pipeline"
        description="See every open deal by stage. Drag a card, or use its menu to move it to a new stage."
      />

      {isError && (
        <ErrorState description="The pipeline could not be loaded." onRetry={() => refetch()} />
      )}

      {!isError && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard compact label="Open pipeline" value={formatCurrency(stats.value)} icon={Kanban} hint={`${stats.count} open deals`} loading={isPending} />
            <MetricCard compact label="Weighted value" value={formatCurrency(stats.weighted)} icon={Target} hint="Value × stage probability" loading={isPending} />
            <MetricCard compact label="Average deal size" value={formatCurrency(stats.avg)} icon={Scale} hint="Across open deals" loading={isPending} />
            <MetricCard compact label="Win rate" value={formatPercent(66.7)} icon={TrendingUp} hint="Won ÷ closed deals (preview)" loading={isPending} />
          </div>

          {isPending && (
            <div className="flex gap-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-96 w-[292px] shrink-0 rounded-2xl" />
              ))}
            </div>
          )}

          {!isPending && deals.length === 0 && (
            <div className="surface rounded-2xl">
              <EmptyState
                icon={Kanban}
                title="No deals yet"
                description="Deals appear here once they are added to the pipeline."
              />
            </div>
          )}

          {!isPending && deals.length > 0 && (
            <KanbanBoard
              columns={columns}
              rowKey={(deal) => deal.id}
              renderCard={renderCard}
              onMove={handleMove}
              ariaLabel="Sales pipeline board"
              emptyLabel="No deals in this stage"
            />
          )}
        </>
      )}

      <DetailDrawer
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelected(null)}
        title={selected?.title ?? 'Deal'}
        description={selected?.client}
        footer={
          selected ? (
            <div className="flex w-full flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-xs text-muted-foreground">Move to stage</span>
              <Select
                value={selected.stageId}
                onValueChange={(stageId) => handleMove(selected.id, stageId)}
              >
                <SelectTrigger aria-label="Move deal to stage" className="w-full sm:w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {stages.map((stage) => (
                    <SelectItem key={stage.id} value={stage.id}>
                      {stage.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null
        }
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                status={selectedStage?.name.toLowerCase() ?? 'open'}
                label={selectedStage?.name ?? 'Open'}
                tone={selectedStage?.tone}
              />
              <span className="text-xs text-muted-foreground">
                {selectedStage?.probability ?? 0}% probability
              </span>
            </div>

            <dl className="glass-subtle grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl p-4 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Deal value</dt>
                <dd className="mt-0.5 font-semibold tabular-nums">{formatCurrency(selected.value)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Owner</dt>
                <dd className="mt-0.5 flex items-center gap-2 font-medium">
                  <UserAvatar name={selected.owner} size="xs" />
                  {selected.owner}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Expected close</dt>
                <dd className="mt-0.5 font-medium">{formatDate(selected.expectedCloseAt)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Created</dt>
                <dd className="mt-0.5 font-medium">{formatDate(selected.createdAt)}</dd>
              </div>
            </dl>

            <section>
              <h3 className="text-sm font-semibold">Next step</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{selected.nextStep}</p>
            </section>
          </div>
        )}
      </DetailDrawer>
    </div>
  )
}
