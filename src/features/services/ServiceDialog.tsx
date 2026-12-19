import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { serviceSchema, BILLING_TYPES, SERVICE_CATEGORIES, type ServiceFormValues } from '@/lib/validation'
import { servicesApi, type ServiceInput } from '@/services'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input, Textarea } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FormField } from '@/components/shared/form-field'

export const BILLING_LABEL: Record<ServiceFormValues['billingType'], string> = {
  one_time: 'One-time',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
}

const DEFAULTS: ServiceFormValues = {
  name: '',
  category: 'Strategy',
  billingType: 'monthly',
  price: 0,
  description: '',
}

const FORM_ID = 'service-form'

export function ServiceDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const queryClient = useQueryClient()
  const { register, handleSubmit, reset, control, formState: { errors } } = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceSchema),
    defaultValues: DEFAULTS,
  })

  useEffect(() => {
    if (open) reset(DEFAULTS)
  }, [open, reset])

  const mutation = useMutation({
    mutationFn: (values: ServiceInput) => servicesApi.create(values),
    onSuccess: (service) => {
      queryClient.invalidateQueries({ queryKey: ['services'] })
      toast.success(`Service “${service.name}” added to the catalog.`)
      onOpenChange(false)
    },
    onError: () => toast.error('Could not save the service.'),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>New service</DialogTitle>
          <DialogDescription>Add a service to the catalog. You can reuse it in packages and proposals later.</DialogDescription>
        </DialogHeader>

        <form id={FORM_ID} onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate className="mt-4 space-y-4">
          <FormField label="Service name" htmlFor="service-name" error={errors.name?.message} required>
            <Input id="service-name" aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'service-name-error' : undefined} {...register('name')} />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Category" htmlFor="service-category" error={errors.category?.message} required>
              <Controller control={control} name="category" render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="service-category"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {SERVICE_CATEGORIES.map((category) => <SelectItem key={category} value={category}>{category}</SelectItem>)}
                  </SelectContent>
                </Select>
              )} />
            </FormField>
            <FormField label="Billing type" htmlFor="service-billing" error={errors.billingType?.message} required>
              <Controller control={control} name="billingType" render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="service-billing"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {BILLING_TYPES.map((type) => <SelectItem key={type} value={type}>{BILLING_LABEL[type]}</SelectItem>)}
                  </SelectContent>
                </Select>
              )} />
            </FormField>
          </div>

          <FormField label="Price (INR)" htmlFor="service-price" error={errors.price?.message} required>
            <Input id="service-price" type="number" inputMode="decimal" min={0} step="0.01" aria-invalid={Boolean(errors.price)} aria-describedby={errors.price ? 'service-price-error' : undefined} {...register('price', { valueAsNumber: true })} />
          </FormField>

          <FormField label="Description" htmlFor="service-description" error={errors.description?.message} hint="Optional">
            <Textarea id="service-description" rows={3} aria-invalid={Boolean(errors.description)} {...register('description')} />
          </FormField>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" form={FORM_ID} disabled={mutation.isPending}>{mutation.isPending ? 'Saving…' : 'Save service'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
