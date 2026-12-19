import { describe, expect, it } from 'vitest'
import {
  clientSchema,
  expenseSchema,
  invoiceSchema,
  leadSchema,
  organizationSchema,
  paymentSchema,
  taskSchema,
} from './validation'

describe('leadSchema', () => {
  const valid = {
    firstName: 'Maya',
    lastName: 'Chen',
    company: 'Orbit Labs',
    email: 'maya@orbitlabs.co',
    phone: '+1 555 0100',
    source: 'Website' as const,
    rating: 'warm' as const,
    estimatedValue: 5000,
    notes: '',
  }

  it('accepts a valid lead', () => {
    expect(leadSchema.safeParse(valid).success).toBe(true)
  })

  it('rejects an empty lead with field messages', () => {
    const result = leadSchema.safeParse({
      firstName: '',
      lastName: '',
      company: 'A',
      email: 'not-an-email',
      phone: '',
      source: 'Website',
      rating: 'warm',
      estimatedValue: Number.NaN,
      notes: '',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      const fields = result.error.issues.map((issue) => issue.path[0])
      expect(fields).toEqual(expect.arrayContaining(['firstName', 'lastName', 'company', 'email', 'estimatedValue']))
    }
  })

  it('rejects a negative estimated value', () => {
    expect(leadSchema.safeParse({ ...valid, estimatedValue: -10 }).success).toBe(false)
  })
})

describe('clientSchema', () => {
  const valid = {
    name: 'Lumen Skincare',
    industry: 'Beauty',
    contactName: 'Nora Blake',
    email: 'nora@lumen.co',
    phone: '',
    website: 'https://lumen.co',
    status: 'active' as const,
    accountManager: 'Jordan Lee',
    notes: '',
  }

  it('accepts a valid client', () => {
    expect(clientSchema.safeParse(valid).success).toBe(true)
  })

  it('allows an empty website and rejects a URL without protocol', () => {
    expect(clientSchema.safeParse({ ...valid, website: '' }).success).toBe(true)
    expect(clientSchema.safeParse({ ...valid, website: 'lumen.co' }).success).toBe(false)
  })
})

describe('invoiceSchema', () => {
  const valid = {
    client: 'Lumen Skincare',
    project: '',
    description: 'Website redesign',
    quantity: 2,
    unitPrice: 1200,
    taxRate: 10,
    issueDate: '2026-03-01',
    dueDate: '2026-03-15',
    notes: '',
  }

  it('accepts a valid invoice', () => {
    expect(invoiceSchema.safeParse(valid).success).toBe(true)
  })

  it('rejects a due date before the issue date', () => {
    const result = invoiceSchema.safeParse({ ...valid, dueDate: '2026-02-01' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(['dueDate'])
      expect(result.error.issues[0]?.message).toMatch(/on or after/i)
    }
  })

  it('rejects zero quantity and missing description', () => {
    expect(invoiceSchema.safeParse({ ...valid, quantity: 0 }).success).toBe(false)
    expect(invoiceSchema.safeParse({ ...valid, description: '' }).success).toBe(false)
  })
})

describe('paymentSchema, expenseSchema, taskSchema, organizationSchema', () => {
  it('validates a payment', () => {
    expect(paymentSchema.safeParse({ amount: 250, method: 'Card', date: '2026-03-02' }).success).toBe(true)
    expect(paymentSchema.safeParse({ amount: 0, method: 'Card', date: '2026-03-02' }).success).toBe(false)
    expect(paymentSchema.safeParse({ amount: 250, method: 'Cash', date: '02-03-2026' }).success).toBe(false)
  })

  it('validates an expense', () => {
    const base = { merchant: 'Figma', category: 'Software', amount: 45, date: '2026-03-02', client: '', notes: '' }
    expect(expenseSchema.safeParse(base).success).toBe(true)
    expect(expenseSchema.safeParse({ ...base, amount: -1 }).success).toBe(false)
    expect(expenseSchema.safeParse({ ...base, category: 'Unknown' }).success).toBe(false)
  })

  it('validates a task', () => {
    const base = {
      title: 'Write brief',
      project: 'Website redesign',
      assignee: 'Maya Patel',
      priority: 'high',
      status: 'todo',
      dueDate: '2026-03-10',
      description: '',
    }
    expect(taskSchema.safeParse(base).success).toBe(true)
    expect(taskSchema.safeParse({ ...base, title: 'ab' }).success).toBe(false)
    expect(taskSchema.safeParse({ ...base, project: '' }).success).toBe(false)
  })

  it('validates organization prefixes', () => {
    const base = {
      name: 'Northstar Growth',
      email: 'hello@northstar.co',
      currency: 'USD',
      timezone: 'UTC',
      invoicePrefix: 'INV',
      proposalPrefix: 'PROP',
    }
    expect(organizationSchema.safeParse(base).success).toBe(true)
    expect(organizationSchema.safeParse({ ...base, invoicePrefix: 'inv' }).success).toBe(false)
    expect(organizationSchema.safeParse({ ...base, proposalPrefix: 'A' }).success).toBe(false)
  })
})
