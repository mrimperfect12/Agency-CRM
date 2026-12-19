import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CalendarClock, Mail, Phone, UserPlus } from 'lucide-react'
import { formatDate, formatRelative } from '@/lib/dates'
import { formatCurrency } from '@/lib/format'
import { leadsApi } from '@/services'
import type { Lead } from '@/types/models'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { DetailDrawer } from '@/components/shared/detail-drawer'
import { EmptyState } from '@/components/shared/empty-state'
import { StatusBadge } from '@/components/shared/status-badge'

export interface LeadDrawerProps {
  lead: Lead | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function LeadDrawer({ lead, open, onOpenChange }: LeadDrawerProps) {
  const queryClient = useQueryClient()
  const { data: activities, isPending } = useQuery({
    queryKey: ['lead-activities', lead?.id],
    queryFn: () => leadsApi.activities(lead?.id ?? ''),
    enabled: Boolean(lead),
  })

  const markWon = useMutation({
    mutationFn: () => leadsApi.updateStatus(lead?.id ?? '', 'won'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] })
      toast.success('Lead marked as won.')
      onOpenChange(false)
    },
  })

  return (
    <DetailDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={lead?.name ?? 'Lead'}
      description={lead ? `${lead.company} · ${lead.source}` : undefined}
      footer={
        lead ? (
          <>
            {lead.status !== 'won' && lead.status !== 'lost' && lead.status !== 'converted' ? (
              <Button onClick={() => markWon.mutate()} disabled={markWon.isPending}>
                {markWon.isPending ? 'Saving…' : 'Mark as won'}
              </Button>
            ) : null}
            <Button variant="outline" asChild>
              <a href={`mailto:${lead.email}`}>
                <Mail aria-hidden="true" />
                Send email
              </a>
            </Button>
          </>
        ) : null
      }
    >
      {lead && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={lead.status} />
            <StatusBadge status={lead.rating} label={`${lead.rating[0].toUpperCase()}${lead.rating.slice(1)} lead`} />
            <span className="text-xs text-muted-foreground">Owner: {lead.owner}</span>
          </div>

          <dl className="glass-subtle grid grid-cols-1 gap-x-4 gap-y-3 rounded-xl p-4 text-sm sm:grid-cols-2">
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground">Email</dt>
              <dd className="mt-0.5 flex items-center gap-1.5 truncate font-medium">
                <Mail className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <a className="truncate hover:underline" href={`mailto:${lead.email}`}>{lead.email}</a>
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground">Phone</dt>
              <dd className="mt-0.5 flex items-center gap-1.5 font-medium">
                <Phone className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                {lead.phone}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Estimated value</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">{formatCurrency(lead.estimatedValue)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Source</dt>
              <dd className="mt-0.5 font-medium">{lead.source}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Created</dt>
              <dd className="mt-0.5 flex items-center gap-1.5 font-medium">
                <CalendarClock className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                {formatDate(lead.createdAt)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Last activity</dt>
              <dd className="mt-0.5 font-medium">{formatRelative(lead.lastActivityAt)}</dd>
            </div>
            {lead.convertedAt && (
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted-foreground">Converted to client</dt>
                <dd className="mt-0.5 font-medium">{formatDate(lead.convertedAt)}</dd>
              </div>
            )}
          </dl>

          {lead.notes && (
            <section>
              <h3 className="text-sm font-semibold">Notes</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{lead.notes}</p>
            </section>
          )}

          <section>
            <h3 className="text-sm font-semibold">Activity</h3>
            {isPending && (
              <div className="mt-2 space-y-2">
                {Array.from({ length: 3 }).map((_, index) => (
                  <Skeleton key={index} className="h-12 rounded-xl" />
                ))}
              </div>
            )}
            {!isPending && (activities?.length ?? 0) === 0 && (
              <EmptyState icon={CalendarClock} title="No activity yet" description="Activity will show here." className="py-6" />
            )}
            {!isPending && activities && activities.length > 0 && (
              <ol className="mt-2 space-y-0.5">
                {activities.map((item) => (
                  <li key={item.id} className="flex items-start gap-3 rounded-xl px-1.5 py-2">
                    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                      <UserPlus className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground">{item.title}</p>
                      {item.detail && (
                        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{item.detail}</p>
                      )}
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {item.by} · {formatRelative(item.at)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <p className="rounded-xl border border-dashed border-border px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
            Lead conversion to a client arrives in Phase 5. The lead and its activity history will stay
            linked to the new client record.
          </p>
        </div>
      )}
    </DetailDrawer>
  )
}
