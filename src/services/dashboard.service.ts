import type { DashboardData, KpiValue } from '@/types/models'
import { respond } from './http'

const zeroKpi: KpiValue = { value: 0, delta: 0, trend: [] }

export const dashboardApi = {
  get: (): Promise<DashboardData> =>
    respond({
      totalRevenue: zeroKpi,
      mrr: zeroKpi,
      totalClients: zeroKpi,
      activeProjects: zeroKpi,
      newLeads: zeroKpi,
      conversionRate: zeroKpi,
      pendingInvoices: zeroKpi,
      outstandingPayments: zeroKpi,
      revenueSeries: [],
      leadSeries: [],
      activities: [],
      upcomingTasks: [],
      upcomingMeetings: [],
    }),
}