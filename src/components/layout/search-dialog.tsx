import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { FolderKanban, LayoutGrid, ReceiptText, Search, UserPlus, Users } from 'lucide-react'
import { allNavItems } from '@/config/nav'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { searchApi } from '@/services'
import type { SearchResult } from '@/types/models'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

const GROUP_ICON: Record<SearchResult['group'], typeof Search> = {
  Pages: LayoutGrid,
  Clients: Users,
  Leads: UserPlus,
  Projects: FolderKanban,
  Invoices: ReceiptText,
}

const GROUP_ORDER: SearchResult['group'][] = ['Pages', 'Clients', 'Leads', 'Projects', 'Invoices']

const QUICK_PATHS = [
  '/app/dashboard',
  '/app/sales/leads',
  '/app/sales/pipeline',
  '/app/clients/all',
  '/app/operations/projects',
  '/app/finance/invoices',
  '/app/team/employees',
]
const QUICK_LINKS = allNavItems.filter((item) => QUICK_PATHS.includes(item.to))

export interface SearchDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function SearchDialog({ open, onOpenChange }: SearchDialogProps) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const debounced = useDebouncedValue(query, 180)
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)

  useEffect(() => {
    if (!open) {
      setQuery('')
      setResults([])
      setActiveIndex(0)
      setLoading(false)
    }
  }, [open])

  useEffect(() => {
    if (!debounced.trim()) {
      setResults([])
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    searchApi.search(debounced).then((next) => {
      if (cancelled) return
      const sorted = [...next].sort(
        (a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group),
      )
      setResults(sorted)
      setActiveIndex(0)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [debounced])

  const trimmed = query.trim()

  const grouped = useMemo(() => {
    const map = new Map<SearchResult['group'], { item: SearchResult; index: number }[]>()
    let counter = 0
    for (const item of results) {
      const list = map.get(item.group) ?? []
      list.push({ item, index: counter })
      counter += 1
      map.set(item.group, list)
    }
    return Array.from(map.entries())
  }, [results])

  const go = (href: string) => {
    onOpenChange(false)
    navigate(href)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (results.length > 0) setActiveIndex((current) => (current + 1) % results.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (results.length > 0)
        setActiveIndex((current) => (current - 1 + results.length) % results.length)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const pick = results[activeIndex]
      if (pick) go(pick.href)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="max-w-xl gap-0 overflow-hidden p-0 sm:p-0">
        <DialogTitle className="sr-only">Search Agency OS</DialogTitle>
        <DialogDescription className="sr-only">
          Search pages, clients, leads, projects, and invoices. Use the arrow keys to move and Enter
          to open a result.
        </DialogDescription>

        <div className="flex items-center gap-2.5 border-b border-border/70 px-4">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search pages, clients, leads, projects…"
            aria-label="Search"
            role="combobox"
            aria-expanded="true"
            aria-controls="search-results"
            aria-autocomplete="list"
            aria-activedescendant={
              results[activeIndex] ? `search-option-${results[activeIndex].id}` : undefined
            }
            className="h-12 w-full min-w-0 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />
          <kbd className="hidden shrink-0 rounded-md border border-border bg-muted px-1.5 py-0.5 font-sans text-[10px] font-medium text-muted-foreground sm:inline">
            Esc
          </kbd>
        </div>

        <div
          id="search-results"
          role="listbox"
          aria-label="Search results"
          className="scrollbar-slim max-h-[min(56vh,420px)] overflow-y-auto p-2"
        >
          {!trimmed && (
            <div>
              <p className="px-2.5 pb-1.5 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Jump to
              </p>
              <div className="grid gap-0.5 sm:grid-cols-2">
                {QUICK_LINKS.map((item) => (
                  <button
                    key={item.to}
                    type="button"
                    onClick={() => go(item.to)}
                    className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                      <item.icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="truncate font-medium text-foreground">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {trimmed && loading && (
            <div className="space-y-3 p-2" aria-hidden="true">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="flex items-center gap-3">
                  <Skeleton className="size-8 rounded-lg" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-1/2" />
                    <Skeleton className="h-3 w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {trimmed && !loading && results.length === 0 && (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium text-foreground">No results for “{trimmed}”</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Try a page name, client, lead, project, or invoice number.
              </p>
            </div>
          )}

          {trimmed &&
            !loading &&
            grouped.map(([group, entries]) => {
              const GroupIcon = GROUP_ICON[group]
              return (
                <div key={group} className="mb-1 last:mb-0">
                  <p className="px-2.5 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {group}
                  </p>
                  {entries.map(({ item, index }) => (
                    <button
                      key={item.id}
                      id={`search-option-${item.id}`}
                      type="button"
                      role="option"
                      aria-selected={index === activeIndex}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => go(item.href)}
                      className={cn(
                        'flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        index === activeIndex ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60',
                      )}
                    >
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                        <GroupIcon className="size-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-foreground">{item.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">{item.subtitle}</span>
                      </span>
                      {index === activeIndex && (
                        <span className="hidden shrink-0 text-[10px] font-medium text-muted-foreground sm:inline">
                          Enter
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )
            })}
        </div>

        <div className="hidden items-center gap-3 border-t border-border/60 px-4 py-2 text-[11px] text-muted-foreground sm:flex">
          <span className="flex items-center gap-1">
            <kbd className="rounded border border-border bg-muted px-1 text-[10px]">↑</kbd>
            <kbd className="rounded border border-border bg-muted px-1 text-[10px]">↓</kbd>
            to move
          </span>
          <span className="flex items-center gap-1">
            <kbd className="rounded border border-border bg-muted px-1 text-[10px]">Enter</kbd>
            to open
          </span>
          <span className="ml-auto">Preview search</span>
        </div>
      </DialogContent>
    </Dialog>
  )
}
