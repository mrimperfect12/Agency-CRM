import { lazy } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppLayout } from './layouts/app-layout'
import { NotFoundPage } from './not-found-page'
import { ProtectedRoute } from '@/components/auth/protected-route'
import { ErrorBoundary } from '@/components/shared/error-boundary'

const LoginPage = lazy(() => import('@/features/auth/LoginPage').then((m) => ({ default: m.LoginPage })))
const ForgotPasswordPage = lazy(() => import('@/features/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })))
const ResetPasswordPage = lazy(() => import('@/features/auth/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })))
const AcceptInvitePage = lazy(() => import('@/features/auth/AcceptInvitePage').then((m) => ({ default: m.AcceptInvitePage })))
const AccountsPage = lazy(() => import('@/features/system/AccountsPage').then((m) => ({ default: m.AccountsPage })))
const PortalPage = lazy(() => import('@/features/portal/PortalPage').then((m) => ({ default: m.PortalPage })))

const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })))

const SalesDashboardPage = lazy(() => import('@/features/sales/SalesDashboardPage').then((m) => ({ default: m.SalesDashboardPage })))
const LeadsPage = lazy(() => import('@/features/sales/LeadsPage').then((m) => ({ default: m.LeadsPage })))
const PipelinePage = lazy(() => import('@/features/sales/PipelinePage').then((m) => ({ default: m.PipelinePage })))
const FollowUpsPage = lazy(() => import('@/features/sales/FollowUpsPage').then((m) => ({ default: m.FollowUpsPage })))
const MeetingsPage = lazy(() => import('@/features/sales/MeetingsPage').then((m) => ({ default: m.MeetingsPage })))
const ProposalsPage = lazy(() => import('@/features/sales/ProposalsPage').then((m) => ({ default: m.ProposalsPage })))

const ClientsPage = lazy(() => import('@/features/clients/ClientsPage').then((m) => ({ default: m.ClientsPage })))
const ClientFeedbackPage = lazy(() => import('@/features/clients/ClientFeedbackPage').then((m) => ({ default: m.ClientFeedbackPage })))

const ProjectsPage = lazy(() => import('@/features/operations/ProjectsPage').then((m) => ({ default: m.ProjectsPage })))
const TasksPage = lazy(() => import('@/features/operations/TasksPage').then((m) => ({ default: m.TasksPage })))
const CalendarPage = lazy(() => import('@/features/operations/CalendarPage').then((m) => ({ default: m.CalendarPage })))
const DocumentsPage = lazy(() => import('@/features/operations/DocumentsPage').then((m) => ({ default: m.DocumentsPage })))

const ServiceCatalogPage = lazy(() => import('@/features/services/ServiceCatalogPage').then((m) => ({ default: m.ServiceCatalogPage })))
const PackagesPage = lazy(() => import('@/features/services/PackagesPage').then((m) => ({ default: m.PackagesPage })))
const SubscriptionsPage = lazy(() => import('@/features/services/SubscriptionsPage').then((m) => ({ default: m.SubscriptionsPage })))

const SeoPage = lazy(() => import('@/features/marketing/SeoPage').then((m) => ({ default: m.SeoPage })))
const SocialPage = lazy(() => import('@/features/marketing/SocialPage').then((m) => ({ default: m.SocialPage })))
const AdvertisingPage = lazy(() => import('@/features/marketing/AdvertisingPage').then((m) => ({ default: m.AdvertisingPage })))
const ContentCalendarPage = lazy(() => import('@/features/marketing/ContentCalendarPage').then((m) => ({ default: m.ContentCalendarPage })))

const FinanceDashboardPage = lazy(() => import('@/features/finance/FinanceDashboardPage').then((m) => ({ default: m.FinanceDashboardPage })))
const InvoicesPage = lazy(() => import('@/features/finance/InvoicesPage').then((m) => ({ default: m.InvoicesPage })))
const TransactionsPage = lazy(() => import('@/features/finance/TransactionsPage').then((m) => ({ default: m.TransactionsPage })))
const ExpensesPage = lazy(() => import('@/features/finance/ExpensesPage').then((m) => ({ default: m.ExpensesPage })))
const ReportsPage = lazy(() => import('@/features/finance/ReportsPage').then((m) => ({ default: m.ReportsPage })))

