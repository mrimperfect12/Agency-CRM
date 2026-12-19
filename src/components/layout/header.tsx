import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Bell,
  CalendarClock,
  ChevronDown,
  ChevronRight,
  CreditCard,
  ListChecks,
  Menu,
  Moon,
  Palette,
  PanelLeft,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  ReceiptText,
  Search,
  Settings,
  Sun,
  User,
  UserPlus,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { useTheme } from '@/app/theme-provider'
import { findBreadcrumb } from '@/config/nav'
import { CURRENT_USER } from '@/config/site'
import { useAuth } from '@/lib/auth'
import { formatRelative } from '@/lib/dates'
import { notificationsApi } from '@/services'
import type { NotificationItem } from '@/types/models'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Skeleton } from '@/components/ui/skeleton'
import { UserAvatar } from '@/components/shared/user-avatar'
import { SearchDialog } from './search-dialog'

const QUICK_ACTIONS = [
  { label: 'New lead', href: '/app/sales/leads?new=1', icon: UserPlus },
  { label: 'New client', href: '/app/clients/all?new=1', icon: Users },
  { label: 'New task', href: '/app/operations/tasks?new=1', icon: ListChecks },
  { label: 'New invoice', href: '/app/finance/invoices?new=1', icon: ReceiptText },
  { label: 'New expense', href: '/app/finance/expenses?new=1', icon: CreditCard },
]

function QuickActionsMenu() {
  const navigate = useNavigate()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Quick actions">
          <Plus />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel>Quick actions</DropdownMenuLabel>
        {QUICK_ACTIONS.map((action) => (
          <DropdownMenuItem key={action.href} onSelect={() => navigate(action.href)}>
            <action.icon aria-hidden="true" />
            {action.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

const NOTIFICATION_ICON: Record<NotificationItem['type'], typeof Bell> = {
  lead: UserPlus,
  task: ListChecks,
  invoice: ReceiptText,
  meeting: CalendarClock,
  approval: CreditCard,
  system: Bell,
}

function NotificationsMenu() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const { data: notifications, isPending } = useQuery({
    queryKey: ['notifications'],
    queryFn: notificationsApi.list,
  })
  const markAll = useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
      toast.success('All notifications marked as read.')
    },
  })

  const unread = notifications?.filter((item) => !item.read).length ?? 0

  const handleOpenItem = async (item: NotificationItem) => {
    setOpen(false)
    if (!item.read) {
      await notificationsApi.markRead(item.id)
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    }
    navigate(item.link ?? '/app/system/notifications')
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
        >
          <Bell />
          {unread > 0 && (
            <span
              className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-4 text-destructive-foreground"
              aria-hidden="true"
            >
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(360px,calc(100vw-1.5rem))] p-0">
        <div className="flex items-center justify-between gap-2 border-b border-border/60 px-4 py-3">
          <p className="text-sm font-semibold text-foreground">Notifications</p>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => markAll.mutate()}
            disabled={markAll.isPending || unread === 0}
          >
            Mark all read
          </Button>
        </div>
        <div className="scrollbar-slim max-h-[340px] overflow-y-auto p-1.5">
          {isPending && (
            <div className="space-y-3 p-2.5" aria-hidden="true">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="flex gap-2.5">
                  <Skeleton className="size-8 shrink-0 rounded-lg" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-2/3" />
                    <Skeleton className="h-3 w-full" />
                  </div>
                </div>
              ))}
            </div>
          )}
          {!isPending &&
            (notifications ?? []).slice(0, 5).map((item) => {
              const Icon = NOTIFICATION_ICON[item.type]
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleOpenItem(item)}
                  className="flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start justify-between gap-2">
                      <span className="truncate text-sm font-medium text-foreground">{item.title}</span>
                      {!item.read && (
                        <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                      )}
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-muted-foreground">
                      {item.body}
                    </span>
                    <span className="mt-1 block text-[11px] text-muted-foreground/80">
                      {formatRelative(item.createdAt)}
                    </span>
                  </span>
                </button>
              )
            })}
          {!isPending && (notifications?.length ?? 0) === 0 && (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">You are all caught up.</p>
          )}
        </div>
        <div className="border-t border-border/60 p-1.5">
          <Link
            to="/app/system/notifications"
            onClick={() => setOpen(false)}
            className="flex items-center justify-center rounded-lg px-3 py-2 text-sm font-medium text-primary transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            View all notifications
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  )
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  const next = resolvedTheme === 'dark' ? 'light' : 'dark'
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => setTheme(next)}
      aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      title={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      {resolvedTheme === 'dark' ? <Sun /> : <Moon />}
    </Button>
  )
}

