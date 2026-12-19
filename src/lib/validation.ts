import { z } from 'zod'

export const LEAD_SOURCES = ['Referral', 'Website', 'Social', 'Ads', 'Cold outreach', 'Event', 'Other'] as const
export const LEAD_RATINGS = ['hot', 'warm', 'cold'] as const
export const PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const
export const TASK_STATUSES = ['todo', 'in_progress', 'in_review', 'done'] as const
export const EXPENSE_CATEGORIES = ['Software', 'Advertising', 'Contractors', 'Office', 'Travel', 'Equipment', 'Other'] as const
export const PAYMENT_METHODS = ['Bank transfer', 'Card', 'Cash', 'Check'] as const
export const SERVICE_CATEGORIES = ['Strategy', 'Creative', 'Development', 'Marketing', 'Analytics'] as const
export const BILLING_TYPES = ['one_time', 'monthly', 'quarterly', 'yearly'] as const
export const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'AUD', 'CAD'] as const
export const TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Asia/Kolkata',
  'Australia/Sydney',
] as const
export const FOLLOWUP_CHANNELS = ['call', 'email', 'meeting', 'task'] as const
export const CLIENT_STATUSES = ['active', 'inactive'] as const

const email = z.string().trim().min(1, 'Email is required.').email('Enter a valid email address.')
const phone = z
  .string()
  .trim()
  .max(24, 'Phone number is too long.')
  .regex(/^[0-9+()\-.\s]*$/, 'Use digits, spaces, +, -, ( or ).')
