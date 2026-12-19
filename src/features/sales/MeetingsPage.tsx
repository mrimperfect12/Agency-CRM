import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format, parseISO } from 'date-fns'
import { toast } from 'sonner'
import { CalendarClock, Check, MapPin, MoreHorizontal, Phone, Video, X } from 'lucide-react'
import { formatDateTime, formatDayLabel, formatTime } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { meetingsApi } from '@/services'
import type { Meeting } from '@/types/models'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { DetailDrawer } from '@/components/shared/detail-drawer'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { PageHeader } from '@/components/shared/page-header'
import { SegmentedControl } from '@/components/shared/segmented-control'
import { StatusBadge } from '@/components/shared/status-badge'
import { UserAvatar } from '@/components/shared/user-avatar'

type MeetingFilter = 'upcoming' | 'completed' | 'cancelled' | 'all'

const TYPE_LABEL: Record<Meeting['type'], string> = { video: 'Video call', phone: 'Phone call', in_person: 'In person' }
const TYPE_ICON: Record<Meeting['type'], typeof Video> = { video: Video, phone: Phone, in_person: MapPin }

export function MeetingsPage() {
  const queryClient = useQueryClient()
  const [filter, setFilter] = useState<MeetingFilter>('upcoming')
  const [selected, setSelected] = useState<Meeting | null>(null)
  const [cancelTarget, setCancelTarget] = useState<Meeting | null>(null)

  const { data: meetings = [], isPending, isError, refetch } = useQuery({ queryKey: ['meetings'], queryFn: meetingsApi.list })

  const counts = useMemo(() => ({
    upcoming: meetings.filter((item) => item.status === 'scheduled').length,
    completed: meetings.filter((item) => item.status === 'completed').length,
    cancelled: meetings.filter((item) => item.status === 'cancelled').length,
    all: meetings.length,
  }), [meetings])

  const filtered = useMemo(() => {
    const byFilter = filter === 'all' ? meetings : meetings.filter((item) => item.status === filter || (filter === 'upcoming' && item.status === 'scheduled'))
    return [...byFilter].sort((a, b) => (filter === 'upcoming' ? +new Date(a.startsAt) - +new Date(b.startsAt) : +new Date(b.startsAt) - +new Date(a.startsAt)))
  }, [filter, meetings])

  const groups = useMemo(() => {
    const map = new Map<string, Meeting[]>()
    for (const meeting of filtered) {
      const key = format(parseISO(meeting.startsAt), 'yyyy-MM-dd')
      const list = map.get(key) ?? []
      list.push(meeting)
      map.set(key, list)
    }
    return Array.from(map.entries())
  }, [filtered])

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: Meeting['status'] }) => meetingsApi.updateStatus(id, status),
    onSuccess: (meeting) => {
      queryClient.invalidateQueries({ queryKey: ['meetings'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['calendar'] })
      if (meeting) {
        setSelected((current) => (current && current.id === meeting.id ? meeting : current))
        toast.success(meeting.status === 'completed' ? 'Meeting marked as completed.' : meeting.status === 'cancelled' ? 'Meeting cancelled.' : 'Meeting updated.')
      }
    },
    onError: () => toast.error('Could not update the meeting.'),
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title="Meetings"
        description="Calls and reviews with leads and clients. Mark a meeting as completed to keep the record accurate."
      />

      <SegmentedControl
        ariaLabel="Filter meetings"
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'upcoming', label: 'Upcoming', count: counts.upcoming },
          { value: 'completed', label: 'Completed', count: counts.completed },
          { value: 'cancelled', label: 'Cancelled', count: counts.cancelled },
          { value: 'all', label: 'All', count: counts.all },
        ]}
      />

      {isPending && (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-24 rounded-2xl" />)}
        </div>
      )}
      {isError && <ErrorState description="Meetings could not be loaded." onRetry={() => refetch()} />}

      {!isPending && !isError && groups.length === 0 && (
        <div className="surface rounded-2xl">
          <EmptyState icon={CalendarClock} title="No meetings in this view" description="Meetings you schedule with leads and clients appear here." />
        </div>
      )}

      {!isPending && !isError && groups.map(([day, items]) => (
        <section key={day} className="space-y-2.5">
          <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{formatDayLabel(parseISO(day))}</h2>
          <ul className="space-y-2.5">
            {items.map((meeting) => {
              const TypeIcon = TYPE_ICON[meeting.type]
              return (
                <li key={meeting.id} className="surface flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center">
                  <div className="flex shrink-0 items-center gap-3 sm:w-32 sm:flex-col sm:items-start sm:gap-0.5">
                    <p className="text-base font-semibold tabular-nums">{formatTime(meeting.startsAt)}</p>
                    <p className="text-xs text-muted-foreground">{meeting.durationMin} min</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <button type="button" onClick={() => setSelected(meeting)} className="rounded text-left text-sm font-semibold text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      {meeting.title}
                    </button>
                    <p className="mt-0.5 text-xs text-muted-foreground">{meeting.company}</p>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1"><TypeIcon className="size-3.5" aria-hidden="true" />{meeting.location}</span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="flex -space-x-1.5">{meeting.attendees.slice(0, 3).map((name) => <UserAvatar key={name} name={name} size="xs" className="ring-2 ring-card" />)}</span>
                        {meeting.attendees.length} attendees
                      </span>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
                    <StatusBadge status={meeting.status} label={meeting.status === 'scheduled' ? 'Scheduled' : undefined} />
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${meeting.title}`}><MoreHorizontal /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => setSelected(meeting)}>View details</DropdownMenuItem>
                        {meeting.status === 'scheduled' && (
                          <>
                            <DropdownMenuItem onSelect={() => updateStatus.mutate({ id: meeting.id, status: 'completed' })}>
                              <Check aria-hidden="true" />Mark completed
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setCancelTarget(meeting)}>
                              <X aria-hidden="true" />Cancel meeting
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      ))}

      <DetailDrawer
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelected(null)}
        title={selected?.title ?? 'Meeting'}
        description={selected?.company}
        footer={selected && selected.status === 'scheduled' ? (
          <>
            <Button variant="outline" onClick={() => setCancelTarget(selected)}>Cancel meeting</Button>
            <Button onClick={() => updateStatus.mutate({ id: selected.id, status: 'completed' })} disabled={updateStatus.isPending}>
              <Check aria-hidden="true" />Mark completed
            </Button>
          </>
        ) : null}
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={selected.status} label={selected.status === 'scheduled' ? 'Scheduled' : undefined} />
              <StatusBadge status="planned" label={TYPE_LABEL[selected.type]} dot={false} />
            </div>
            <dl className="glass-subtle grid grid-cols-1 gap-x-4 gap-y-3 rounded-xl p-4 text-sm sm:grid-cols-2">
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted-foreground">When</dt>
                <dd className={cn('mt-0.5 font-medium')}>{formatDateTime(selected.startsAt)} · {selected.durationMin} min</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Location</dt>
                <dd className="mt-0.5 font-medium">{selected.location}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Company</dt>
                <dd className="mt-0.5 font-medium">{selected.company}</dd>
              </div>
            </dl>
            <section>
              <h3 className="text-sm font-semibold">Attendees</h3>
              <ul className="mt-2 space-y-1.5">
                {selected.attendees.map((name) => (
                  <li key={name} className="flex items-center gap-2.5 text-sm"><UserAvatar name={name} size="xs" />{name}</li>
                ))}
              </ul>
            </section>
            <section>
              <h3 className="text-sm font-semibold">Agenda</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{selected.agenda}</p>
            </section>
            {selected.notes && (
              <section>
                <h3 className="text-sm font-semibold">Notes</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{selected.notes}</p>
              </section>
            )}
          </div>
        )}
      </DetailDrawer>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => !open && setCancelTarget(null)}
        title="Cancel this meeting?"
        description={cancelTarget ? `“${cancelTarget.title}” will move to the cancelled list.` : ''}
        confirmLabel="Cancel meeting"
        cancelLabel="Keep meeting"
        destructive
        onConfirm={() => cancelTarget && updateStatus.mutate({ id: cancelTarget.id, status: 'cancelled' })}
      />
    </div>
  )
}
