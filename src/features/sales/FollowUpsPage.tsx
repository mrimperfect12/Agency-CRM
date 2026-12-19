import { useEffect, useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format, isToday, startOfDay } from 'date-fns'
import { toast } from 'sonner'
import { CalendarClock, Check, ListTodo, Mail, Phone, Plus, RotateCcw, Users } from 'lucide-react'
import { daysFromToday, formatDayLabel, formatRelative, formatTime } from '@/lib/dates'
import { followUpSchema, FOLLOWUP_CHANNELS, type FollowUpFormValues } from '@/lib/validation'
import { cn } from '@/lib/utils'
import { followUpsApi, type FollowUpInput } from '@/services'
import type { FollowUp } from '@/types/models'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input, Textarea } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { FormField } from '@/components/shared/form-field'
import { PageHeader } from '@/components/shared/page-header'
import { UserAvatar } from '@/components/shared/user-avatar'

type TabKey = 'overdue' | 'today' | 'upcoming' | 'done'

const CHANNEL_ICON: Record<FollowUp['channel'], typeof Phone> = {
  call: Phone,
  email: Mail,
  meeting: CalendarClock,
  task: ListTodo,
}

const CHANNEL_LABEL: Record<FollowUp['channel'], string> = {
  call: 'Call',
  email: 'Email',
  meeting: 'Meeting',
  task: 'Task',
}

const DEFAULTS: FollowUpFormValues = {
  title: '',
  relatedType: 'lead',
  relatedName: '',
  channel: 'call',
  dueDate: format(new Date(), 'yyyy-MM-dd'),
  notes: '',
}

function FollowUpDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const queryClient = useQueryClient()
  const { register, handleSubmit, reset, control, formState: { errors } } = useForm<FollowUpFormValues>({ resolver: zodResolver(followUpSchema), defaultValues: DEFAULTS })
  useEffect(() => { if (open) reset(DEFAULTS) }, [open, reset])

  const mutation = useMutation({
    mutationFn: (values: FollowUpInput) => followUpsApi.create(values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['follow-ups'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Follow-up added.')
      onOpenChange(false)
    },
    onError: () => toast.error('Could not save the follow-up.'),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Add a follow-up</DialogTitle>
          <DialogDescription>Set a reminder for a lead or client. It appears on the dashboard when due.</DialogDescription>
        </DialogHeader>
        <form id="follow-up-form" onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate className="mt-4 space-y-4">
          <FormField label="Title" htmlFor="fu-title" error={errors.title?.message} required>
            <Input id="fu-title" aria-invalid={Boolean(errors.title)} aria-describedby={errors.title ? 'fu-title-error' : undefined} {...register('title')} />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Related to" htmlFor="fu-relatedType" error={errors.relatedType?.message} required>
              <Controller control={control} name="relatedType" render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="fu-relatedType"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="lead">Lead</SelectItem>
                    <SelectItem value="client">Client</SelectItem>
                  </SelectContent>
                </Select>
              )} />
            </FormField>
            <FormField label="Lead or client name" htmlFor="fu-relatedName" error={errors.relatedName?.message} required>
              <Input id="fu-relatedName" aria-invalid={Boolean(errors.relatedName)} aria-describedby={errors.relatedName ? 'fu-relatedName-error' : undefined} {...register('relatedName')} />
            </FormField>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Channel" htmlFor="fu-channel" error={errors.channel?.message} required>
              <Controller control={control} name="channel" render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="fu-channel"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {FOLLOWUP_CHANNELS.map((channel) => (
                      <SelectItem key={channel} value={channel}>{CHANNEL_LABEL[channel]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )} />
            </FormField>
            <FormField label="Due date" htmlFor="fu-dueDate" error={errors.dueDate?.message} required>
              <Input id="fu-dueDate" type="date" aria-invalid={Boolean(errors.dueDate)} aria-describedby={errors.dueDate ? 'fu-dueDate-error' : undefined} {...register('dueDate')} />
            </FormField>
          </div>
          <FormField label="Notes" htmlFor="fu-notes" error={errors.notes?.message}>
            <Textarea id="fu-notes" rows={2} aria-invalid={Boolean(errors.notes)} {...register('notes')} />
          </FormField>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" form="follow-up-form" disabled={mutation.isPending}>{mutation.isPending ? 'Saving…' : 'Save follow-up'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function FollowUpsPage() {
  const queryClient = useQueryClient()
  const [tab, setTab] = useState<TabKey>('overdue')
  const [dialogOpen, setDialogOpen] = useState(false)

  const { data: followUps = [], isPending, isError, refetch } = useQuery({ queryKey: ['follow-ups'], queryFn: followUpsApi.list })

  const setDone = useMutation({
    mutationFn: ({ id, done }: { id: string; done: boolean }) => followUpsApi.setDone(id, done),
    onSuccess: (item, variables) => {
      queryClient.invalidateQueries({ queryKey: ['follow-ups'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success(variables.done ? `“${item?.title ?? 'Follow-up'}” marked as done.` : 'Follow-up reopened.')
    },
    onError: () => toast.error('Could not update the follow-up.'),
  })

  const groups = useMemo(() => {
    const todayStart = startOfDay(new Date())
    const pending = followUps.filter((item) => item.status === 'pending')
    return {
      overdue: pending.filter((item) => new Date(item.dueAt) < todayStart).sort((a, b) => +new Date(a.dueAt) - +new Date(b.dueAt)),
      today: pending.filter((item) => isToday(new Date(item.dueAt))).sort((a, b) => +new Date(a.dueAt) - +new Date(b.dueAt)),
      upcoming: pending.filter((item) => new Date(item.dueAt) >= todayStart && !isToday(new Date(item.dueAt))).sort((a, b) => +new Date(a.dueAt) - +new Date(b.dueAt)),
      done: followUps.filter((item) => item.status === 'done').sort((a, b) => +new Date(b.completedAt ?? b.dueAt) - +new Date(a.completedAt ?? a.dueAt)),
    }
  }, [followUps])

  const renderList = (items: FollowUp[], emptyTitle: string, emptyDescription: string) => {
    if (items.length === 0) {
      return (
        <div className="surface rounded-2xl">
          <EmptyState icon={ListTodo} title={emptyTitle} description={emptyDescription} />
        </div>
      )
    }
    return (
      <ul className="surface divide-y divide-border/60 overflow-hidden rounded-2xl">
        {items.map((item) => {
          const Icon = CHANNEL_ICON[item.channel]
          const late = item.status === 'pending' && daysFromToday(item.dueAt) < 0
          return (
            <li key={item.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="size-4" aria-hidden="true" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground">{item.title}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1"><Users className="size-3" aria-hidden="true" />{item.relatedName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{CHANNEL_LABEL[item.channel]}</span>
                  <span aria-hidden="true">·</span>
                  <span className={cn('inline-flex items-center gap-1 font-medium', late ? 'text-destructive' : 'text-foreground/80')}>
                    <CalendarClock className="size-3" aria-hidden="true" />
                    {item.status === 'done'
                      ? `Completed ${formatRelative(item.completedAt ?? item.dueAt)}`
                      : `${formatDayLabel(item.dueAt)}, ${formatTime(item.dueAt)}`}
                  </span>
                </p>
              </div>
              <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                <span className="inline-flex items-center gap-2 text-xs text-muted-foreground"><UserAvatar name={item.owner} size="xs" />{item.owner}</span>
                {item.status === 'pending' ? (
                  <Button variant="outline" size="sm" onClick={() => setDone.mutate({ id: item.id, done: true })} disabled={setDone.isPending}>
                    <Check aria-hidden="true" />Mark done
                  </Button>
                ) : (
                  <Button variant="ghost" size="sm" onClick={() => setDone.mutate({ id: item.id, done: false })} disabled={setDone.isPending}>
                    <RotateCcw aria-hidden="true" />Reopen
                  </Button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Follow-ups"
        description="Stay on top of the next call, email, or reminder for every lead and client."
        actions={<Button onClick={() => setDialogOpen(true)}><Plus aria-hidden="true" />Add follow-up</Button>}
      />

      {isPending && <Skeleton className="h-72 rounded-2xl" />}
      {isError && <ErrorState description="Follow-ups could not be loaded." onRetry={() => refetch()} />}

      {!isPending && !isError && (
        <Tabs value={tab} onValueChange={(value) => setTab(value as TabKey)}>
          <TabsList aria-label="Follow-up groups">
            <TabsTrigger value="overdue">Overdue <span className="text-xs tabular-nums opacity-70">{groups.overdue.length}</span></TabsTrigger>
            <TabsTrigger value="today">Today <span className="text-xs tabular-nums opacity-70">{groups.today.length}</span></TabsTrigger>
            <TabsTrigger value="upcoming">Upcoming <span className="text-xs tabular-nums opacity-70">{groups.upcoming.length}</span></TabsTrigger>
            <TabsTrigger value="done">Completed <span className="text-xs tabular-nums opacity-70">{groups.done.length}</span></TabsTrigger>
          </TabsList>
          <TabsContent value="overdue">{renderList(groups.overdue, 'Nothing overdue', 'Overdue follow-ups appear here.')}</TabsContent>
          <TabsContent value="today">{renderList(groups.today, 'Nothing due today', 'Follow-ups due today appear here.')}</TabsContent>
          <TabsContent value="upcoming">{renderList(groups.upcoming, 'No upcoming follow-ups', 'New follow-ups appear here.')}</TabsContent>
          <TabsContent value="done">{renderList(groups.done, 'No completed follow-ups', 'Completed follow-ups appear here.')}</TabsContent>
        </Tabs>
      )}

      <FollowUpDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  )
}
