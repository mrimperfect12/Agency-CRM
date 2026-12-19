import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Layers, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { formatCurrency } from '@/lib/format'
import { useNewParam } from '@/hooks/use-new-param'
import { servicesApi } from '@/services'
import type { Service } from '@/types/models'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { MetricCard } from '@/components/shared/metric-card'
import { PageHeader } from '@/components/shared/page-header'
import { SearchInput } from '@/components/shared/search-input'
import { StatusBadge } from '@/components/shared/status-badge'
import { ServiceDialog } from './ServiceDialog'

const BILLING_LABEL: Record<Service['billingType'], string> = {
  one_time: 'One-time',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
}

const BILLING_SUFFIX: Record<Service['billingType'], string> = {
  one_time: '',
  monthly: '/mo',
  quarterly: '/qtr',
  yearly: '/yr',
}

export function ServiceCatalogPage() {
  const queryClient = useQueryClient()
  const [dialogOpen, setDialogOpen] = useNewParam()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [billing, setBilling] = useState<'all' | Service['billingType']>('all')

  const { data: services = [], isPending, isError, refetch } = useQuery({ queryKey: ['services'], queryFn: servicesApi.list })

  const toggleActive = useMutation({
    mutationFn: (id: string) => servicesApi.toggleActive(id),
    onSuccess: (service) => {
      queryClient.invalidateQueries({ queryKey: ['services'] })
      if (service) toast.success(`“${service.name}” is now ${service.active ? 'active' : 'inactive'}.`)
    },
    onError: () => toast.error('Could not update the service.'),
  })

  const categories = useMemo(() => Array.from(new Set(services.map((service) => service.category))).sort(), [services])

  const stats = useMemo(() => {
    const active = services.filter((service) => service.active)
    return {
      total: services.length,
      active: active.length,
      avgPrice: services.length === 0 ? 0 : services.reduce((sum, service) => sum + service.price, 0) / services.length,
      categories: categories.length,
    }
  }, [categories.length, services])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return services.filter((service) => {
      if (category !== 'all' && service.category !== category) return false
      if (billing !== 'all' && service.billingType !== billing) return false
      if (q && !`${service.name} ${service.category} ${service.description}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [billing, category, search, services])

  const hasFilters = Boolean(search) || category !== 'all' || billing !== 'all'
  const clearFilters = () => { setSearch(''); setCategory('all'); setBilling('all') }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Service Catalog"
        description="The services the agency sells, with pricing and billing type. Use them in packages and proposals."
        actions={
          <Button onClick={() => setDialogOpen(true)}>
            <Plus aria-hidden="true" />
            New service
          </Button>
        }
      />

      {isError ? (
        <ErrorState description="The service catalog could not be loaded." onRetry={() => refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard compact label="Services" value={String(stats.total)} icon={Layers} hint={`${stats.categories} categories`} loading={isPending} />
            <MetricCard compact label="Active services" value={String(stats.active)} icon={Layers} hint="Available to sell" loading={isPending} />
            <MetricCard compact label="Inactive services" value={String(stats.total - stats.active)} icon={Layers} hint="Hidden from new work" loading={isPending} />
            <MetricCard compact label="Average price" value={formatCurrency(stats.avgPrice)} icon={Layers} hint="Across all services" loading={isPending} />
          </div>

          <div className="surface flex flex-col gap-2 rounded-2xl p-2.5 sm:flex-row sm:items-center">
            <SearchInput value={search} onChange={setSearch} placeholder="Search services…" className="w-full sm:max-w-xs" />
            <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:justify-end">
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger aria-label="Filter by category" className="w-full sm:w-40"><SelectValue placeholder="Category" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All categories</SelectItem>
                  {categories.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={billing} onValueChange={(value) => setBilling(value as typeof billing)}>
                <SelectTrigger aria-label="Filter by billing type" className="w-full sm:w-40"><SelectValue placeholder="Billing" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All billing</SelectItem>
                  {(Object.keys(BILLING_LABEL) as Service['billingType'][]).map((type) => (
                    <SelectItem key={type} value={type}>{BILLING_LABEL[type]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {isPending && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => <Skeleton key={index} className="h-52 rounded-2xl" />)}
            </div>
          )}

          {!isPending && filtered.length === 0 && (
            <div className="surface rounded-2xl">
              <EmptyState
                icon={Layers}
                title={hasFilters ? 'No services match your filters' : 'No services yet'}
                description={hasFilters ? 'Try a different search or filter.' : 'Add the first service to build your catalog.'}
                action={hasFilters ? <Button variant="outline" size="sm" onClick={clearFilters}>Clear filters</Button> : <Button size="sm" onClick={() => setDialogOpen(true)}><Plus aria-hidden="true" />New service</Button>}
              />
            </div>
          )}

          {!isPending && filtered.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((service) => (
                <article key={service.id} className="surface flex min-w-0 flex-col rounded-2xl p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-[15px] font-semibold tracking-tight text-foreground">{service.name}</h2>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <Badge tone="neutral">{service.category}</Badge>
                        <StatusBadge status={service.billingType} label={BILLING_LABEL[service.billingType]} dot={false} />
                      </div>
                    </div>
                    <Switch
                      checked={service.active}
                      onCheckedChange={() => toggleActive.mutate(service.id)}
                      disabled={toggleActive.isPending}
                      aria-label={`Active status for ${service.name}`}
                    />
                  </div>

                  <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">{service.description}</p>

                  <div className="mt-4 flex items-end justify-between gap-2 border-t border-border/60 pt-3">
                    <p className="text-xl font-semibold tracking-tight tabular-nums">
                      {formatCurrency(service.price)}
                      <span className="ml-0.5 text-xs font-normal text-muted-foreground">{BILLING_SUFFIX[service.billingType]}</span>
                    </p>
                    <span className="text-xs text-muted-foreground">{service.active ? 'Active' : 'Inactive'}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      <ServiceDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  )
}
