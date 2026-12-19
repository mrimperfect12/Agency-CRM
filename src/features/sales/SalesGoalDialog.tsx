import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { FormField } from '@/components/shared/form-field'

const schema = z.object({
  target: z.number({ message: 'Enter a number.' }).min(0, 'Target cannot be negative.'),
})

type Values = z.infer<typeof schema>

export function SalesGoalDialog({ open, onOpenChange, current, onSave }: { open: boolean; onOpenChange: (open: boolean) => void; current: number; onSave: (target: number) => void }) {
  const { register, handleSubmit, reset, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { target: current },
  })

  useEffect(() => {
    if (open) reset({ target: current })
  }, [open, current, reset])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Set quarterly sales goal</DialogTitle>
          <DialogDescription>Update the revenue target shown on the sales dashboard.</DialogDescription>
        </DialogHeader>
        <form
          id="sales-goal-form"
          onSubmit={handleSubmit((values) => {
            onSave(values.target)
            toast.success('Sales goal updated for this preview.')
            onOpenChange(false)
          })}
          noValidate
          className="mt-4 space-y-4"
        >
          <FormField label="Quarterly target" htmlFor="sales-goal-target" error={errors.target?.message} required>
            <Input id="sales-goal-target" type="number" step="0.01" aria-invalid={Boolean(errors.target)} aria-describedby={errors.target ? 'sales-goal-target-error' : undefined} {...register('target', { valueAsNumber: true })} />
          </FormField>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" form="sales-goal-form">Save goal</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
