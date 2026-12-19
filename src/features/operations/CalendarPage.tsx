import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { addDays, format, parseISO, startOfDay } from 'date-fns'
import { CalendarDays, MapPin } from 'lucide-react'
import { formatDayLabel } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { TONE_DOT } from '@/lib/status'
import { calendarApi } from '@/services'
import type { CalendarEvent } from '@/types/models'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { DetailDrawer } from '@/components/shared/detail-drawer'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { PageHeader } from '@/components/shared/page-header'
import { SegmentedControl } from '@/components/shared/segmented-control'
import { StatusBadge } from '@/components/shared/status-badge'
import { CALENDAR_EVENT_LABEL, MonthCalendar, calendarEventTone } from '@/components/shared/month-calendar'

type TypeFilter = 'all' | CalendarEvent['type']

const TYPE_OPTIONS: { value: TypeFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'meeting', label: 'Meetings' },
  { value: 'task', label: 'Tasks' },
  { value: 'milestone', label: 'Milestones' },
  { value: 'deadline', label: 'Deadlines' },
]

const LINK_BY_TYPE: Partial<Record<CalendarEvent['type'], { href: string; label: string }>> = {
  meeting: { href: '/app/sales/meetings', label: 'Open Meetings' },
  task: { href: '/app/operations/tasks', label: 'Open Tasks' },
  milestone: { href: '/app/operations/projects', label: 'Open Projects' },
  content: { href: '/app/marketing/content', label: 'Open Content Calendar' },
}

export function CalendarPage() {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [selected, setSelected] = useState<CalendarEvent | null>(null)

  const { data: events = [], isPending, isError, refetch } = useQuery({
    queryKey: ['calendar'],
    queryFn: calendarApi.events,
  })

  const filtered = useMemo(
    () => (typeFilter === 'all' ? events : events.filter((event) => event.type === typeFilter)),
    [events, typeFilter],
  )

  const upcoming = useMemo(() => {
    const today = startOfDay(new Date())
    const limit = addDays(today, 14)
    return [...filtered]
      .filter((event) => {
        const date = startOfDay(parseISO(event.date))
        return date >= today && date <= limit
      })
      .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
      .slice(0, 8)
  }, [filtered])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Calendar"
        description="Meetings, task due dates, project milestones, and hard deadlines in one shared view."
      />

      <SegmentedControl
        ariaLabel="Filter calendar by event type"
        value={typeFilter}
        onChange={setTypeFilter}
        options={TYPE_OPTIONS}
      />

      {isError && <ErrorState description="The calendar could not be loaded." onRetry={() => refetch()} />}

      {isPending && (
        <div className="grid gap-4 lg:grid-cols-12">
          <Skeleton className="h-[560px] rounded-2xl lg:col-span-8" />
          <Skeleton className="h-[360px] rounded-2xl lg:col-span-4" />
        </div>
      )}

      {!isPending && !isError && (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-8 xl:col-span-9">
            <MonthCalendar events={filtered} onEventClick={setSelected} />
          </div>

          <aside className="surface min-w-0 rounded-2xl p-4 lg:col-span-4 xl:col-span-3" aria-label="Upcoming events">
            <h2 className="text-sm font-semibold tracking-tight">Next 14 days</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">{upcoming.length} scheduled items</p>
            {upcoming.length === 0 ? (
              <EmptyState icon={CalendarDays} title="No upcoming events" description="Nothing is scheduled in the next 14 days for this filter." className="py-8" />
            ) : (
              <ul className="mt-3 space-y-2">
                {upcoming.map((event) => (
                  <li key={event.id}>
                    <button
                      type="button"
                      onClick={() => setSelected(event)}
                      className="flex w-full items-start gap-2.5 rounded-xl px-2 py-2 text-left transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', TONE_DOT[calendarEventTone(event.type)])} aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-foreground">{event.title}</span>
                        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                          {formatDayLabel(parseISO(event.date))} · {event.time} · {event.client ?? CALENDAR_EVENT_LABEL[event.type]}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}

      <DetailDrawer
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelected(null)}
        title={selected?.title ?? 'Event'}
        description={selected ? CALENDAR_EVENT_LABEL[selected.type] : undefined}
        footer={
          selected && LINK_BY_TYPE[selected.type] ? (
            <Button variant="outline" asChild>
              <Link to={LINK_BY_TYPE[selected.type]!.href}>{LINK_BY_TYPE[selected.type]!.label}</Link>
            </Button>
          ) : null
        }
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={selected.type} label={CALENDAR_EVENT_LABEL[selected.type]} tone={calendarEventTone(selected.type)} />
              {selected.client && <StatusBadge status="client" label={selected.client} dot={false} />}
            </div>

            <dl className="glass-subtle grid grid-cols-1 gap-3 rounded-xl p-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">Date</dt>
                <dd className="mt-0.5 font-medium">{formatDayLabel(parseISO(selected.date))}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Time</dt>
                <dd className="mt-0.5 font-medium tabular-nums">{selected.time}</dd>
              </div>
              {selected.location && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">Location</dt>
                  <dd className="mt-0.5 flex items-center gap-1.5 font-medium"><MapPin className="size-3.5 text-muted-foreground" aria-hidden="true" />{selected.location}</dd>
                </div>
              )}
            </dl>

            <p className="rounded-xl border border-dashed border-border px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
              Events are created from meetings, tasks, project milestones, and deadlines. Change a status on its own page, or create a task to add a new due date.
            </p>
            <p className="text-xs text-muted-foreground">Calendar is {format(parseISO(selected.date), 'MMMM yyyy')}.</p>
          </div>
        )}
      </DetailDrawer>
    </div>
  )
}
