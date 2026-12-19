import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FileArchive, FileSpreadsheet, FileText, Files, Folder, Image as ImageIcon, PenTool, Presentation, Upload } from 'lucide-react'
import { formatRelative } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { documentsApi } from '@/services'
import type { DocumentItem } from '@/types/models'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DataTable, type Column } from '@/components/shared/data-table'
import { DetailDrawer } from '@/components/shared/detail-drawer'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { MetricCard } from '@/components/shared/metric-card'
import { PageHeader } from '@/components/shared/page-header'
import { SearchInput } from '@/components/shared/search-input'
import { StatusBadge } from '@/components/shared/status-badge'

const TYPE_LABEL: Record<DocumentItem['fileType'], string> = {
  pdf: 'PDF',
  doc: 'Document',
  sheet: 'Spreadsheet',
  image: 'Image',
  zip: 'Archive',
  figma: 'Figma',
  slides: 'Slides',
}

const TYPE_ICON: Record<DocumentItem['fileType'], typeof FileText> = {
  pdf: FileText,
  doc: FileText,
  sheet: FileSpreadsheet,
  image: ImageIcon,
  zip: FileArchive,
  figma: PenTool,
  slides: Presentation,
}

const TYPE_COLOR: Record<DocumentItem['fileType'], string> = {
  pdf: 'text-rose-500',
  doc: 'text-sky-500',
  sheet: 'text-emerald-500',
  image: 'text-violet-500',
  zip: 'text-amber-500',
  figma: 'text-fuchsia-500',
  slides: 'text-orange-500',
}

function sizeInMb(size: string) {
  const value = parseFloat(size)
  if (Number.isNaN(value)) return 0
  if (size.includes('KB')) return value / 1024
  if (size.includes('GB')) return value * 1024
  return value
}

function formatStorage(mb: number) {
  return mb >= 1024 ? `${(mb / 1024).toFixed(2)} GB` : `${mb.toFixed(1)} MB`
}

