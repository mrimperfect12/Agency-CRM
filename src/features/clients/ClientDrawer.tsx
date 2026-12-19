import { useQuery } from '@tanstack/react-query'
import { Building2, FolderKanban, Mail, MapPin, Phone, ReceiptText, Users } from 'lucide-react'
import { formatDate } from '@/lib/dates'
import { formatCurrency } from '@/lib/format'
import { financeApi, invoiceBalance, isReceivable, projectsApi } from '@/services'
import type { Client } from '@/types/models'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { DetailDrawer } from '@/components/shared/detail-drawer'
import { EmptyState } from '@/components/shared/empty-state'
import { StatusBadge } from '@/components/shared/status-badge'
import { UserAvatar } from '@/components/shared/user-avatar'

export interface ClientDrawerProps {
  client: Client | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ClientDrawer({ client, open, onOpenChange }: ClientDrawerProps) {
  const clientName = client?.name

  const { data: projects = [], isPending: projectsPending } = useQuery({
    queryKey: ['client-projects', clientName],
    queryFn: async () => (await projectsApi.list()).filter((project) => project.client === clientName),
    enabled: Boolean(clientName),
  })

  const { data: invoices = [], isPending: invoicesPending } = useQuery({
    queryKey: ['client-invoices', clientName],
    queryFn: async () => (await financeApi.invoices()).filter((invoice) => invoice.client === clientName),
    enabled: Boolean(clientName),
  })

  return (
    <DetailDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={client?.name ?? 'Client'}
      description={client ? `${client.industry} · ${client.location}` : undefined}
      width={520}
      footer={
        client ? (
          <Button variant="outline" asChild>
            <a href={`mailto:${client.email}`}><Mail aria-hidden="true" />Send email</a>
          </Button>
        ) : null
      }
    >
      {client && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={client.status} />
            {client.tags.map((tag) => <Badge key={tag} tone="primary">{tag}</Badge>)}
          </div>

          <Tabs defaultValue="overview">
            <TabsList aria-label="Client details">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="projects">Projects <span className="text-xs tabular-nums opacity-70">{projects.length}</span></TabsTrigger>
              <TabsTrigger value="finance">Finance <span className="text-xs tabular-nums opacity-70">{invoices.length}</span></TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-4">
              <dl className="glass-subtle grid grid-cols-1 gap-x-4 gap-y-3 rounded-xl p-4 text-sm sm:grid-cols-2">
                <div className="min-w-0">
                  <dt className="text-xs text-muted-foreground">Primary contact</dt>
                  <dd className="mt-0.5 flex items-center gap-1.5 font-medium"><Users className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />{client.contactName}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-xs text-muted-foreground">Email</dt>
                  <dd className="mt-1 flex min-w-0 items-center gap-1.5 font-medium"><Mail className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" /><a className="truncate hover:underline" href={`mailto:${client.email}`}>{client.email}</a></dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Phone</dt>
                  <dd className="mt-0.5 flex items-center gap-1.5 font-medium"><Phone className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />{client.phone}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-xs text-muted-foreground">Website</dt>
                  <dd className="mt-0.5 flex min-w-0 items-center gap-1.5 font-medium"><Building2 className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" /><span className="truncate">{client.website}</span></dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Monthly recurring revenue</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums">{formatCurrency(client.mrr)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Open balance</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums">{formatCurrency(client.openBalance)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Account manager</dt>
                  <dd className="mt-0.5 flex items-center gap-2 font-medium"><UserAvatar name={client.accountManager} size="xs" />{client.accountManager}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Client since</dt>
                  <dd className="mt-0.5 flex items-center gap-1.5 font-medium"><MapPin className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />{formatDate(client.since)}</dd>
                </div>
                {client.convertedFromLead && (
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-muted-foreground">Source lead (kept separate)</dt>
                    <dd className="mt-0.5 font-medium">{client.convertedFromLead} · converted {client.convertedAt ? formatDate(client.convertedAt) : '—'}</dd>
                  </div>
                )}
              </dl>

              {client.notes && (
                <section>
                  <h3 className="text-sm font-semibold">Internal notes</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{client.notes}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">Internal only. Never shown in the client portal.</p>
                </section>
              )}
            </TabsContent>

            <TabsContent value="projects" className="space-y-2.5">
              {projectsPending && <Skeleton className="h-20 rounded-xl" />}
              {!projectsPending && projects.length === 0 && (
                <EmptyState icon={FolderKanban} title="No projects yet" description="Projects for this client appear here." className="py-8" />
              )}
              {projects.map((project) => (
                <div key={project.id} className="glass-subtle rounded-xl p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-foreground">{project.name}</p>
                    <StatusBadge status={project.status} />
                  </div>
                  <div className="mt-2.5 flex items-center gap-2">
                    <Progress value={project.progress} className="h-1.5" />
                    <span className="w-9 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{project.progress}%</span>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">Due {formatDate(project.dueDate)} · {formatCurrency(project.budget)}</p>
                </div>
              ))}
            </TabsContent>

            <TabsContent value="finance" className="space-y-2.5">
              {invoicesPending && <Skeleton className="h-20 rounded-xl" />}
              {!invoicesPending && invoices.length === 0 && (
                <EmptyState icon={ReceiptText} title="No invoices yet" description="Invoices for this client appear here." className="py-8" />
              )}
              {invoices.map((invoice) => {
                const balance = invoiceBalance(invoice)
                return (
                  <div key={invoice.id} className="glass-subtle flex items-center justify-between gap-3 rounded-xl p-3.5">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">{invoice.number}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">Due {formatDate(invoice.dueDate)}</p>
                      {isReceivable(invoice) && balance > 0 && (
                        <p className="mt-0.5 text-xs text-muted-foreground">Balance {formatCurrency(balance)}</p>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <StatusBadge status={invoice.status} />
                      <span className="text-sm font-semibold tabular-nums">{formatCurrency(invoice.total)}</span>
                    </div>
                  </div>
                )
              })}
            </TabsContent>
          </Tabs>
        </div>
      )}
    </DetailDrawer>
  )
}
