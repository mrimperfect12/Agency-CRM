import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { startOfDay } from 'date-fns'
import { ChevronDown, CircleDot, Sparkles } from 'lucide-react'
import { navGroups, type NavItem } from '@/config/nav'
import { routePermissions as routePermissionMap } from '@/config/route-permissions'
import { PREVIEW_ORG } from '@/config/site'
import { useAuth } from '@/lib/auth'
import { followUpsApi, notificationsApi } from '@/services'
import { cn } from '@/lib/utils'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

const GROUPS_KEY = 'aos-nav-closed'

function readClosedGroups(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(GROUPS_KEY)
    if (raw) return JSON.parse(raw) as Record<string, boolean>
  } catch {
    /* ignore */
  }
  return {}
}

export interface SidebarContentProps {
  collapsed?: boolean
  onNavigate?: () => void
}

export function SidebarContent({ collapsed = false, onNavigate }: SidebarContentProps) {
  const [closedGroups, setClosedGroups] = useState<Record<string, boolean>>(readClosedGroups)
  const { hasPermission } = useAuth()
  const { data: followUps } = useQuery({ queryKey: ['follow-ups'], queryFn: followUpsApi.list })
  const { data: notifications } = useQuery({ queryKey: ['notifications'], queryFn: notificationsApi.list })

  const overdueFollowUps =
    followUps?.filter((item) => item.status === 'pending' && new Date(item.dueAt) < startOfDay(new Date()))
      .length ?? 0
  const unread = notifications?.filter((item) => !item.read).length ?? 0

  const badgeFor = (item: NavItem) => {
    if (item.to === '/app/sales/follow-ups') return overdueFollowUps
    if (item.to === '/app/system/notifications') return unread
    return 0
  }

  const toggleGroup = (id: string) => {
    setClosedGroups((previous) => {
      const next = { ...previous, [id]: !previous[id] }
      try {
        localStorage.setItem(GROUPS_KEY, JSON.stringify(next))
      } catch {
        /* ignore */
      }
      return next
    })
  }

  const routePermission = routePermissionMap

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        className={cn(
          'flex shrink-0 items-center gap-2.5 px-4 pb-4 pt-4',
          collapsed && 'justify-center px-2',
        )}
      >
        <div className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-primary text-primary-foreground shadow-[0_1px_2px_rgba(16,18,34,0.2)]">
          <Sparkles className="size-4" aria-hidden="true" />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate text-[13.5px] font-semibold tracking-[-0.015em] text-foreground">Agency OS</p>
            <p className="truncate text-[11px] leading-tight text-muted-foreground">{PREVIEW_ORG}</p>
          </div>
        )}
      </div>

      <nav aria-label="Main navigation" className="scrollbar-slim min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {navGroups
          .filter((group) => group.items.some((item) => {
            const p = routePermission[item.to]
            return !p || hasPermission(p)
          }))
          .map((group, groupIndex) => {
          const isOpen = !closedGroups[group.id]
          return (
            <div
              key={group.id}
              className={cn(
                groupIndex > 0 && (collapsed ? 'mt-3 border-t border-border/60 pt-3' : 'mt-5'),
              )}
            >
              {!collapsed ? (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={isOpen}
                  className="type-eyebrow flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-muted-foreground/85 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {group.label}
                  <ChevronDown
                    className={cn('size-3.5 transition-transform duration-200', !isOpen && '-rotate-90')}
                    aria-hidden="true"
                  />
                </button>
              ) : (
                <span className="sr-only">{group.label}</span>
              )}

              <div
                className={cn(
                  'mt-1 space-y-0.5',
                  collapsed && 'flex flex-col items-center gap-1 space-y-0',
                )}
              >
                {(collapsed || isOpen) &&
                  group.items
                    .filter((item) => {
                      const p = routePermission[item.to]
                      return !p || hasPermission(p)
                    })
                    .map((item) => {
                    const badge = badgeFor(item)
                    const link = (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end
                        onClick={onNavigate}
                        aria-label={collapsed ? item.label : undefined}
                        className={({ isActive }) =>
                          cn(
                            'group relative flex items-center gap-2.5 rounded-lg text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            collapsed ? 'size-9 justify-center' : 'h-8 px-2.5',
                            isActive
                              ? 'bg-card text-foreground shadow-[0_1px_2px_rgba(16,18,34,0.08)] ring-1 ring-border dark:bg-white/[0.08] dark:ring-white/10'
                              : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground',
                          )
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <item.icon className={cn('size-[17px] shrink-0 transition-colors', isActive ? 'text-primary' : 'text-muted-foreground/75 group-hover:text-foreground')} aria-hidden="true" />
                            {!collapsed && <span className="truncate">{item.label}</span>}
                            {!collapsed && badge > 0 && (
                              <span
                                className={cn(
                                  'ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none tabular-nums',
                                  isActive
                                    ? 'bg-primary/10 text-primary'
                                    : 'bg-destructive/10 text-destructive',
                                )}
                              >
                                {badge}
                              </span>
                            )}
                            {collapsed && badge > 0 && (
                              <span
                                className="absolute right-1 top-1 size-2 rounded-full bg-destructive ring-2 ring-[var(--glass-solid)]"
                                aria-hidden="true"
                              />
                            )}
                          </>
                        )}
                      </NavLink>
                    )

                    if (!collapsed) return link
                    return (
                      <Tooltip key={item.to}>
                        <TooltipTrigger asChild>{link}</TooltipTrigger>
                        <TooltipContent side="right">{item.label}</TooltipContent>
                      </Tooltip>
                    )
                  })}
              </div>
            </div>
          )
        })}
      </nav>

      <div className={cn('shrink-0 border-t border-border/60 px-3 py-3', collapsed && 'px-2')}>
        {collapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="mx-auto grid size-9 cursor-default place-items-center rounded-xl bg-warning/10 text-warning">
                <CircleDot className="size-4" aria-hidden="true" />
                <span className="sr-only">Preview data. Changes reset on reload.</span>
              </div>
            </TooltipTrigger>
            <TooltipContent side="right">Preview data. Changes reset on reload.</TooltipContent>
          </Tooltip>
        ) : (
          <div className="rounded-xl border border-border/60 bg-card/50 px-3 py-2">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground">
              <CircleDot className="size-3 text-warning" aria-hidden="true" />
              Preview data
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
              Sample data for this preview. Changes reset on reload.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
