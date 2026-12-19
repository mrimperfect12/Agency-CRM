import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, CalendarClock, CheckCheck, ClipboardCheck, ListChecks, ReceiptText, UserPlus } from 'lucide-react'
import { formatRelative } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { notificationsApi } from '@/services'
import type { NotificationItem } from '@/types/models'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { PageHeader } from '@/components/shared/page-header'
import { SegmentedControl } from '@/components/shared/segmented-control'

const TYPE_ICON: Record<NotificationItem['type'], typeof Bell> = {
  lead: UserPlus,
  task: ListChecks,
  invoice: ReceiptText,
  meeting: CalendarClock,
  approval: ClipboardCheck,
  system: Bell,
}

type Filter = 'all' | 'unread'

export function NotificationsPage() {
  const queryClient = useQueryClient()
  const [filter, setFilter] = useState<Filter>('all')

  const { data: notifications = [], isPending, isError, refetch } = useQuery({
    queryKey: ['notifications'],
    queryFn: notificationsApi.list,
  })

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['notifications'] })
  }

  const markRead = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: invalidate,
    onError: () => invalidate(),
  })

  const markAllRead = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => {
      invalidate()
    },
  })

  const unreadCount = useMemo(() => notifications.filter((item) => !item.read).length, [notifications])
  const filtered = useMemo(
    () => (filter === 'all' ? notifications : notifications.filter((item) => !item.read)),
    [filter, notifications],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Updates about leads, tasks, invoices, meetings, and approvals. Choose what you get in Settings."
        actions={
          <Button variant="outline" onClick={() => markAllRead.mutate()} disabled={unreadCount === 0 || markAllRead.isPending}>
            <CheckCheck aria-hidden="true" />
            Mark all as read
          </Button>
        }
      />

      <SegmentedControl
        ariaLabel="Filter notifications"
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: 'All', count: notifications.length },
          { value: 'unread', label: 'Unread', count: unreadCount },
        ]}
      />

      {isError && <ErrorState description="Notifications could not be loaded." onRetry={() => refetch()} />}

      {isPending && (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-24 rounded-2xl" />)}
        </div>
      )}

      {!isPending && !isError && filtered.length === 0 && (
        <div className="surface rounded-2xl">
          <EmptyState
            icon={Bell}
            title={filter === 'unread' ? 'You are all caught up' : 'No notifications yet'}
            description={filter === 'unread' ? 'New unread notifications appear here.' : 'Notifications about leads, tasks, invoices, and meetings appear here.'}
            action={filter === 'unread' ? <Button variant="outline" size="sm" onClick={() => setFilter('all')}>Show all notifications</Button> : undefined}
          />
        </div>
      )}

      {!isPending && !isError && filtered.length > 0 && (
        <ul className="surface divide-y divide-border/60 overflow-hidden rounded-2xl">
          {filtered.map((item) => {
            const Icon = TYPE_ICON[item.type]
            return (
              <li key={item.id} className={cn('flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start', !item.read && 'bg-primary/[0.04]')}>
                <span className={cn('relative grid size-9 shrink-0 place-items-center rounded-xl', item.read ? 'bg-muted/70 text-muted-foreground' : 'bg-primary/10 text-primary')}>
                  <Icon className="size-4" aria-hidden="true" />
                  {!item.read && <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-primary ring-2 ring-card" aria-hidden="true" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className={cn('text-sm text-foreground', item.read ? 'font-medium' : 'font-semibold')}>{item.title}</p>
                    {!item.read && <span className="sr-only">(unread)</span>}
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                  <p className="mt-1.5 text-[11px] text-muted-foreground">{formatRelative(item.createdAt)}</p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {!item.read && (
                    <Button variant="ghost" size="sm" onClick={() => markRead.mutate(item.id)} disabled={markRead.isPending}>
                      Mark as read
                    </Button>
                  )}
                  {item.link && (
                    <Button variant="outline" size="sm" asChild>
                      <Link to={item.link} onClick={() => { if (!item.read) markRead.mutate(item.id) }}>Open</Link>
                    </Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