export function DocumentsPage() {
  const [folder, setFolder] = useState('all')
  const [search, setSearch] = useState('')
  const [fileType, setFileType] = useState<'all' | DocumentItem['fileType']>('all')
  const [visibility, setVisibility] = useState<'all' | DocumentItem['visibility']>('all')
  const [selected, setSelected] = useState<DocumentItem | null>(null)

  const { data: documents = [], isPending, isError, refetch } = useQuery({ queryKey: ['documents'], queryFn: documentsApi.list })

  const folders = useMemo(() => {
    const map = new Map<string, number>()
    for (const doc of documents) map.set(doc.folder, (map.get(doc.folder) ?? 0) + 1)
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]))
  }, [documents])

  const stats = useMemo(
    () => ({
      total: documents.length,
      storage: documents.reduce((sum, doc) => sum + sizeInMb(doc.size), 0),
      clientVisible: documents.filter((doc) => doc.visibility === 'client').length,
      internal: documents.filter((doc) => doc.visibility === 'internal').length,
    }),
    [documents],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return documents.filter((doc) => {
      if (folder !== 'all' && doc.folder !== folder) return false
      if (fileType !== 'all' && doc.fileType !== fileType) return false
      if (visibility !== 'all' && doc.visibility !== visibility) return false
      if (q && !`${doc.name} ${doc.client} ${doc.project} ${doc.uploadedBy}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [documents, fileType, folder, search, visibility])

  const hasFilters = Boolean(search) || folder !== 'all' || fileType !== 'all' || visibility !== 'all'
  const clearFilters = () => { setSearch(''); setFolder('all'); setFileType('all'); setVisibility('all') }

  const columns: Column<DocumentItem>[] = [
    {
      id: 'name',
      header: 'Document',
      sortValue: (doc) => doc.name.toLowerCase(),
      cell: (doc) => {
        const Icon = TYPE_ICON[doc.fileType]
        return (
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted/70"><Icon className={cn('size-4', TYPE_COLOR[doc.fileType])} aria-hidden="true" /></span>
            <div className="min-w-0">
              <p className="truncate font-medium text-foreground">{doc.name}</p>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{TYPE_LABEL[doc.fileType]} · {doc.size}</p>
            </div>
          </div>
        )
      },
    },
    {
      id: 'client',
      header: 'Client / Project',
      sortValue: (doc) => doc.client,
      cell: (doc) => (
        <div className="min-w-0">
          <p className="truncate text-sm text-foreground">{doc.client}</p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{doc.project}</p>
        </div>
      ),
    },
    {
      id: 'folder',
      header: 'Folder',
      sortValue: (doc) => doc.folder,
      cell: (doc) => <span className="whitespace-nowrap text-sm text-muted-foreground">{doc.folder}</span>,
    },
    {
      id: 'visibility',
      header: 'Visibility',
      sortValue: (doc) => doc.visibility,
      cell: (doc) => <StatusBadge status={doc.visibility} label={doc.visibility === 'client' ? 'Client visible' : 'Internal'} />,
    },
    {
      id: 'updated',
      header: 'Updated',
      sortValue: (doc) => new Date(doc.updatedAt).getTime(),
      cell: (doc) => (
        <div className="whitespace-nowrap">
          <p className="text-sm text-foreground">{formatRelative(doc.updatedAt)}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">by {doc.uploadedBy}</p>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Documents"
        description="Shared files for clients and projects, with clear control over what clients can see. Upload arrives in Phase 8."
        actions={
          <Button variant="outline" disabled title="Document upload arrives in Phase 8">
            <Upload aria-hidden="true" />
            Upload document
            <Badge tone="neutral">Phase 8</Badge>
          </Button>
        }
      />

      {isError ? (
        <ErrorState description="Documents could not be loaded." onRetry={() => refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard compact label="Documents" value={String(stats.total)} icon={Files} hint={`${folders.length} folders`} loading={isPending} />
            <MetricCard compact label="Storage used" value={formatStorage(stats.storage)} icon={Files} hint="Preview files only" loading={isPending} />
            <MetricCard compact label="Client visible" value={String(stats.clientVisible)} icon={Files} hint="Shown in the client portal" loading={isPending} />
            <MetricCard compact label="Internal only" value={String(stats.internal)} icon={Files} hint="Staff access only" loading={isPending} />
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            <aside className="surface h-fit min-w-0 rounded-2xl p-2.5 lg:col-span-3" aria-label="Folders">
              <h2 className="px-2 pb-1.5 pt-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Folders</h2>
              <div className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
                <button
                  type="button"
                  onClick={() => setFolder('all')}
                  aria-pressed={folder === 'all'}
                  className={cn('flex shrink-0 items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', folder === 'all' ? 'bg-primary/10 font-medium text-primary' : 'text-muted-foreground hover:bg-accent hover:text-foreground')}
                >
                  <span className="flex items-center gap-2"><Folder className="size-4" aria-hidden="true" />All documents</span>
                  <span className="text-xs tabular-nums">{documents.length}</span>
                </button>
                {folders.map(([name, count]) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setFolder(name)}
                    aria-pressed={folder === name}
                    className={cn('flex shrink-0 items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', folder === name ? 'bg-primary/10 font-medium text-primary' : 'text-muted-foreground hover:bg-accent hover:text-foreground')}
                  >
                    <span className="flex items-center gap-2 whitespace-nowrap"><Folder className="size-4" aria-hidden="true" />{name}</span>
                    <span className="text-xs tabular-nums">{count}</span>
                  </button>
                ))}
              </div>
            </aside>

            <div className="min-w-0 space-y-4 lg:col-span-9">
              <div className="surface grid gap-2 rounded-2xl p-2.5 sm:grid-cols-2 xl:grid-cols-4">
                <SearchInput value={search} onChange={setSearch} placeholder="Search documents…" className="w-full" />
                <Select value={fileType} onValueChange={(value) => setFileType(value as typeof fileType)}>
                  <SelectTrigger aria-label="Filter by file type" className="w-full"><SelectValue placeholder="File type" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All types</SelectItem>
                    {(Object.keys(TYPE_LABEL) as DocumentItem['fileType'][]).map((type) => (
                      <SelectItem key={type} value={type}>{TYPE_LABEL[type]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={visibility} onValueChange={(value) => setVisibility(value as typeof visibility)}>
                  <SelectTrigger aria-label="Filter by visibility" className="w-full"><SelectValue placeholder="Visibility" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All visibility</SelectItem>
                    <SelectItem value="client">Client visible</SelectItem>
                    <SelectItem value="internal">Internal</SelectItem>
                  </SelectContent>
                </Select>
                {hasFilters && (
                  <Button variant="ghost" size="sm" className="w-full" onClick={clearFilters}>Clear filters</Button>
                )}
              </div>

              <DataTable
                data={filtered}
                columns={columns}
                rowKey={(doc) => doc.id}
                loading={isPending}
                pageSize={8}
                countLabel="documents"
                ariaLabel="Documents table"
                onRowClick={setSelected}
                emptyState={
                  <EmptyState
                    icon={Files}
                    title="No documents match your filters"
                    description="Try a different folder, search, or filter."
                    action={<Button variant="outline" size="sm" onClick={clearFilters}>Clear filters</Button>}
                  />
                }
              />
            </div>
          </div>
        </>
      )}

      <DetailDrawer
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelected(null)}
        title={selected?.name ?? 'Document'}
        description={selected ? `${selected.folder} · ${selected.client}` : undefined}
        footer={
          selected ? (
            <Button variant="outline" disabled title="Downloads arrive in Phase 8">
              <Upload aria-hidden="true" className="rotate-180" />
              Download
              <Badge tone="neutral">Phase 8</Badge>
            </Button>
          ) : null
        }
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={selected.visibility} label={selected.visibility === 'client' ? 'Client visible' : 'Internal only'} />
              <StatusBadge status="draft" label={TYPE_LABEL[selected.fileType]} dot={false} />
            </div>

            <dl className="glass-subtle grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl p-4 text-sm">
              <div><dt className="text-xs text-muted-foreground">Client</dt><dd className="mt-0.5 font-medium">{selected.client}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Project</dt><dd className="mt-0.5 font-medium">{selected.project}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Folder</dt><dd className="mt-0.5 font-medium">{selected.folder}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Size</dt><dd className="mt-0.5 font-medium tabular-nums">{selected.size}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Uploaded by</dt><dd className="mt-0.5 font-medium">{selected.uploadedBy}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Last updated</dt><dd className="mt-0.5 font-medium">{formatRelative(selected.updatedAt)}</dd></div>
            </dl>

            <p className="rounded-xl border border-dashed border-border px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
              Uploading, versioning, and downloading files arrive in Phase 8 with secure file storage.
            </p>
          </div>
        )}
      </DetailDrawer>
    </div>
  )
}
