import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  Building2,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  CreditCard,
  FileText,
  Files,
  FolderKanban,
  Gauge,
  Kanban,
  Layers,
  LayoutDashboard,
  ListChecks,
  ListTodo,
  Megaphone,
  MessageSquareQuote,
  Package,
  PieChart,
  ReceiptText,
  Repeat,
  Search,
  Settings,
  Share2,
  UserCheck,
  UserPlus,
  Users,
  UsersRound,
  UserX,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  label: string
  to: string
  icon: LucideIcon
  keywords?: string
}

export interface NavGroup {
  id: string
  label: string
  items: NavItem[]
}

export const navGroups: NavGroup[] = [
  {
    id: 'overview',
    label: 'Overview',
    items: [{ label: 'Dashboard', to: '/app/dashboard', icon: LayoutDashboard, keywords: 'home overview kpi' }],
  },
  {
    id: 'sales',
    label: 'Sales',
    items: [
      { label: 'Sales Dashboard', to: '/app/sales/dashboard', icon: BarChart3, keywords: 'revenue target' },
      { label: 'Leads', to: '/app/sales/leads', icon: UserPlus, keywords: 'prospects' },
      { label: 'Pipeline', to: '/app/sales/pipeline', icon: Kanban, keywords: 'deals board stages' },
      { label: 'Follow-ups', to: '/app/sales/follow-ups', icon: ListTodo, keywords: 'reminders tasks' },
      { label: 'Meetings', to: '/app/sales/meetings', icon: CalendarClock, keywords: 'calls appointments' },
      { label: 'Proposals', to: '/app/sales/proposals', icon: FileText, keywords: 'quotes offers' },
    ],
  },
  {
    id: 'clients',
    label: 'Clients',
    items: [
      { label: 'All Clients', to: '/app/clients/all', icon: Users, keywords: 'customers accounts' },
      { label: 'Active Clients', to: '/app/clients/active', icon: UserCheck, keywords: 'customers' },
      { label: 'Inactive Clients', to: '/app/clients/inactive', icon: UserX, keywords: 'churned customers' },
      { label: 'Client Feedback', to: '/app/clients/feedback', icon: MessageSquareQuote, keywords: 'reviews ratings' },
    ],
  },
  {
    id: 'operations',
    label: 'Operations',
    items: [
      { label: 'Projects', to: '/app/operations/projects', icon: FolderKanban, keywords: 'delivery' },
      { label: 'Tasks', to: '/app/operations/tasks', icon: ListChecks, keywords: 'todo board' },
      { label: 'Calendar', to: '/app/operations/calendar', icon: CalendarDays, keywords: 'schedule events' },
      { label: 'Documents', to: '/app/operations/documents', icon: Files, keywords: 'files storage' },
    ],
  },
  {
    id: 'services',
    label: 'Services',
    items: [
      { label: 'Service Catalog', to: '/app/services/catalog', icon: Layers, keywords: 'offerings' },
      { label: 'Packages', to: '/app/services/packages', icon: Package, keywords: 'bundles' },
      { label: 'Subscriptions', to: '/app/services/subscriptions', icon: Repeat, keywords: 'recurring plans' },
    ],
  },
  {
    id: 'marketing',
    label: 'Marketing',
    items: [
      { label: 'SEO', to: '/app/marketing/seo', icon: Search, keywords: 'search keywords rankings' },
      { label: 'Social Media', to: '/app/marketing/social', icon: Share2, keywords: 'posts instagram linkedin' },
      { label: 'Advertising', to: '/app/marketing/advertising', icon: Megaphone, keywords: 'ads campaigns' },
      { label: 'Content Calendar', to: '/app/marketing/content', icon: CalendarRange, keywords: 'editorial blog' },
    ],
  },
  {
    id: 'finance',
    label: 'Finance',
    items: [
      { label: 'Finance Dashboard', to: '/app/finance/dashboard', icon: Wallet, keywords: 'cashflow money' },
      { label: 'Invoices', to: '/app/finance/invoices', icon: ReceiptText, keywords: 'billing' },
      { label: 'Transactions', to: '/app/finance/transactions', icon: ArrowLeftRight, keywords: 'ledger payments' },
      { label: 'Expenses', to: '/app/finance/expenses', icon: CreditCard, keywords: 'costs receipts' },
      { label: 'Reports', to: '/app/finance/reports', icon: PieChart, keywords: 'profit loss p&l' },
    ],
  },
  {
    id: 'team',
    label: 'Team',
    items: [
      { label: 'Employees', to: '/app/team/employees', icon: UsersRound, keywords: 'staff people' },
      { label: 'Departments', to: '/app/team/departments', icon: Building2, keywords: 'teams' },
      { label: 'Workload', to: '/app/team/workload', icon: Gauge, keywords: 'capacity utilization' },
    ],
  },
  {
    id: 'system',
    label: 'System',
    items: [
      { label: 'Notifications', to: '/app/system/notifications', icon: Bell, keywords: 'alerts inbox' },
      { label: 'Settings', to: '/app/system/settings', icon: Settings, keywords: 'preferences profile appearance' },
      { label: 'Accounts', to: '/app/system/accounts', icon: UsersRound, keywords: 'users roles permissions' },
    ],
  },
]

export const allNavItems: NavItem[] = navGroups.flatMap((group) => group.items)

export interface Breadcrumb {
  group: string
  label: string
}

/** Find group + label for a pathname. Returns null when nothing matches. */
export function findBreadcrumb(pathname: string): Breadcrumb | null {
  for (const group of navGroups) {
    const item = group.items.find((entry) => entry.to === pathname)
    if (item) return { group: group.label, label: item.label }
  }
  return null
}
