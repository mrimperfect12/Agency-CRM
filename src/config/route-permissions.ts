export type RouteAccess =
  | { kind: 'any-internal' }
  | { kind: 'client-only' }
  | { kind: 'permission'; permission: string }
  | { kind: 'deny' }

const routeRules: Record<string, RouteAccess> = {
  '/app': { kind: 'any-internal' },
  '/app/sales': { kind: 'any-internal' },
  '/app/clients': { kind: 'any-internal' },
  '/app/operations': { kind: 'any-internal' },
  '/app/services': { kind: 'any-internal' },
  '/app/marketing': { kind: 'any-internal' },
  '/app/finance': { kind: 'any-internal' },
  '/app/team': { kind: 'any-internal' },
  '/app/system': { kind: 'any-internal' },
  '/app/dashboard': { kind: 'permission', permission: 'dashboard.view' },
  '/app/sales/dashboard': { kind: 'permission', permission: 'analytics.view' },
  '/app/sales/leads': { kind: 'permission', permission: 'leads.view' },
  '/app/sales/pipeline': { kind: 'permission', permission: 'pipeline.view' },
  '/app/sales/follow-ups': { kind: 'permission', permission: 'followups.view' },
  '/app/sales/meetings': { kind: 'permission', permission: 'meetings.view' },
  '/app/sales/proposals': { kind: 'permission', permission: 'proposals.view' },
  '/app/clients/all': { kind: 'permission', permission: 'clients.view' },
  '/app/clients/active': { kind: 'permission', permission: 'clients.view' },
  '/app/clients/inactive': { kind: 'permission', permission: 'clients.view' },
  '/app/clients/feedback': { kind: 'permission', permission: 'feedback.view' },
  '/app/operations/projects': { kind: 'permission', permission: 'projects.view' },
  '/app/operations/tasks': { kind: 'permission', permission: 'tasks.view' },
  '/app/operations/calendar': { kind: 'permission', permission: 'calendar.view' },
  '/app/operations/documents': { kind: 'permission', permission: 'documents.view' },
  '/app/services/catalog': { kind: 'permission', permission: 'services.view' },
  '/app/services/packages': { kind: 'permission', permission: 'services.view' },
  '/app/services/subscriptions': { kind: 'permission', permission: 'subscriptions.view' },
  '/app/marketing/seo': { kind: 'permission', permission: 'seo.view' },
  '/app/marketing/social': { kind: 'permission', permission: 'social.view' },
  '/app/marketing/advertising': { kind: 'permission', permission: 'ads.view' },
  '/app/marketing/content': { kind: 'permission', permission: 'content.view' },
  '/app/finance/dashboard': { kind: 'permission', permission: 'finance.view' },
  '/app/finance/invoices': { kind: 'permission', permission: 'invoices.view' },
  '/app/finance/transactions': { kind: 'permission', permission: 'transactions.view' },
  '/app/finance/expenses': { kind: 'permission', permission: 'expenses.view' },
  '/app/finance/reports': { kind: 'permission', permission: 'finance.reports.view' },
  '/app/team/employees': { kind: 'permission', permission: 'team.view' },
  '/app/team/departments': { kind: 'permission', permission: 'team.view' },
  '/app/team/workload': { kind: 'permission', permission: 'team.workload.view' },
  '/app/system/notifications': { kind: 'any-internal' },
  '/app/system/settings': { kind: 'any-internal' },
  '/app/system/accounts': { kind: 'permission', permission: 'team.roles.manage' },
  '/app/portal': { kind: 'client-only' },
}

export function permissionForPath(pathname: string): RouteAccess {
  const normalized = pathname.replace(/\/+$/, '') || '/'
  return routeRules[normalized] ?? { kind: 'deny' }
}

export function canAccessRoute(
  access: RouteAccess,
  role: string | null | undefined,
  hasPermission: (permission: string) => boolean,
): boolean {
  switch (access.kind) {
    case 'any-internal':
      return role !== 'client' && role !== null && role !== undefined
    case 'client-only':
      return role === 'client'
    case 'permission':
      return hasPermission(access.permission)
    default:
      return false
  }
}