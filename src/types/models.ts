export type ID = string

export type MemberRole =
  | 'Administrator'
  | 'Manager'
  | 'Sales Executive'
  | 'Developer'
  | 'Designer'
  | 'Marketing Executive'
  | 'Accountant'

export interface Employee {
  id: ID
  name: string
  email: string
  role: MemberRole
  jobTitle: string
  department: string
  status: 'active' | 'invited' | 'away'
  utilization: number
  openTasks: number
  capacityHours: number
  billableHours: number
  joinedAt: string
  skills: string[]
}

export type LeadStatus =
  | 'new'
  | 'contacted'
  | 'qualified'
  | 'proposal'
  | 'negotiation'
  | 'won'
  | 'lost'
  | 'converted'

export type LeadSource = 'Referral' | 'Website' | 'Social' | 'Ads' | 'Cold outreach' | 'Event' | 'Other'

export interface Lead {
  id: ID
  name: string
  company: string
  email: string
  phone: string
  source: LeadSource
  status: LeadStatus
  rating: 'hot' | 'warm' | 'cold'
  estimatedValue: number
  owner: string
  createdAt: string
  lastActivityAt: string
  convertedAt?: string
  notes: string
}

export interface LeadActivity {
  id: ID
  type: 'note' | 'call' | 'email' | 'meeting' | 'status'
  title: string
  detail?: string
  at: string
  by: string
}

export interface FollowUp {
  id: ID
  title: string
  relatedType: 'lead' | 'client'
  relatedName: string
  channel: 'call' | 'email' | 'meeting' | 'task'
  dueAt: string
  status: 'pending' | 'done'
  owner: string
  notes?: string
  completedAt?: string
}

export interface Meeting {
  id: ID
  title: string
  company: string
  startsAt: string
  durationMin: number
  type: 'video' | 'in_person' | 'phone'
  location: string
  status: 'scheduled' | 'completed' | 'cancelled'
  attendees: string[]
  agenda: string
  notes?: string
}

export interface PipelineStage {
  id: ID
  name: string
  tone: 'info' | 'primary' | 'violet' | 'warning' | 'success' | 'danger'
  probability: number
  /** True for closed stages (Won, Lost). Not shown in the open pipeline totals. */
  isTerminal?: boolean
}

export interface Deal {
  id: ID
  title: string
  client: string
  value: number
  stageId: ID
  owner: string
  expectedCloseAt: string
  createdAt: string
  nextStep: string
}

export interface Proposal {
  id: ID
  number: string
  title: string
  client: string
  value: number
  status: 'draft' | 'sent' | 'accepted' | 'rejected' | 'expired'
  issuedAt: string
  validUntil: string
  owner: string
  notes: string
  items: { description: string; qty: number; unitPrice: number }[]
}

export interface Client {
  id: ID
  name: string
  industry: string
  contactName: string
  email: string
  phone: string
  website: string
  status: 'active' | 'inactive'
  accountManager: string
  mrr: number
  projectsCount: number
  openBalance: number
  since: string
  location: string
  tags: string[]
  notes: string
  convertedFromLead?: string
  convertedAt?: string
}

export interface Feedback {
  id: ID
  client: string
  project: string
  rating: 1 | 2 | 3 | 4 | 5
  category: 'General' | 'Project' | 'Service' | 'Support' | 'Billing'
  content: string
  submittedBy: string
  createdAt: string
}

export interface Project {
  id: ID
  name: string
  client: string
  status: 'planning' | 'active' | 'on_hold' | 'review' | 'completed'
  priority: 'low' | 'medium' | 'high' | 'urgent'
  progress: number
  startDate: string
  dueDate: string
  budget: number
  manager: string
  team: string[]
  description: string
  milestones: { name: string; dueDate: string; done: boolean }[]
}

export interface Task {
  id: ID
  title: string
  project: string
  client: string
  assignee: string
  priority: 'low' | 'medium' | 'high' | 'urgent'
  status: 'todo' | 'in_progress' | 'in_review' | 'done'
  dueDate: string
  description: string
  tags: string[]
}

export interface DocumentItem {
  id: ID
  name: string
  fileType: 'pdf' | 'doc' | 'sheet' | 'image' | 'zip' | 'figma' | 'slides'
  folder: string
  client: string
  project: string
  size: string
  visibility: 'internal' | 'client'
  uploadedBy: string
  updatedAt: string
}

export interface Service {
  id: ID
  name: string
  category: string
  description: string
  billingType: 'one_time' | 'monthly' | 'quarterly' | 'yearly'
  price: number
  active: boolean
}

export interface PackagePlan {
  id: ID
  name: string
  description: string
  price: number
  billingType: 'monthly' | 'quarterly' | 'yearly'
  services: string[]
  popular: boolean
  active: boolean
}

export interface Subscription {
  id: ID
  client: string
  plan: string
  status: 'active' | 'paused' | 'cancelled'
  billingCycle: 'monthly' | 'quarterly' | 'yearly'
  amount: number
  nextBillingDate: string
  startedAt: string
}

export interface Campaign {
  id: ID
  name: string
  client: string
  platform: 'Google Ads' | 'Meta' | 'LinkedIn' | 'TikTok'
  channel: 'ads' | 'social' | 'seo' | 'content' | 'email'
  status: 'active' | 'paused' | 'completed' | 'planned'
  budget: number
  spend: number
  leads: number
  conversions: number
  revenue: number
  startDate: string
  endDate: string
  owner: string
}

