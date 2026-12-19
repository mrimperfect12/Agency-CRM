import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, Package as PackageIcon, Plus, Star } from 'lucide-react'
import { formatCurrency } from '@/lib/format'
import { cn } from '@/lib/utils'
import { packagesApi } from '@/services'
import type { PackagePlan } from '@/types/models'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { MetricCard } from '@/components/shared/metric-card'
import { PageHeader } from '@/components/shared/page-header'
import { StatusBadge } from '@/components/shared/status-badge'

const BILLING_SUFFIX: Record<PackagePlan['billingType'], string> = {
  monthly: '/mo',
  quarterly: '/qtr',
  yearly: '/yr',
}

const BILLING_LABEL: Record<PackagePlan['billingType'], string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
}

export function PackagesPage() {
  const { data: packages = [], isPending, isError, refetch } = useQuery({ queryKey: ['packages'], queryFn: packagesApi.list })

  const stats = useMemo(() => {
    const active = packages.filter((plan) => plan.active)
    return {
      total: packages.length,
      active: active.length,
      avgPrice: packages.length === 0 ? 0 : packages.reduce((sum, plan) => sum + plan.price, 0) / packages.length,
      popular: packages.find((plan) => plan.popular)?.name ?? '—',
    }
  }, [packages])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Packages"
        description="Bundles of services sold at a set price. Assigning packages to clients arrives in Phase 7."
        actions={
          <Button variant="outline" disabled title="Creating packages arrives in Phase 7">
            <Plus aria-hidden="true" />
            New package
            <Badge tone="neutral">Phase 7</Badge>
          </Button>
        }
      />

      {isError ? (
        <ErrorState description="Packages could not be loaded." onRetry={() => refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard compact label="Packages" value={String(stats.total)} icon={PackageIcon} hint={`${stats.active} active`} loading={isPending} />
            <MetricCard compact label="Most popular" value={stats.popular} icon={Star} hint="Top-selling package (preview)" loading={isPending} />
            <MetricCard compact label="Average price" value={formatCurrency(stats.avgPrice)} icon={PackageIcon} hint="Across all packages" loading={isPending} />
            <MetricCard compact label="Active subscriptions" value="8" icon={PackageIcon} hint="Clients on a package (preview)" loading={isPending} />
          </div>

          {isPending && (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => <Skeleton key={index} className="h-96 rounded-2xl" />)}
            </div>
          )}

          {!isPending && packages.length === 0 && (
            <div className="surface rounded-2xl">
              <EmptyState icon={PackageIcon} title="No packages yet" description="Service packages appear here." />
            </div>
          )}

          {!isPending && packages.length > 0 && (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {packages.map((plan) => (
                <article
                  key={plan.id}
                  className={cn(
                    'surface relative flex min-w-0 flex-col rounded-2xl p-5',
                    plan.popular && 'ring-2 ring-primary/45',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold tracking-tight text-foreground">{plan.name}</h2>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{plan.description}</p>
                    </div>
                    {plan.popular && (
                      <Badge tone="primary" className="shrink-0 gap-1">
                        <Star className="size-3 fill-current" aria-hidden="true" />
                        Most popular
                      </Badge>
                    )}
                  </div>

                  <p className="mt-5 text-3xl font-semibold tracking-tight tabular-nums">
                    {formatCurrency(plan.price)}
                    <span className="ml-1 text-sm font-normal text-muted-foreground">{BILLING_SUFFIX[plan.billingType]}</span>
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={plan.billingType} label={BILLING_LABEL[plan.billingType]} dot={false} />
                    <StatusBadge status={plan.active ? 'active' : 'inactive'} label={plan.active ? 'Active' : 'Inactive'} />
                  </div>

                  <div className="my-4 h-px bg-border/60" aria-hidden="true" />

                  <div className="flex-1">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Includes</h3>
                    <ul className="mt-2.5 space-y-2">
                      {plan.services.map((service) => (
                        <li key={service} className="flex items-start gap-2 text-sm text-foreground">
                          <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                          <span>{service}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              ))}
            </div>
          )}

          <p className="rounded-xl border border-dashed border-border px-4 py-3 text-xs leading-relaxed text-muted-foreground">
            Assigning packages to clients, custom pricing, and package editing arrive in Phase 7 with subscriptions and billing.
          </p>
        </>
      )}
    </div>
  )
}
