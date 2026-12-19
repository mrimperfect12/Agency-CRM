import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { addDays, format } from 'date-fns'
import { toast } from 'sonner'
import { invoiceSchema, type InvoiceFormValues } from '@/lib/validation'
import { formatCurrency } from '@/lib/format'
import { financeApi, type InvoiceInput } from '@/services'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input, Textarea } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FormField } from '@/components/shared/form-field'

export interface InvoiceDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  clients: string[]
  projects: { name: string; client: string }[]
}

function defaults(): InvoiceFormValues {
  const today = new Date()
  return {
    client: '',
    project: '',
    description: '',
    quantity: 1,
    unitPrice: 0,
    taxRate: 0,
    issueDate: format(today, 'yyyy-MM-dd'),
    dueDate: format(addDays(today, 14), 'yyyy-MM-dd'),
    notes: '',
  }
}

const FORM_ID = 'invoice-form'

export function InvoiceDialog({ open, onOpenChange, clients, projects }: InvoiceDialogProps) {
  const queryClient = useQueryClient()
  const { register, handleSubmit, reset, watch, control, formState: { errors } } = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceSchema),
    defaultValues: defaults(),
  })

  useEffect(() => {
    if (open) reset(defaults())
  }, [open, reset])

  const quantity = Number(watch('quantity')) || 0
  const unitPrice = Number(watch('unitPrice')) || 0
  const taxRate = Number(watch('taxRate')) || 0
  const subtotal = quantity * unitPrice
  const tax = (subtotal * taxRate) / 100
  const total = subtotal + tax

  const mutation = useMutation({
    mutationFn: (values: InvoiceInput) => financeApi.createInvoice(values),
    onSuccess: (invoice) => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] })
      queryClient.invalidateQueries({ queryKey: ['finance-dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['finance-report'] })
      toast.success(`Invoice ${invoice.number} created for ${formatCurrency(invoice.total)}.`)
      onOpenChange(false)
    },
    onError: () => toast.error('Could not create the invoice.'),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>New invoice</DialogTitle>
          <DialogDescription>Create an invoice with one line item. It is marked as sent until payments are recorded.</DialogDescription>
        </DialogHeader>

        <form id={FORM_ID} onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Client" htmlFor="invoice-client" error={errors.client?.message} required>
              <Controller control={control} name="client" render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="invoice-client" aria-invalid={Boolean(errors.client)}><SelectValue placeholder="Select client" /></SelectTrigger>
                  <SelectContent>
                    {clients.map((client) => <SelectItem key={client} value={client}>{client}</SelectItem>)}
                  </SelectContent>
                </Select>
              )} />
            </FormField>
            <FormField label="Project" htmlFor="invoice-project" error={errors.project?.message} hint="Optional">
              <Controller control={control} name="project" render={({ field }) => (
                <Select value={field.value || 'none'} onValueChange={(value) => field.onChange(value === 'none' ? '' : value)}>
                  <SelectTrigger id="invoice-project"><SelectValue placeholder="No project" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No project</SelectItem>
                    {projects.map((project) => (
                      <SelectItem key={project.name} value={project.name}>{project.name} — {project.client}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )} />
            </FormField>
          </div>

          <FormField label="Description" htmlFor="invoice-description" error={errors.description?.message} required>
            <Input id="invoice-description" placeholder="e.g. Website redesign — sprint 2" aria-invalid={Boolean(errors.description)} aria-describedby={errors.description ? 'invoice-description-error' : undefined} {...register('description')} />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Quantity" htmlFor="invoice-quantity" error={errors.quantity?.message} required>
              <Input id="invoice-quantity" type="number" inputMode="numeric" min={1} step="1" aria-invalid={Boolean(errors.quantity)} aria-describedby={errors.quantity ? 'invoice-quantity-error' : undefined} {...register('quantity', { valueAsNumber: true })} />
            </FormField>
            <FormField label="Unit price (INR)" htmlFor="invoice-unitPrice" error={errors.unitPrice?.message} required>
              <Input id="invoice-unitPrice" type="number" inputMode="decimal" min={0} step="0.01" aria-invalid={Boolean(errors.unitPrice)} aria-describedby={errors.unitPrice ? 'invoice-unitPrice-error' : undefined} {...register('unitPrice', { valueAsNumber: true })} />
            </FormField>
            <FormField label="Tax rate (%)" htmlFor="invoice-taxRate" error={errors.taxRate?.message} required>
              <Input id="invoice-taxRate" type="number" inputMode="decimal" min={0} max={100} step="0.1" aria-invalid={Boolean(errors.taxRate)} aria-describedby={errors.taxRate ? 'invoice-taxRate-error' : undefined} {...register('taxRate', { valueAsNumber: true })} />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Issue date" htmlFor="invoice-issueDate" error={errors.issueDate?.message} required>
              <Input id="invoice-issueDate" type="date" aria-invalid={Boolean(errors.issueDate)} aria-describedby={errors.issueDate ? 'invoice-issueDate-error' : undefined} {...register('issueDate')} />
            </FormField>
            <FormField label="Due date" htmlFor="invoice-dueDate" error={errors.dueDate?.message} required>
              <Input id="invoice-dueDate" type="date" aria-invalid={Boolean(errors.dueDate)} aria-describedby={errors.dueDate ? 'invoice-dueDate-error' : undefined} {...register('dueDate')} />
            </FormField>
          </div>

          <FormField label="Notes" htmlFor="invoice-notes" error={errors.notes?.message} hint="Optional">
            <Textarea id="invoice-notes" rows={2} aria-invalid={Boolean(errors.notes)} {...register('notes')} />
          </FormField>

          <dl className="glass-subtle space-y-1 rounded-xl px-4 py-3 text-sm" aria-label="Invoice total preview">
            <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd className="tabular-nums">{formatCurrency(subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Tax ({taxRate || 0}%)</dt><dd className="tabular-nums">{formatCurrency(tax)}</dd></div>
            <div className="flex justify-between border-t border-border/60 pt-1.5 text-base font-semibold"><dt>Total</dt><dd className="tabular-nums">{formatCurrency(total)}</dd></div>
          </dl>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" form={FORM_ID} disabled={mutation.isPending}>{mutation.isPending ? 'Creating…' : 'Create invoice'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