export interface SeoProject {
  id: ID
  client: string
  domain: string
  keywords: number
  avgPosition: number
  top3: number
  traffic: number
  status: 'active' | 'paused'
  owner: string
}

export interface Keyword {
  id: ID
  keyword: string
  project: string
  client: string
  position: number
  previousPosition: number
  volume: number
  difficulty: number
  url: string
}

export interface SocialAccount {
  id: ID
  client: string
  platform: 'Instagram' | 'LinkedIn' | 'X' | 'Facebook' | 'TikTok'
  handle: string
  followers: number
  engagementRate: number
  postsCount: number
}

export interface SocialPost {
  id: ID
  client: string
  platform: SocialAccount['platform']
  title: string
  status: 'published' | 'scheduled' | 'draft'
  publishedAt: string
  impressions: number
  likes: number
  comments: number
  shares: number
}

export interface ContentItem {
  id: ID
  title: string
  client: string
  type: 'Blog' | 'Social' | 'Email' | 'Video' | 'Ad'
  channel: string
  status: 'idea' | 'draft' | 'in_review' | 'approved' | 'scheduled' | 'published'
  plannedDate: string
  owner: string
  campaign: string
}

export interface InvoiceItem {
  description: string
  qty: number
  unitPrice: number
}

export interface Invoice {
  id: ID
  number: string
  client: string
  project: string
  status: 'draft' | 'sent' | 'partial' | 'paid' | 'overdue'
  issuedAt: string
  dueDate: string
  items: InvoiceItem[]
  subtotal: number
  taxRate: number
  taxAmount: number
  total: number
  amountPaid: number
  notes: string
}

export interface Payment {
  id: ID
  number: string
  client: string
  invoiceNumber: string
  method: 'Bank transfer' | 'Card' | 'Cash' | 'Check'
  amount: number
  date: string
  status: 'completed' | 'pending'
}

export interface Transaction {
  id: ID
  date: string
  type: 'income' | 'expense'
  category: string
  description: string
  client: string
  method: string
  amount: number
}

export interface Expense {
  id: ID
  merchant: string
  category: string
  amount: number
  date: string
  status: 'pending' | 'approved' | 'rejected'
  client: string
  project: string
  submittedBy: string
  notes: string
}

export interface NotificationItem {
  id: ID
  title: string
  body: string
  type: 'lead' | 'task' | 'invoice' | 'meeting' | 'approval' | 'system'
  createdAt: string
  read: boolean
  link?: string
}

export interface ActivityItem {
  id: ID
  actor: string
  action: string
  target: string
  type: 'lead' | 'client' | 'project' | 'finance' | 'task' | 'meeting'
  createdAt: string
}

export interface CalendarEvent {
  id: ID
  title: string
  date: string
  time: string
  type: 'meeting' | 'task' | 'milestone' | 'content' | 'deadline'
  location?: string
  client?: string
}

export interface MonthlyFinancePoint {
  month: string
  revenue: number
  expenses: number
  profit: number
}

export interface LeadAcquisitionPoint {
  month: string
  leads: number
  qualified: number
}

export interface KpiValue {
  value: number
  delta: number
  trend: number[]
}

export interface DashboardData {
  totalRevenue: KpiValue
  mrr: KpiValue
  totalClients: KpiValue
  activeProjects: KpiValue
  newLeads: KpiValue
  conversionRate: KpiValue
  pendingInvoices: KpiValue
  outstandingPayments: KpiValue
  revenueSeries: MonthlyFinancePoint[]
  leadSeries: LeadAcquisitionPoint[]
  activities: ActivityItem[]
  upcomingTasks: Task[]
  upcomingMeetings: Meeting[]
}

export interface SalesDashboardData {
  pipelineValue: KpiValue
  wonThisMonth: KpiValue
  winRate: KpiValue
  avgDealSize: KpiValue
  revenueVsTarget: { month: string; revenue: number; target: number }[]
  goal: { achieved: number; target: number; percent: number }
  stageBreakdown: { stage: string; value: number; count: number; tone: string }[]
  leaderboard: { name: string; role: string; won: number; target: number }[]
  heatmap: number[][]
  closingSoon: Deal[]
}

export interface FinanceDashboardData {
  revenue: KpiValue
  expenses: KpiValue
  netProfit: KpiValue
  receivables: KpiValue
  cashflow: MonthlyFinancePoint[]
  expenseBreakdown: { category: string; amount: number }[]
  revenueByClient: { client: string; amount: number }[]
  recentTransactions: Transaction[]
  invoiceSummary: { paid: number; partial: number; outstanding: number; overdue: number }
}

export interface AdSeriesPoint {
  week: string
  spend: number
  leads: number
  conversions: number
}

export interface SeoSeriesPoint {
  week: string
  position: number
  traffic: number
}

export interface SocialSeriesPoint {
  week: string
  reach: number
  engagement: number
}

export interface SearchResult {
  id: string
  title: string
  subtitle: string
  group: 'Pages' | 'Clients' | 'Leads' | 'Projects' | 'Invoices'
  href: string
}
