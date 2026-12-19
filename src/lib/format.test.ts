import { describe, expect, it } from 'vitest'
import { formatCurrency, formatNumber, formatPercent, initials } from './format'
import { humanizeStatus, statusTone } from './status'

describe('format helpers', () => {
  it('formats currency in standard and compact forms', () => {
    expect(formatCurrency(12500)).toBe('₹12,500')
    expect(formatCurrency(125000, { compact: true })).toBe('₹1.3L')
  })

  it('formats numbers and percents', () => {
    expect(formatNumber(4200)).toBe('4,200')
    expect(formatNumber(4200, true)).toBe('4.2K')
    expect(formatPercent(24.63)).toBe('24.6%')
    expect(formatPercent(12.5, 1, true)).toBe('+12.5%')
  })

  it('derives initials', () => {
    expect(initials('Avery Morgan')).toBe('AM')
    expect(initials('northstar')).toBe('NO')
    expect(initials('  ')).toBe('?')
  })
})

describe('status helpers', () => {
  it('maps known statuses to tones', () => {
    expect(statusTone('won')).toBe('success')
    expect(statusTone('overdue')).toBe('danger')
    expect(statusTone('in_review')).toBe('violet')
    expect(statusTone('unknown-status')).toBe('neutral')
  })

  it('humanizes snake_case statuses', () => {
    expect(humanizeStatus('in_progress')).toBe('In Progress')
    expect(humanizeStatus('on_hold')).toBe('On Hold')
  })
})