function ProfileMenu() {
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const displayName = user?.fullName ?? CURRENT_USER.name
  const displayEmail = user?.email ?? CURRENT_USER.email
  const displayRole = user?.role ?? CURRENT_USER.role
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-2 rounded-lg px-1 py-1 transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="User menu"
        >
          <UserAvatar name={displayName} size="sm" />
          <span className="hidden min-w-0 text-left lg:block">
            <span className="block max-w-[9rem] truncate text-xs font-semibold leading-tight text-foreground">
              {displayName}
            </span>
            <span className="block text-[11px] leading-tight text-muted-foreground">
              {displayRole}
            </span>
          </span>
          <ChevronDown className="hidden size-3.5 text-muted-foreground lg:block" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="space-y-0.5">
          <span className="block text-sm font-semibold text-foreground">{displayName}</span>
          <span className="block text-xs font-normal text-muted-foreground">{displayEmail}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate('/app/system/settings?tab=profile')}>
          <User aria-hidden="true" />
          Profile
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => navigate('/app/system/settings?tab=appearance')}>
          <Palette aria-hidden="true" />
          Appearance
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => navigate('/app/system/settings')}>
          <Settings aria-hidden="true" />
          Settings
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={async () => {
            await signOut()
            navigate('/login')
          }}
        >
          <User aria-hidden="true" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export interface HeaderProps {
  isDesktop: boolean
  collapsed: boolean
  onToggleCollapse: () => void
  onOpenMobileNav: () => void
}

export function Header({ isDesktop, collapsed, onToggleCollapse, onOpenMobileNav }: HeaderProps) {
  const location = useLocation()
  const [searchOpen, setSearchOpen] = useState(false)
  const crumb = findBreadcrumb(location.pathname)
  const shortcutLabel =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <header className="glass sticky top-0 z-40 flex h-[60px] shrink-0 items-center gap-1 rounded-none border-x-0 border-t-0 px-3 sm:gap-1.5 sm:px-5">
      <Button
        variant="ghost"
        size="icon"
        className="md:hidden"
        onClick={onOpenMobileNav}
        aria-label="Open navigation"
      >
        <Menu />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="hidden md:inline-flex"
        onClick={onToggleCollapse}
        aria-label={
          isDesktop
            ? collapsed
              ? 'Expand sidebar'
              : 'Collapse sidebar'
            : 'Open navigation'
        }
        title={
          isDesktop ? (collapsed ? 'Expand sidebar' : 'Collapse sidebar') : 'Open navigation'
        }
      >
        {isDesktop ? collapsed ? <PanelLeftOpen /> : <PanelLeftClose /> : <PanelLeft />}
      </Button>

      <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-[13px] sm:flex" data-testid="breadcrumbs">
        <span className="truncate text-muted-foreground">{crumb?.group ?? 'Agency OS'}</span>
        <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/50" aria-hidden="true" />
        <span className="truncate font-medium tracking-[-0.01em] text-foreground" aria-current="page">
          {crumb?.label ?? 'Page'}
        </span>
      </nav>

      <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="hidden h-9 w-44 items-center gap-2 rounded-lg border border-border bg-card/70 px-3 text-[13px] text-muted-foreground shadow-[0_1px_2px_rgba(16,18,34,0.04)] transition-colors hover:bg-card hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex lg:w-64"
          aria-label="Search"
        >
          <Search className="size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate text-left">Search…</span>
          <kbd className="shrink-0 rounded-[6px] border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-wide text-muted-foreground">
            {shortcutLabel}
          </kbd>
        </button>
        <Button
          variant="ghost"
          size="icon"
          className="sm:hidden"
          onClick={() => setSearchOpen(true)}
          aria-label="Search"
        >
          <Search />
        </Button>
        <QuickActionsMenu />
        <NotificationsMenu />
        <ThemeToggle />
        <ProfileMenu />
      </div>

      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </header>
  )
}
