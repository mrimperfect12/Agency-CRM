import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { leadSchema, LEAD_RATINGS, LEAD_SOURCES, type LeadFormValues } from '@/lib/validation'
import { leadsApi, type LeadInput } from '@/services'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input, Textarea } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FormField } from '@/components/shared/form-field'

const DEFAULTS: LeadFormValues = {
  firstName: '',
  lastName: '',
  company: '',
  email: '',
  phone: '',
  source: 'Website',
  rating: 'warm',
  estimatedValue: 5000,
  notes: '',
}

const FORM_ID = 'lead-form'

export interface LeadDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function LeadDialog({ open, onOpenChange }: LeadDialogProps) {
  const queryClient = useQueryClient()
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<LeadFormValues>({ resolver: zodResolver(leadSchema), defaultValues: DEFAULTS })

  useEffect(() => {
    if (open) reset(DEFAULTS)
  }, [open, reset])

  const mutation = useMutation({
    mutationFn: (values: LeadInput) => leadsApi.create(values),
    onSuccess: (lead) => {
      queryClient.invalidateQueries({ queryKey: ['leads'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success(`${lead.name} added to leads.`)
      onOpenChange(false)
    },
    onError: (error: Error) => toast.error(error.message || 'Could not save the lead.'),
  })

  const onSubmit = (values: LeadFormValues) => mutation.mutate(values)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Add a new lead</DialogTitle>
          <DialogDescription>
            Leads stay separate from clients. A lead can be converted to a client later.
          </DialogDescription>
        </DialogHeader>

        <form id={FORM_ID} onSubmit={handleSubmit(onSubmit)} noValidate className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="First name" htmlFor="lead-firstName" error={errors.firstName?.message} required>
              <Input
                id="lead-firstName"
                autoComplete="off"
                aria-invalid={Boolean(errors.firstName)}
                aria-describedby={errors.firstName ? 'lead-firstName-error' : undefined}
                {...register('firstName')}
              />
            </FormField>
            <FormField label="Last name" htmlFor="lead-lastName" error={errors.lastName?.message} required>
              <Input
                id="lead-lastName"
                autoComplete="off"
                aria-invalid={Boolean(errors.lastName)}
                aria-describedby={errors.lastName ? 'lead-lastName-error' : undefined}
                {...register('lastName')}
              />
            </FormField>
          </div>

          <FormField label="Company" htmlFor="lead-company" error={errors.company?.message} required>
            <Input
              id="lead-company"
              aria-invalid={Boolean(errors.company)}
              aria-describedby={errors.company ? 'lead-company-error' : undefined}
              {...register('company')}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Email" htmlFor="lead-email" error={errors.email?.message} required>
              <Input
                id="lead-email"
                type="email"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'lead-email-error' : undefined}
                {...register('email')}
              />
            </FormField>
            <FormField label="Phone" htmlFor="lead-phone" error={errors.phone?.message} hint="Optional">
              <Input
                id="lead-phone"
                type="tel"
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? 'lead-phone-error' : undefined}
                {...register('phone')}
              />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Source" htmlFor="lead-source" error={errors.source?.message} required>
              <Controller
                control={control}
                name="source"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="lead-source" aria-invalid={Boolean(errors.source)}>
                      <SelectValue placeholder="Select a source" />
                    </SelectTrigger>
                    <SelectContent>
                      {LEAD_SOURCES.map((source) => (
                        <SelectItem key={source} value={source}>
                          {source}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>
            <FormField label="Rating" htmlFor="lead-rating" error={errors.rating?.message} required>
              <Controller
                control={control}
                name="rating"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="lead-rating" aria-invalid={Boolean(errors.rating)}>
                      <SelectValue placeholder="Select a rating" />
                    </SelectTrigger>
                    <SelectContent>
                      {LEAD_RATINGS.map((rating) => (
                        <SelectItem key={rating} value={rating}>
                          {rating[0].toUpperCase() + rating.slice(1)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>
          </div>

          <FormField
            label="Estimated value (INR)"
            htmlFor="lead-value"
            error={errors.estimatedValue?.message}
            hint="A rough deal size helps with pipeline forecasts."
          >
            <Input
              id="lead-value"
              type="number"
              min={0}
              step={500}
              inputMode="decimal"
              aria-invalid={Boolean(errors.estimatedValue)}
              aria-describedby={
                errors.estimatedValue ? 'lead-value-error' : 'lead-value-hint'
              }
              {...register('estimatedValue', { valueAsNumber: true })}
            />
          </FormField>

          <FormField label="Notes" htmlFor="lead-notes" error={errors.notes?.message}>
            <Textarea
              id="lead-notes"
              rows={3}
              placeholder="Context, budget, next step…"
              aria-invalid={Boolean(errors.notes)}
              aria-describedby={errors.notes ? 'lead-notes-error' : undefined}
              {...register('notes')}
            />
          </FormField>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving…' : 'Save lead'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
