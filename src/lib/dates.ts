import {
  differenceInCalendarDays,
  format,
  formatDistanceToNowStrict,
  isBefore,
  isToday,
  isTomorrow,
  isYesterday,
  parseISO,
  startOfDay,
} from 'date-fns'

export type DateInput = string | Date

export function toDate(value: DateInput): Date {
  return typeof value === 'string' ? parseISO(value) : value
}

export function formatDate(value: DateInput, pattern = 'MMM d, yyyy') {
  return format(toDate(value), pattern)
}

export function formatShortDate(value: DateInput) {
  return format(toDate(value), 'MMM d')
}

export function formatTime(value: DateInput) {
  return format(toDate(value), 'h:mm a')
}

export function formatDateTime(value: DateInput) {
  return format(toDate(value), 'MMM d, yyyy • h:mm a')
}

export function formatMonthYear(value: DateInput) {
  return format(toDate(value), 'MMMM yyyy')
}

/** "2 hours ago" or "in 3 days". */
export function formatRelative(value: DateInput) {
  return formatDistanceToNowStrict(toDate(value), { addSuffix: true })
}

/** Today / Tomorrow / Yesterday / "Mon, Dec 22". */
export function formatDayLabel(value: DateInput) {
  const date = toDate(value)
  if (isToday(date)) return 'Today'
  if (isTomorrow(date)) return 'Tomorrow'
  if (isYesterday(date)) return 'Yesterday'
  return format(date, 'EEE, MMM d')
}

/** Whole days from today (negative = past). */
export function daysFromToday(value: DateInput) {
  return differenceInCalendarDays(toDate(value), startOfDay(new Date()))
}

/** True when the day is before today. */
export function isPastDay(value: DateInput) {
  return isBefore(startOfDay(toDate(value)), startOfDay(new Date()))
}

/** ISO string for a date offset in days from now. */
export function isoDaysFromNow(days: number, hour = 10, minute = 0) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  date.setHours(hour, minute, 0, 0)
  return date.toISOString()
}
