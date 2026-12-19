export type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'violet'

const tonemap: Record<string, Tone> = {
  // generic
  active: 'success',
  inactive: 'neutral',
  archived: 'neutral',
  draft: 'neutral',
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
  completed: 'success',
  cancelled: 'neutral',
  scheduled: 'info',
  paused: 'warning',
  review: 'info',
  'on hold': 'warning',
  on_hold: 'warning',
  planning: 'info',
  planned: 'info',
  failed: 'danger',
  // leads
  new: 'info',
  contacted: 'violet',
  qualified: 'primary',
  proposal: 'primary',
  negotiation: 'warning',
  won: 'success',
  lost: 'danger',
  converted: 'success',
  // ratings
  hot: 'danger',
  warm: 'warning',
  cold: 'info',
  // tasks
  todo: 'neutral',
  'in progress': 'info',
  in_progress: 'info',
  'in review': 'violet',
  in_review: 'violet',
  done: 'success',
  // priority
  low: 'neutral',
  medium: 'info',
  high: 'warning',
  urgent: 'danger',
  // invoices
  sent: 'info',
  viewed: 'info',
  partial: 'warning',
  paid: 'success',
  overdue: 'danger',
  void: 'neutral',
  // proposals
  accepted: 'success',
  expired: 'neutral',
  // people / health
  away: 'warning',
  invited: 'info',
  good: 'success',
  at_risk: 'warning',
  'at risk': 'warning',
  // visibility
  internal: 'neutral',
  client: 'primary',
  // content / social
  idea: 'neutral',
  published: 'success',
  // subscription / billing
  monthly: 'info',
  quarterly: 'violet',
  yearly: 'primary',
  one_time: 'neutral',
  open: 'info',
  resolved: 'success',
}

export function statusTone(status: string): Tone {
  return tonemap[status.toLowerCase()] ?? 'neutral'
}

export function humanizeStatus(status: string): string {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

export const TONE_CHIP: Record<Tone, string> = {
  neutral: 'bg-muted text-muted-foreground border-border',
  primary: 'bg-primary/10 text-primary border-primary/20',
  success: 'bg-success/10 text-success border-success/25',
  warning: 'bg-warning/10 text-warning border-warning/25',
  danger: 'bg-destructive/10 text-destructive border-destructive/25',
  info: 'bg-info/10 text-info border-info/25',
  violet: 'bg-violet-500/10 text-violet-700 border-violet-500/25 dark:text-violet-300',
}

export const TONE_DOT: Record<Tone, string> = {
  neutral: 'bg-muted-foreground',
  primary: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-destructive',
  info: 'bg-info',
  violet: 'bg-violet-500',
}

export const TONE_BAR: Record<Tone, string> = {
  neutral: 'bg-muted-foreground/60',
  primary: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-destructive',
  info: 'bg-info',
  violet: 'bg-violet-500',
}
