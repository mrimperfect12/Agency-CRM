import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { clientSchema, CLIENT_STATUSES, type ClientFormValues } from '@/lib/validation'
import { clientsApi, type ClientInput } from '@/services'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input, Textarea } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FormField } from '@/components/shared/form-field'

const MANAGERS = ['Jordan Lee', 'Maya Patel', 'Daniel Kim', 'Avery Morgan']

const DEFAULTS: ClientFormValues = {
  name: '',
  industry: '',
  contactName: '',
  email: '',
  phone: '',
  website: '',
  status: 'active',
  accountManager: 'Jordan Lee',
  notes: '',
}

const FORM_ID = 'client-form'

export function ClientDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const queryClient = useQueryClient()
  const { register, handleSubmit, reset, control, formState: { errors } } = useForm<ClientFormValues>({
    resolver: zodResolver(clientSchema),
    defaultValues: DEFAULTS,
  })

  useEffect(() => {
    if (open) reset(DEFAULTS)
  }, [open, reset])

  const mutation = useMutation({
    mutationFn: (values: ClientInput) => clientsApi.create(values),
    onSuccess: (client) => {
      queryClient.invalidateQueries({ queryKey: ['clients'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success(`${client.name} added to clients.`)
      onOpenChange(false)
    },
    onError: (error: Error) => toast.error(error.message || 'Could not save the client.'),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Add a new client</DialogTitle>
          <DialogDescription>Create the client record. Portal access is invited separately in a later phase.</DialogDescription>
        </DialogHeader>

        <form id={FORM_ID} onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Client name" htmlFor="client-name" error={errors.name?.message} required>
              <Input id="client-name" aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'client-name-error' : undefined} {...register('name')} />
            </FormField>
            <FormField label="Industry" htmlFor="client-industry" error={errors.industry?.message} required>
              <Input id="client-industry" aria-invalid={Boolean(errors.industry)} aria-describedby={errors.industry ? 'client-industry-error' : undefined} {...register('industry')} />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Primary contact" htmlFor="client-contact" error={errors.contactName?.message} required>
              <Input id="client-contact" aria-invalid={Boolean(errors.contactName)} aria-describedby={errors.contactName ? 'client-contact-error' : undefined} {...register('contactName')} />
            </FormField>
            <FormField label="Email" htmlFor="client-email" error={errors.email?.message} required>
              <Input id="client-email" type="email" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'client-email-error' : undefined} {...register('email')} />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Phone" htmlFor="client-phone" error={errors.phone?.message} hint="Optional">
              <Input id="client-phone" type="tel" aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? 'client-phone-error' : undefined} {...register('phone')} />
            </FormField>
            <FormField label="Website" htmlFor="client-website" error={errors.website?.message} hint="Optional, include https://">
              <Input id="client-website" type="url" placeholder="https://" aria-invalid={Boolean(errors.website)} aria-describedby={errors.website ? 'client-website-error' : 'client-website-hint'} {...register('website')} />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Status" htmlFor="client-status" error={errors.status?.message} required>
              <Controller control={control} name="status" render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="client-status"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CLIENT_STATUSES.map((status) => (
                      <SelectItem key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )} />
            </FormField>
            <FormField label="Account manager" htmlFor="client-manager" error={errors.accountManager?.message} required>
              <Controller control={control} name="accountManager" render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="client-manager"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {MANAGERS.map((manager) => (
                      <SelectItem key={manager} value={manager}>{manager}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )} />
            </FormField>
          </div>

          <FormField label="Internal notes" htmlFor="client-notes" error={errors.notes?.message} hint="Only staff can see these notes.">
            <Textarea id="client-notes" rows={3} aria-invalid={Boolean(errors.notes)} aria-describedby={errors.notes ? 'client-notes-error' : 'client-notes-hint'} {...register('notes')} />
          </FormField>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" form={FORM_ID} disabled={mutation.isPending}>{mutation.isPending ? 'Saving…' : 'Save client'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
