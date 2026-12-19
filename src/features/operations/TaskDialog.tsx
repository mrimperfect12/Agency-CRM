import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { toast } from 'sonner'
import { taskSchema, PRIORITIES, TASK_STATUSES, type TaskFormValues } from '@/lib/validation'
import { tasksApi, type TaskInput } from '@/services'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input, Textarea } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FormField } from '@/components/shared/form-field'

const PRIORITY_LABEL: Record<TaskFormValues['priority'], string> = { low: 'Low', medium: 'Medium', high: 'High', urgent: 'Urgent' }
const STATUS_LABEL: Record<TaskFormValues['status'], string> = { todo: 'To do', in_progress: 'In progress', in_review: 'In review', done: 'Done' }

export interface TaskDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  projects: string[]
  assignees: string[]
}

function defaults(): TaskFormValues {
  return {
    title: '',
    project: '',
    assignee: '',
    priority: 'medium',
    status: 'todo',
    dueDate: format(new Date(), 'yyyy-MM-dd'),
    description: '',
  }
}

const FORM_ID = 'task-form'

export function TaskDialog({ open, onOpenChange, projects, assignees }: TaskDialogProps) {
  const queryClient = useQueryClient()
  const { register, handleSubmit, reset, control, formState: { errors } } = useForm<TaskFormValues>({
    resolver: zodResolver(taskSchema),
    defaultValues: defaults(),
  })

  useEffect(() => {
    if (open) reset(defaults())
  }, [open, reset])

  const mutation = useMutation({
    mutationFn: (values: TaskInput) => tasksApi.create(values),
    onSuccess: (task) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['calendar'] })
      toast.success(`Task “${task.title}” created.`)
      onOpenChange(false)
    },
    onError: () => toast.error('Could not create the task.'),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Create a task</DialogTitle>
          <DialogDescription>Tasks appear on the dashboard, task list, and calendar.</DialogDescription>
        </DialogHeader>

        <form id={FORM_ID} onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate className="mt-4 space-y-4">
          <FormField label="Title" htmlFor="task-title" error={errors.title?.message} required>
            <Input id="task-title" aria-invalid={Boolean(errors.title)} aria-describedby={errors.title ? 'task-title-error' : undefined} {...register('title')} />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Project" htmlFor="task-project" error={errors.project?.message} required>
              <Controller control={control} name="project" render={({ field }) => (
                <Select value={field.value || 'none'} onValueChange={(value) => field.onChange(value === 'none' ? '' : value)}>
                  <SelectTrigger id="task-project"><SelectValue placeholder="No project" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No project</SelectItem>
                    {projects.map((project) => <SelectItem key={project} value={project}>{project}</SelectItem>)}
                  </SelectContent>
                </Select>
              )} />
            </FormField>
            <FormField label="Assignee" htmlFor="task-assignee" error={errors.assignee?.message} required>
              <Controller control={control} name="assignee" render={({ field }) => (
                <Select value={field.value || 'none'} onValueChange={(value) => field.onChange(value === 'none' ? '' : value)}>
                  <SelectTrigger id="task-assignee"><SelectValue placeholder="Unassigned" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Unassigned</SelectItem>
                    {assignees.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}
                  </SelectContent>
                </Select>
              )} />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Priority" htmlFor="task-priority" error={errors.priority?.message} required>
              <Controller control={control} name="priority" render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="task-priority"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PRIORITIES.map((item) => <SelectItem key={item} value={item}>{PRIORITY_LABEL[item]}</SelectItem>)}
                  </SelectContent>
                </Select>
              )} />
            </FormField>
            <FormField label="Status" htmlFor="task-status" error={errors.status?.message} required>
              <Controller control={control} name="status" render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="task-status"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {TASK_STATUSES.map((item) => <SelectItem key={item} value={item}>{STATUS_LABEL[item]}</SelectItem>)}
                  </SelectContent>
                </Select>
              )} />
            </FormField>
            <FormField label="Due date" htmlFor="task-dueDate" error={errors.dueDate?.message} required>
              <Input id="task-dueDate" type="date" aria-invalid={Boolean(errors.dueDate)} aria-describedby={errors.dueDate ? 'task-dueDate-error' : undefined} {...register('dueDate')} />
            </FormField>
          </div>

          <FormField label="Description" htmlFor="task-description" error={errors.description?.message} hint="Optional">
            <Textarea id="task-description" rows={3} aria-invalid={Boolean(errors.description)} {...register('description')} />
          </FormField>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" form={FORM_ID} disabled={mutation.isPending}>{mutation.isPending ? 'Creating…' : 'Create task'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