const dateField = (message: string) => z.string().regex(/^\d{4}-\d{2}-\d{2}$/, message)
const notesField = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`)
const amountField = (label = 'an amount') =>
  z
    .number({ message: 'Enter a number.' })
    .positive(`Enter ${label} more than 0.`)
    .max(100_000_000, 'Number is too large.')

const hasProtocolUrl = (value: string) => /^https?:\/\/[^\s.]+\.[^\s]{2,}$/i.test(value)

export const leadSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required.').max(60, 'First name is too long.'),
  lastName: z.string().trim().min(1, 'Last name is required.').max(60, 'Last name is too long.'),
  company: z.string().trim().min(2, 'Company name is required.').max(80, 'Company name is too long.'),
  email,
  phone,
  source: z.enum(LEAD_SOURCES, { message: 'Select a source.' }),
  rating: z.enum(LEAD_RATINGS, { message: 'Select a rating.' }),
  estimatedValue: z
    .number({ message: 'Enter a number.' })
    .min(0, 'Value cannot be negative.')
    .max(10_000_000, 'Value is too large.'),
  notes: notesField(600),
})
export type LeadFormValues = z.infer<typeof leadSchema>

export const clientSchema = z.object({
  name: z.string().trim().min(2, 'Client name is required.').max(80, 'Client name is too long.'),
  industry: z.string().trim().min(1, 'Industry is required.').max(60, 'Industry is too long.'),
  contactName: z.string().trim().min(2, 'Primary contact is required.').max(80, 'Contact name is too long.'),
  email,
  phone,
  website: z
    .string()
    .trim()
    .refine((value) => value === '' || hasProtocolUrl(value), 'Enter a full URL starting with https://'),
  status: z.enum(CLIENT_STATUSES, { message: 'Select a status.' }),
  accountManager: z.string().trim().min(1, 'Select an account manager.'),
  notes: notesField(600),
})
export type ClientFormValues = z.infer<typeof clientSchema>

export const proposalSchema = z.object({
  title: z.string().trim().min(2, 'Title is required.').max(200, 'Title is too long.'),
  clientId: z.string().min(1, 'Select a client.'),
  validUntil: z.string().optional().or(z.literal('')),
  notes: notesField(1000),
  itemDescription: z.string().trim().min(1, 'Item description is required.').max(400, 'Description is too long.'),
  itemQty: z.number({ message: 'Enter a number.' }).positive('Quantity must be greater than 0.'),
  itemUnitPrice: z.number({ message: 'Enter a number.' }).min(0, 'Price cannot be negative.'),
})
export type ProposalFormValues = z.infer<typeof proposalSchema>

export const taskSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(120, 'Title is too long.'),
  project: z.string().trim().min(1, 'Select a project.'),
  assignee: z.string().trim().min(1, 'Select an assignee.'),
  priority: z.enum(PRIORITIES, { message: 'Select a priority.' }),
  status: z.enum(TASK_STATUSES, { message: 'Select a status.' }),
  dueDate: dateField('Pick a due date.'),
  description: notesField(600),
})
export type TaskFormValues = z.infer<typeof taskSchema>

export const followUpSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(120, 'Title is too long.'),
  relatedType: z.enum(['lead', 'client'], { message: 'Choose lead or client.' }),
  relatedName: z.string().trim().min(2, 'Add the lead or client name.').max(80, 'Name is too long.'),
  channel: z.enum(FOLLOWUP_CHANNELS, { message: 'Select a channel.' }),
  dueDate: dateField('Pick a due date.'),
  notes: notesField(400),
})
export type FollowUpFormValues = z.infer<typeof followUpSchema>

export const invoiceSchema = z
  .object({
    client: z.string().trim().min(1, 'Select a client.'),
    project: z.string().trim(),
    description: z.string().trim().min(3, 'Describe the work.').max(160, 'Description is too long.'),
    quantity: z
      .number({ message: 'Enter a number.' })
      .int('Use a whole number.')
      .min(1, 'Quantity must be 1 or more.')
      .max(1000, 'Quantity is too large.'),
    unitPrice: amountField('a unit price'),
    taxRate: z
      .number({ message: 'Enter a number.' })
      .min(0, 'Tax cannot be negative.')
      .max(100, 'Tax cannot be more than 100%.'),
    issueDate: dateField('Pick an issue date.'),
    dueDate: dateField('Pick a due date.'),
    notes: notesField(400),
  })
  .superRefine((values, ctx) => {
    if (
      /^\d{4}-\d{2}-\d{2}$/.test(values.issueDate) &&
      /^\d{4}-\d{2}-\d{2}$/.test(values.dueDate) &&
      values.dueDate < values.issueDate
    ) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['dueDate'], message: 'Due date must be on or after the issue date.' })
    }
  })
export type InvoiceFormValues = z.infer<typeof invoiceSchema>

export const paymentSchema = z.object({
  amount: amountField('a payment'),
  method: z.enum(PAYMENT_METHODS, { message: 'Select a method.' }),
  date: dateField('Pick a payment date.'),
})
export type PaymentFormValues = z.infer<typeof paymentSchema>

export const expenseSchema = z.object({
  merchant: z.string().trim().min(2, 'Add a description or merchant name.').max(100, 'Name is too long.'),
  category: z.enum(EXPENSE_CATEGORIES, { message: 'Select a category.' }),
  amount: amountField('an amount'),
  date: dateField('Pick an expense date.'),
  client: z.string(),
  notes: notesField(400),
})
export type ExpenseFormValues = z.infer<typeof expenseSchema>

export const serviceSchema = z.object({
  name: z.string().trim().min(2, 'Service name is required.').max(80, 'Name is too long.'),
  category: z.enum(SERVICE_CATEGORIES, { message: 'Select a category.' }),
  billingType: z.enum(BILLING_TYPES, { message: 'Select a billing type.' }),
  price: amountField('a price'),
  description: notesField(400),
})
export type ServiceFormValues = z.infer<typeof serviceSchema>

export const organizationSchema = z.object({
  name: z.string().trim().min(2, 'Organization name is required.').max(80, 'Name is too long.'),
  email,
  currency: z.enum(CURRENCIES, { message: 'Select a currency.' }),
  timezone: z.enum(TIMEZONES, { message: 'Select a timezone.' }),
  invoicePrefix: z
    .string()
    .trim()
    .regex(/^[A-Z0-9]{2,6}$/, 'Use 2–6 capital letters or numbers.'),
  proposalPrefix: z
    .string()
    .trim()
    .regex(/^[A-Z0-9]{2,6}$/, 'Use 2–6 capital letters or numbers.'),
})
export type OrganizationFormValues = z.infer<typeof organizationSchema>

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(80, 'Name is too long.'),
  email,
  jobTitle: notesField(60),
  phone,
})
export type ProfileFormValues = z.infer<typeof profileSchema>

export const newPasswordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters.')
  .max(72, 'Password is too long.')
  .regex(/[a-z]/, 'Password must include a lowercase letter.')
  .regex(/[A-Z]/, 'Password must include an uppercase letter.')
  .regex(/[0-9]/, 'Password must include a number.')

export function newPasswordSchemaWithEmail(email?: string) {
  if (!email) return newPasswordSchema
  return newPasswordSchema.refine((value) => value !== email, {
    message: 'Password must not match your email address.',
  })
}
