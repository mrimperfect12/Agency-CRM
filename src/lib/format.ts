export interface CurrencyOptions {
  compact?: boolean
  currency?: string
  decimals?: number
}

/** Format a number as currency, for example $12,500 or $12.5K. */
export function formatCurrency(value: number, options: CurrencyOptions = {}) {
  const { compact = false, currency = 'INR', decimals } = options
  const fractionDigits = decimals ?? (compact ? 1 : Number.isInteger(value) ? 0 : 2)
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    notation: compact ? 'compact' : 'standard',
    minimumFractionDigits: compact ? 0 : fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value)
}

/** Format a number with thousands separators. */
export function formatNumber(value: number, compact = false) {
  return new Intl.NumberFormat('en-IN', {
    notation: compact ? 'compact' : 'standard',
    maximumFractionDigits: compact ? 1 : 0,
  }).format(value)
}

/** Format a percent value. Input 24.6 becomes "24.6%". */
export function formatPercent(value: number, decimals = 1, signed = false) {
  const sign = signed && value > 0 ? '+' : ''
  return `${sign}${value.toFixed(decimals)}%`
}

/** Format hours, for example 32.5h. */
export function formatHours(value: number) {
  return `${Number.isInteger(value) ? value : value.toFixed(1)}h`
}

/** Get up to two initials from a name. */
export function initials(name: string) {
  const parts = name
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

/** Add a plural suffix when needed. */
export function pluralize(count: number, singular: string, plural?: string) {
  return count === 1 ? singular : (plural ?? `${singular}s`)
}
