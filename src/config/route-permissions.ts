// Maps app route paths to the permission required to view them.
// `undefined` means any authenticated user may view the route.
export const routePermissions: Record<string, string | undefined> = {
  '/app/dashboard': 'dashboard.view',
  '/app/sales/dashboard': 'analytics.view',
  '/app/sales/leads': 'leads.view',
  '/app/sales/pipeline': 'pipeline.view',
  '/app/sales/follow-ups': 'followups.view',
  '/app/sales/meetings': 'meetings.view',
  '/app/sales/proposals': 'proposals.view',
  '/app/clients/all': 'clients.view',
  '/app/clients/active': 'clients.view',
  '/app/clients/inactive': 'clients.view',
  '/app/clients/feedback': 'feedback.view',
  '/app/operations/projects': 'projects.view',
  '/app/operations/tasks': 'tasks.view',
  '/app/operations/calendar': 'calendar.view',
  '/app/operations/documents': 'documents.view',
  '/app/services/catalog': 'services.view',
  '/app/services/packages': 'services.view',
  '/app/services/subscriptions': 'subscriptions.view',
  '/app/marketing/seo': 'seo.view',
  '/app/marketing/social': 'social.view',
  '/app/marketing/advertising': 'ads.view',
  '/app/marketing/content': 'content.view',
  '/app/finance/dashboard': 'finance.view',
  '/app/finance/invoices': 'invoices.view',
  '/app/finance/transactions': 'transactions.view',
  '/app/finance/expenses': 'expenses.view',
  '/app/finance/reports': 'finance.reports.view',
  '/app/team/employees': 'team.view',
  '/app/team/departments': 'team.view',
  '/app/team/workload': 'team.workload.view',
  '/app/system/notifications': undefined,
  '/app/system/settings': undefined,
  '/app/system/accounts': 'team.roles.manage',
}

export function permissionForPath(pathname: string): string | undefined {
  // Normalize trailing slashes and match exact paths.
  const normalized = pathname.replace(/\/+$/, '') || '/'
  return routePermissions[normalized]
}