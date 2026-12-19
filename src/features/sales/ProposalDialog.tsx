import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { proposalSchema, type ProposalFormValues } from '@/lib/validation'
import { clientsApi, proposalsApi, type ProposalInput } from '@/services'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FormField } from '@/components/shared/form-field'

const DEFAULTS: ProposalFormValues = {
  title: '',
  clientId: '',
  validUntil: '',
  notes: '',
  itemDescription: 'Proposal item',
  itemQty: 1,
  itemUnitPrice: 0,
}

const FORM_ID = 'proposal-form'

export function ProposalDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const queryClient = useQueryClient()
  const { data: clients = [] } = useQuery({ queryKey: ['clients'], queryFn: clientsApi.list })

  const { register, handleSubmit, reset, control, formState: { errors } } = useForm<ProposalFormValues>({
    resolver: zodResolver(proposalSchema),
    defaultValues: DEFAULTS,
  })

  useEffect(() => {
    if (open) reset(DEFAULTS)
  }, [open, reset])

  const mutation = useMutation({
    mutationFn: (values: ProposalFormValues) => {
      const input: ProposalInput = {
        title: values.title,
        clientId: values.clientId,
        validUntil: values.validUntil || undefined,
        notes: values.notes,
        items: values.itemDescription
          ? [{ description: values.itemDescription, qty: values.itemQty, unitPrice: values.itemUnitPrice }]
          : [],
      }
      return proposalsApi.create(input)
    },
    onSuccess: (proposal) => {
      queryClient.invalidateQueries({ queryKey: ['proposals'] })
      toast.success(`${proposal.number || proposal.title} created.`)
      onOpenChange(false)
    },
    onError: (error: Error) => toast.error(error.message || 'Could not create the proposal.'),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>New proposal</DialogTitle>
          <DialogDescription>Create a draft proposal for a client.</DialogDescription>
        </DialogHeader>

        <form id={FORM_ID} onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate className="mt-4 space-y-4">
          <FormField label="Title" htmlFor="proposal-title" error={errors.title?.message} required>
            <Input id="proposal-title" aria-invalid={Boolean(errors.title)} aria-describedby={errors.title ? 'proposal-title-error' : undefined} {...register('title')} />
          </FormField>

          <FormField label="Client" htmlFor="proposal-client" error={errors.clientId?.message} required>
            <Controller control={control} name="clientId" render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="proposal-client"><SelectValue placeholder="Select a client" /></SelectTrigger>
                <SelectContent>
                  {clients.map((client) => (
                    <SelectItem key={client.id} value={client.id}>{client.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )} />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Item description" htmlFor="proposal-item" error={errors.itemDescription?.message} required className="sm:col-span-3">
              <Input id="proposal-item" aria-invalid={Boolean(errors.itemDescription)} aria-describedby={errors.itemDescription ? 'proposal-item-error' : undefined} {...register('itemDescription')} />
            </FormField>
            <FormField label="Qty" htmlFor="proposal-qty" error={errors.itemQty?.message} required>
              <Input id="proposal-qty" type="number" step="0.001" aria-invalid={Boolean(errors.itemQty)} aria-describedby={errors.itemQty ? 'proposal-qty-error' : undefined} {...register('itemQty', { valueAsNumber: true })} />
            </FormField>
            <FormField label="Unit price" htmlFor="proposal-price" error={errors.itemUnitPrice?.message} required>
              <Input id="proposal-price" type="number" step="0.01" aria-invalid={Boolean(errors.itemUnitPrice)} aria-describedby={errors.itemUnitPrice ? 'proposal-price-error' : undefined} {...register('itemUnitPrice', { valueAsNumber: true })} />
            </FormField>
            <FormField label="Valid until" htmlFor="proposal-valid" error={errors.validUntil?.message} hint="Optional">
              <Input id="proposal-valid" type="date" aria-invalid={Boolean(errors.validUntil)} aria-describedby={errors.validUntil ? 'proposal-valid-error' : 'proposal-valid-hint'} {...register('validUntil')} />
            </FormField>
          </div>

          <FormField label="Notes" htmlFor="proposal-notes" error={errors.notes?.message} hint="Optional">
            <Textarea id="proposal-notes" rows={3} aria-invalid={Boolean(errors.notes)} aria-describedby={errors.notes ? 'proposal-notes-error' : 'proposal-notes-hint'} {...register('notes')} />
          </FormField>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" form={FORM_ID} disabled={mutation.isPending || clients.length === 0}>
            {mutation.isPending ? 'Creating…' : 'Create proposal'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
