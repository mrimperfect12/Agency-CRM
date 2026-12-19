import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/lib/auth'
import { portalApi } from '@/services'
import { PageHeader } from '@/components/shared/page-header'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { StatusBadge } from '@/components/shared/status-badge'
import { formatCurrency } from '@/lib/format'
import { formatDate } from '@/lib/dates'

export function PortalPage() {
  const { user } = useAuth()
  const orgId = user?.organizationId ?? null
  const clientId = user?.clientId ?? null

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['portal', orgId, clientId],
    queryFn: () => portalApi.get(orgId, clientId),
    enabled: Boolean(orgId && clientId),
  })

  if (!clientId) {
    return (
      <div className="space-y-6">
        <PageHeader title="Client portal" description="Your projects, invoices and proposals." />
        <div className="surface rounded-2xl p-6 text-sm text-muted-foreground">
          Sign in with a client account to see your portal.
        </div>
      </div>
    )
  }

  if (isError) return <ErrorState description="Portal data could not be loaded." onRetry={() => refetch()} />

  return (
    <div className="space-y-6">
      <PageHeader title="Client portal" description="Your projects, invoices and proposals." />

      <section className="space-y-3">
        <h2 className="text-base font-semibold">Projects</h2>
        {isPending && <div className="text-sm text-muted-foreground">Loading…</div>}
        {!isPending && (data?.projects.length ?? 0) === 0 && (
          <div className="surface rounded-2xl"><EmptyState title="No projects yet" description="Projects appear here when work starts." /></div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          {(data?.projects ?? []).map((p) => (
            <article key={p.id} className="surface rounded-2xl p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold">{p.name}</p>
                <StatusBadge status={p.status} />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{p.progress}% complete · due {formatDate(p.dueDate)}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold">Invoices</h2>
        {isPending && <div className="text-sm text-muted-foreground">Loading…</div>}
        {!isPending && (data?.invoices.length ?? 0) === 0 && (
          <div className="surface rounded-2xl"><EmptyState title="No invoices yet" description="Invoices appear here when issued." /></div>
        )}
        <div className="space-y-2">
          {(data?.invoices ?? []).map((inv) => (
            <article key={inv.id} className="surface flex items-center justify-between rounded-2xl p-4">
              <div>
                <p className="font-semibold">{inv.number}</p>
                <p className="text-xs text-muted-foreground">Issued {formatDate(inv.issuedAt)} · due {formatDate(inv.dueDate)}</p>
              </div>
              <div className="text-right">
                <p className="font-semibold tabular-nums">{formatCurrency(inv.total)}</p>
                <StatusBadge status={inv.status} />
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold">Proposals</h2>
        {isPending && <div className="text-sm text-muted-foreground">Loading…</div>}
        {!isPending && (data?.proposals.length ?? 0) === 0 && (
          <div className="surface rounded-2xl"><EmptyState title="No proposals yet" description="Proposals appear here when sent." /></div>
        )}
        <div className="space-y-2">
          {(data?.proposals ?? []).map((prop) => (
            <article key={prop.id} className="surface flex items-center justify-between rounded-2xl p-4">
              <div>
                <p className="font-semibold">{prop.title}</p>
                <p className="text-xs text-muted-foreground">{prop.number}</p>
              </div>
              <div className="text-right">
                <p className="font-semibold tabular-nums">{formatCurrency(prop.value)}</p>
                <StatusBadge status={prop.status} />
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}