const EmployeesPage = lazy(() => import('@/features/team/EmployeesPage').then((m) => ({ default: m.EmployeesPage })))
const DepartmentsPage = lazy(() => import('@/features/team/DepartmentsPage').then((m) => ({ default: m.DepartmentsPage })))
const WorkloadPage = lazy(() => import('@/features/team/WorkloadPage').then((m) => ({ default: m.WorkloadPage })))

const NotificationsPage = lazy(() => import('@/features/system/NotificationsPage').then((m) => ({ default: m.NotificationsPage })))
const SettingsPage = lazy(() => import('@/features/system/SettingsPage').then((m) => ({ default: m.SettingsPage })))

export const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/app/dashboard" replace /> },
  {
    path: '/app',
    errorElement: <ErrorBoundary />,
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <Navigate to="/app/dashboard" replace /> },

      { path: 'dashboard', element: <DashboardPage /> },

      { path: 'sales', element: <Navigate to="/app/sales/dashboard" replace /> },
      { path: 'sales/dashboard', element: <SalesDashboardPage /> },
      { path: 'sales/leads', element: <LeadsPage /> },
      { path: 'sales/pipeline', element: <PipelinePage /> },
      { path: 'sales/follow-ups', element: <FollowUpsPage /> },
      { path: 'sales/meetings', element: <MeetingsPage /> },
      { path: 'sales/proposals', element: <ProposalsPage /> },

      { path: 'clients', element: <Navigate to="/app/clients/all" replace /> },
      { path: 'clients/all', element: <ClientsPage mode="all" /> },
      { path: 'clients/active', element: <ClientsPage mode="active" /> },
      { path: 'clients/inactive', element: <ClientsPage mode="inactive" /> },
      { path: 'clients/feedback', element: <ClientFeedbackPage /> },

      { path: 'operations', element: <Navigate to="/app/operations/projects" replace /> },
      { path: 'operations/projects', element: <ProjectsPage /> },
      { path: 'operations/tasks', element: <TasksPage /> },
      { path: 'operations/calendar', element: <CalendarPage /> },
      { path: 'operations/documents', element: <DocumentsPage /> },

      { path: 'services', element: <Navigate to="/app/services/catalog" replace /> },
      { path: 'services/catalog', element: <ServiceCatalogPage /> },
      { path: 'services/packages', element: <PackagesPage /> },
      { path: 'services/subscriptions', element: <SubscriptionsPage /> },

      { path: 'marketing', element: <Navigate to="/app/marketing/seo" replace /> },
      { path: 'marketing/seo', element: <SeoPage /> },
      { path: 'marketing/social', element: <SocialPage /> },
      { path: 'marketing/advertising', element: <AdvertisingPage /> },
      { path: 'marketing/content', element: <ContentCalendarPage /> },

      { path: 'finance', element: <Navigate to="/app/finance/dashboard" replace /> },
      { path: 'finance/dashboard', element: <FinanceDashboardPage /> },
      { path: 'finance/invoices', element: <InvoicesPage /> },
      { path: 'finance/transactions', element: <TransactionsPage /> },
      { path: 'finance/expenses', element: <ExpensesPage /> },
      { path: 'finance/reports', element: <ReportsPage /> },

      { path: 'team', element: <Navigate to="/app/team/employees" replace /> },
      { path: 'team/employees', element: <EmployeesPage /> },
      { path: 'team/departments', element: <DepartmentsPage /> },
      { path: 'team/workload', element: <WorkloadPage /> },

      { path: 'system', element: <Navigate to="/app/system/notifications" replace /> },
      { path: 'system/notifications', element: <NotificationsPage /> },
      { path: 'system/settings', element: <SettingsPage /> },
      { path: 'system/accounts', element: <AccountsPage /> },
      { path: 'portal', element: <PortalPage /> },

      { path: '*', element: <NotFoundPage /> },
    ],
  },
  { path: '/login', element: <LoginPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  { path: '/accept-invite', element: <AcceptInvitePage /> },
  { path: '*', element: <NotFoundPage /> },
])
