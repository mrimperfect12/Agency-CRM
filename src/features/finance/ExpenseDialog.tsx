import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { toast } from 'sonner'
import { expenseSchema, EXPENSE_CATEGORIES, type ExpenseFormValues } from '@/lib/validation'
import { financeApi } from '@/services'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input, Textarea } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FormField } from '@/components/shared/form-field'

export interface ExpenseDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  clients: string[]
}

function defaults(): ExpenseFormValues {
  return {
    merchant: '',
    category: 'Software',
    amount: 0,
    date: format(new Date(), 'yyyy-MM-dd'),
    client: '',
    notes: '',
  }
}

const FORM_ID = 'expense-form'

export function ExpenseDialog({ open, onOpenChange, clients }: ExpenseDialogProps) {
  const queryClient = useQueryClient()
  const { register, handleSubmit, reset, control, formState: { errors } } = useForm<ExpenseFormValues>({
    resolver: zodResolver(expenseSchema),
    defaultValues: defaults(),
  })

  useEffect(() => {
    if (open) reset(defaults())
  }, [open, reset])

  const mutation = useMutation({
    mutationFn: (values: ExpenseFormValues) => financeApi.createExpense({ ...values, project: '' }),
    onSuccess: (expense) => {
      queryClient.invalidateQueries({ queryKey: ['expenses'] })
      queryClient.invalidateQueries({ queryKey: ['finance-dashboard'] })
      toast.success(`Expense “${expense.merchant}” submitted for approval.`)
      onOpenChange(false)
    },
    onError: () => toast.error('Could not save the expense.'),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>New expense</DialogTitle>
          <DialogDescription>New expenses start as pending. Approve them on the Expenses page to add them to transactions.</DialogDescription>
        </DialogHeader>

        <form id={FORM_ID} onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate className="mt-4 space-y-4">
          <FormField label="Merchant or description" htmlFor="expense-merchant" error={errors.merchant?.message} required>
            <Input id="expense-merchant" aria-invalid={Boolean(errors.merchant)} aria-describedby={errors.merchant ? 'expense-merchant-error' : undefined} {...register('merchant')} />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Category" htmlFor="expense-category" error={errors.category?.message} required>
              <Controller control={control} name="category" render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="expense-category"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {EXPENSE_CATEGORIES.map((category) => <SelectItem key={category} value={category}>{category}</SelectItem>)}
                  </SelectContent>
                </Select>
              )} />
            </FormField>
            <FormField label="Amount (INR)" htmlFor="expense-amount" error={errors.amount?.message} required>
              <Input id="expense-amount" type="number" inputMode="decimal" min={0} step="0.01" aria-invalid={Boolean(errors.amount)} aria-describedby={errors.amount ? 'expense-amount-error' : undefined} {...register('amount', { valueAsNumber: true })} />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Date" htmlFor="expense-date" error={errors.date?.message} required>
              <Input id="expense-date" type="date" aria-invalid={Boolean(errors.date)} aria-describedby={errors.date ? 'expense-date-error' : undefined} {...register('date')} />
            </FormField>
            <FormField label="Client" htmlFor="expense-client" error={errors.client?.message} hint="Optional">
              <Controller control={control} name="client" render={({ field }) => (
                <Select value={field.value || 'none'} onValueChange={(value) => field.onChange(value === 'none' ? '' : value)}>
                  <SelectTrigger id="expense-client"><SelectValue placeholder="Internal" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Internal</SelectItem>
                    {clients.map((client) => <SelectItem key={client} value={client}>{client}</SelectItem>)}
                  </SelectContent>
                </Select>
              )} />
            </FormField>
          </div>

          <FormField label="Notes" htmlFor="expense-notes" error={errors.notes?.message} hint="Optional">
            <Textarea id="expense-notes" rows={2} aria-invalid={Boolean(errors.notes)} {...register('notes')} />
          </FormField>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" form={FORM_ID} disabled={mutation.isPending}>{mutation.isPending ? 'Saving…' : 'Submit expense'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
