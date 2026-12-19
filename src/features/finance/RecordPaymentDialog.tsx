import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { toast } from 'sonner'
import { paymentSchema, PAYMENT_METHODS, type PaymentFormValues } from '@/lib/validation'
import { formatCurrency } from '@/lib/format'
import { financeApi, invoiceBalance, type PaymentInput } from '@/services'
import type { Invoice } from '@/types/models'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FormField } from '@/components/shared/form-field'

export interface RecordPaymentDialogProps {
  invoice: Invoice | null
  onOpenChange: (open: boolean) => void
}

const FORM_ID = 'payment-form'

export function RecordPaymentDialog({ invoice, onOpenChange }: RecordPaymentDialogProps) {
  const queryClient = useQueryClient()
  const balance = invoice ? invoiceBalance(invoice) : 0

  const { register, handleSubmit, reset, setError, control, formState: { errors } } = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { amount: balance, method: 'Bank transfer', date: format(new Date(), 'yyyy-MM-dd') },
  })

  useEffect(() => {
    if (invoice) {
      reset({ amount: invoiceBalance(invoice), method: 'Bank transfer', date: format(new Date(), 'yyyy-MM-dd') })
    }
  }, [invoice, reset])

  const mutation = useMutation({
    mutationFn: (values: PaymentInput) => {
      if (!invoice) throw new Error('Invoice not found.')
      return financeApi.recordPayment(invoice.id, values)
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] })
      queryClient.invalidateQueries({ queryKey: ['finance-dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['finance-report'] })
      queryClient.invalidateQueries({ queryKey: ['transactions'] })
      queryClient.invalidateQueries({ queryKey: ['clients'] })
      queryClient.invalidateQueries({ queryKey: ['payments'] })
      toast.success(
        updated.status === 'paid'
          ? `Payment recorded. Invoice ${updated.number} is now paid in full.`
          : `Partial payment recorded. Balance is ${formatCurrency(invoiceBalance(updated))}.`,
      )
      onOpenChange(false)
    },
    onError: (error: Error) => {
      const message = error.message || 'Could not record the payment.'
      if (message.toLowerCase().includes('balance')) {
        setError('amount', { message })
      } else {
        toast.error(message)
      }
    },
  })

  return (
    <Dialog open={Boolean(invoice)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Record payment</DialogTitle>
          <DialogDescription>
            {invoice ? `${invoice.number} · ${invoice.client} · Balance ${formatCurrency(balance)}` : 'Select an invoice.'}
          </DialogDescription>
        </DialogHeader>

        <form id={FORM_ID} onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate className="mt-4 space-y-4">
          <FormField label="Amount (INR)" htmlFor="payment-amount" error={errors.amount?.message} hint={`Balance due: ${formatCurrency(balance)}`} required>
            <Input
              id="payment-amount"
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              aria-invalid={Boolean(errors.amount)}
              aria-describedby={errors.amount ? 'payment-amount-error' : 'payment-amount-hint'}
              {...register('amount', { valueAsNumber: true })}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Method" htmlFor="payment-method" error={errors.method?.message} required>
              <Controller control={control} name="method" render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="payment-method"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PAYMENT_METHODS.map((method) => <SelectItem key={method} value={method}>{method}</SelectItem>)}
                  </SelectContent>
                </Select>
              )} />
            </FormField>
            <FormField label="Payment date" htmlFor="payment-date" error={errors.date?.message} required>
              <Input id="payment-date" type="date" aria-invalid={Boolean(errors.date)} aria-describedby={errors.date ? 'payment-date-error' : undefined} {...register('date')} />
            </FormField>
          </div>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" form={FORM_ID} disabled={mutation.isPending || balance <= 0}>
            {mutation.isPending ? 'Recording…' : 'Record payment'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
