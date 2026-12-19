import { useMemo, useState } from 'react'
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { CalendarEvent } from '@/types/models'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { TONE_DOT, type Tone } from '@/lib/status'
import { formatMonthYear } from '@/lib/dates'

const EVENT_TONE: Record<CalendarEvent['type'], Tone> = {
  meeting: 'primary',
  task: 'info',
  milestone: 'violet',
  content: 'success',
  deadline: 'warning',
}

export const CALENDAR_EVENT_LABEL: Record<CalendarEvent['type'], string> = {
  meeting: 'Meeting',
  task: 'Task',
  milestone: 'Milestone',
  content: 'Content',
  deadline: 'Deadline',
}

export function calendarEventTone(type: CalendarEvent['type']): Tone {
  return EVENT_TONE[type]
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MAX_VISIBLE = 2

function eventDayKey(event: CalendarEvent) {
  return format(parseISO(event.date), 'yyyy-MM-dd')
}

interface DayListProps {
  date: Date
  events: CalendarEvent[]
  onEventClick: (event: CalendarEvent) => void
}

function DayEventList({ date, events, onEventClick }: DayListProps) {
  return (
    <div>
      <p className="px-2 pb-1.5 pt-1 text-xs font-semibold text-foreground">
        {format(date, 'EEE, MMM d')}
      </p>
      <div className="space-y-0.5">
        {events.map((event) => (
          <button
            key={event.id}
            type="button"
            onClick={() => onEventClick(event)}
            className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span
              className={cn('mt-1 size-2 shrink-0 rounded-full', TONE_DOT[EVENT_TONE[event.type]])}
              aria-hidden="true"
            />
            <span className="min-w-0">
              <span className="block truncate font-medium text-foreground">{event.title}</span>
              <span className="text-muted-foreground">
                {event.time} · {event.client ?? CALENDAR_EVENT_LABEL[event.type]}
              </span>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

export interface MonthCalendarProps {
  events: CalendarEvent[]
  onEventClick: (event: CalendarEvent) => void
  initialMonth?: Date
  showLegend?: boolean
}

export function MonthCalendar({
  events,
  onEventClick,
  initialMonth,
  showLegend = true,
}: MonthCalendarProps) {
  const [month, setMonth] = useState(() => startOfMonth(initialMonth ?? new Date()))
  const today = new Date()

  const days = useMemo(
    () =>
      eachDayOfInterval({
        start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }),
        end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
      }),
    [month],
  )

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>()
    for (const event of events) {
      const key = eventDayKey(event)
      const list = map.get(key) ?? []
      list.push(event)
      map.set(key, list)
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.time.localeCompare(b.time))
    }
    return map
  }, [events])

  const types = Array.from(new Set(events.map((event) => event.type)))

  return (
    <div className="glass overflow-hidden rounded-2xl">
      <div className="flex flex-col gap-3 border-b border-border/60 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold tracking-tight" aria-live="polite">
            {formatMonthYear(month)}
          </h2>
        </div>
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={() => setMonth(startOfMonth(new Date()))}>
            Today
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Previous month"
            onClick={() => setMonth((current) => subMonths(current, 1))}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Next month"
            onClick={() => setMonth((current) => addMonths(current, 1))}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>

      {showLegend && types.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-border/60 px-4 py-2.5">
          {types.map((type) => (
            <span key={type} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <span
                className={cn('size-2 rounded-full', TONE_DOT[EVENT_TONE[type]])}
                aria-hidden="true"
              />
              {CALENDAR_EVENT_LABEL[type]}
            </span>
          ))}
        </div>
      )}

      <div className="grid grid-cols-7 border-b border-border/60 bg-muted/30">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="px-1 py-2 text-center text-[10px] font-semibold uppercase tracking-wide text-muted-foreground sm:text-xs"
          >
            <span className="hidden sm:inline">{day}</span>
            <span className="sm:hidden" aria-hidden="true">
              {day[0]}
            </span>
            <span className="sr-only sm:hidden">{day}</span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {days.map((day) => {
          const key = format(day, 'yyyy-MM-dd')
          const dayEvents = eventsByDay.get(key) ?? []
          const outside = !isSameMonth(day, month)
          const isToday = isSameDay(day, today)
          const visible = dayEvents.slice(0, MAX_VISIBLE)
          const hiddenCount = dayEvents.length - visible.length

          return (
            <div
              key={key}
              className={cn(
                'min-w-0 border-b border-r border-border/50 p-1.5 last:border-b-0 sm:min-h-[112px] sm:p-2 [&:nth-child(7n)]:border-r-0',
                outside && 'bg-muted/25',
              )}
            >
              <div className="mb-1 flex items-center justify-between sm:mb-1.5">
                <span
                  className={cn(
                    'grid size-5 place-items-center rounded-full text-[11px] font-medium tabular-nums sm:size-6 sm:text-xs',
                    isToday
                      ? 'bg-primary font-semibold text-primary-foreground'
                      : outside
                        ? 'text-muted-foreground/55'
                        : 'text-foreground',
                  )}
                  aria-current={isToday ? 'date' : undefined}
                >
                  {format(day, 'd')}
                </span>
                {dayEvents.length > 0 && (
                  <span className="hidden text-[10px] tabular-nums text-muted-foreground sm:inline">
                    {dayEvents.length}
                  </span>
                )}
              </div>

              {/* Desktop / tablet event chips */}
              {dayEvents.length > 0 && (
                <div className="hidden flex-col gap-1 sm:flex">
                  {visible.map((event) => (
                    <button
                      key={event.id}
                      type="button"
                      onClick={() => onEventClick(event)}
                      title={`${event.time} ${event.title}`}
                      className="flex w-full items-center gap-1 truncate rounded-md border border-border/60 bg-card/70 px-1.5 py-0.5 text-left text-[11px] font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span
                        className={cn('size-1.5 shrink-0 rounded-full', TONE_DOT[EVENT_TONE[event.type]])}
                        aria-hidden="true"
                      />
                      <span className="truncate">{event.title}</span>
                    </button>
                  ))}
                  {hiddenCount > 0 && (
                    <Popover>
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          className="rounded-md px-1.5 py-0.5 text-left text-[11px] font-medium text-primary transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          +{hiddenCount} more
                        </button>
                      </PopoverTrigger>
                      <PopoverContent align="start" className="w-64 p-2">
                        <DayEventList date={day} events={dayEvents} onEventClick={onEventClick} />
                      </PopoverContent>
                    </Popover>
                  )}
                </div>
              )}

              {/* Mobile: compact dot button that opens the day list */}
              {dayEvents.length > 0 && (
                <Popover>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      aria-label={`View ${dayEvents.length} events on ${format(day, 'MMMM d')}`}
                      className="mx-auto flex w-full items-center justify-center gap-0.5 rounded-md py-1 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:hidden"
                    >
                      {dayEvents.slice(0, 3).map((event) => (
                        <span
                          key={event.id}
                          className={cn('size-1.5 rounded-full', TONE_DOT[EVENT_TONE[event.type]])}
                          aria-hidden="true"
                        />
                      ))}
                      {dayEvents.length > 3 && (
                        <span className="text-[9px] font-medium tabular-nums text-muted-foreground">
                          +{dayEvents.length - 3}
                        </span>
                      )}
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="start" className="w-64 p-2">
                    <DayEventList date={day} events={dayEvents} onEventClick={onEventClick} />
                  </PopoverContent>
                </Popover>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
